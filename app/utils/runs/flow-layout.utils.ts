/**
 * Lay out run steps and the GitHub objects they touch as a flow chart.
 * @module
 */
import dagre from '@dagrejs/dagre'

export const FLOW_NODE_WIDTH = 232
export const FLOW_NODE_HEIGHT = 60
// Extra height of a step that carries an error message.
export const FLOW_NODE_ERROR_HEIGHT = 36
export const SYSTEM_NODE_WIDTH = 168
export const SYSTEM_NODE_HEIGHT = 40

const GROUP_PADDING = 16
const GROUP_HEADER_HEIGHT = 48
const GROUP_GAP = 160
const SYSTEM_STACK_GAP = 16

type SystemId = 'issues' | 'code' | 'pull-request'

const systemLabels: Record<SystemId, string> = {
  'issues': 'Issues',
  'code': 'Code',
  'pull-request': 'Pull request',
}

/**
 * Which GitHub objects each role touches and in which direction the data flows: 'in' is read by the
 * step, 'out' is written by it, and 'both' is read and written.
 *
 * Hand-written from the workflow as it is understood today. The API does not expose the workflow
 * graph, so this does not follow changes to the workflow. The planner does not touch the code:
 * checking that the branch exists is moving to a setup step.
 */
const systemLinks: Record<string, {
  system: SystemId
  label: string
  direction: 'in' | 'out' | 'both'
}[]> = {
  planner: [
    {
      system: 'issues',
      label: 'reads',
      direction: 'in',
    },
  ],
  coder: [
    {
      system: 'code',
      label: 'reads/writes',
      direction: 'both',
    },
    {
      system: 'pull-request',
      label: 'opens',
      direction: 'out',
    },
  ],
  reviewer: [
    {
      system: 'pull-request',
      label: 'reviews',
      direction: 'in',
    },
  ],
}

/**
 * Position steps top to bottom with dagre and the GitHub objects they touch in a group to the left.
 *
 * Step edges are sequential because the API does not expose the workflow graph (loops such as
 * reviewer back to coder-fix are not represented). A step gets one connection point per GitHub
 * object it touches, spread down its left edge, so edges to different objects never share one. An
 * object sits level with the middle of the connection points it serves, and is nudged down when two
 * would overlap.
 * @param steps - Steps in the order the API returns them. A step with an error is taller, to fit its
 * error message below its usual content.
 * @returns Top-left positions per step ID and the edges between consecutive steps; the GitHub group
 * with its objects (positioned relative to the group), their edges to steps and the steps'
 * connection points; and the size of the chart.
 */
export function layoutFlow(steps: {
  id: string
  role: string
  hasError?: boolean
}[]) {
  const graph = new dagre.graphlib.Graph()
  graph.setGraph({
    rankdir: 'TB',
    nodesep: 40,
    ranksep: 24,
  })
  graph.setDefaultEdgeLabel(() => ({}))
  const heights = new Map(steps.map(step => [step.id, FLOW_NODE_HEIGHT + (step.hasError ? FLOW_NODE_ERROR_HEIGHT : 0)]))
  for (const { id } of steps) {
    graph.setNode(id, {
      width: FLOW_NODE_WIDTH,
      height: heights.get(id)!,
    })
  }
  const edges = steps.slice(1).map((step, index) => ({
    source: steps[index]!.id,
    target: step.id,
  }))
  for (const { source, target } of edges) {
    graph.setEdge(source, target)
  }
  dagre.layout(graph)

  const hasGroup = steps.some(step => (systemLinks[step.role] ?? []).length > 0)
  const groupWidth = SYSTEM_NODE_WIDTH + GROUP_PADDING * 2
  const stepsX = hasGroup ? groupWidth + GROUP_GAP : 0

  const positions = new Map(steps.map(({ id }) => {
    const node = graph.node(id)
    return [
      id,
      {
        x: stepsX + node.x - FLOW_NODE_WIDTH / 2,
        y: node.y - heights.get(id)! / 2,
      },
    ]
  }))

  // One connection point per link, spread evenly down the step's left edge (as a share of its height).
  const links = steps.flatMap((step) => {
    const stepLinks = systemLinks[step.role] ?? []
    return stepLinks.map((link, index) => {
      const top = (index + 1) / (stepLinks.length + 1)
      return {
        ...link,
        stepId: step.id,
        top,
        y: positions.get(step.id)!.y + FLOW_NODE_HEIGHT * top,
      }
    })
  })
  const stepHandles = new Map<string, {
    id: SystemId
    top: number
  }[]>()
  for (const link of links) {
    stepHandles.set(link.stepId, [
      ...(stepHandles.get(link.stepId) ?? []),
      {
        id: link.system,
        top: link.top,
      },
    ])
  }

  // Every object has the same height; its edges each get their own connection point down its right
  // side. Absolute positions come first; they become relative to the group below.
  let nextFreeY = 0
  const absolute: {
    id: SystemId
    label: string
    y: number
    height: number
    handles: {
      id: string
      top: number
    }[]
  }[] = []
  for (const system of Object.keys(systemLabels) as SystemId[]) {
    const systemLinksOfObject = links.filter(link => link.system === system)
    if (systemLinksOfObject.length === 0) {
      continue
    }
    const height = SYSTEM_NODE_HEIGHT
    const ys = systemLinksOfObject.map(link => link.y)
    const middle = ys.reduce((sum, y) => sum + y, 0) / ys.length
    const y = Math.max(middle - height / 2, nextFreeY)
    absolute.push({
      id: system,
      label: systemLabels[system],
      y,
      height,
      handles: systemLinksOfObject.map((link, index) => ({
        id: link.stepId,
        top: (index + 1) / (systemLinksOfObject.length + 1),
      })),
    })
    nextFreeY = y + height + SYSTEM_STACK_GAP
  }

  const contentTop = Math.min(...absolute.map(system => system.y))
  const contentBottom = Math.max(...absolute.map(system => system.y + system.height))
  const groupTop = contentTop - GROUP_HEADER_HEIGHT
  // Keep everything at or below zero, so the chart starts at its top edge.
  const shift = Math.max(0, -groupTop)
  const group = hasGroup
    ? {
      id: 'group:github',
      label: 'GitHub',
      position: {
        x: 0,
        y: groupTop + shift,
      },
      width: groupWidth,
      height: contentBottom + GROUP_PADDING - groupTop,
    }
    : null
  for (const [id, position] of positions) {
    positions.set(id, {
      x: position.x,
      y: position.y + shift,
    })
  }
  const systems = absolute.map(system => ({
    id: `system:${system.id}`,
    label: system.label,
    parent: 'group:github',
    width: SYSTEM_NODE_WIDTH,
    height: system.height,
    handles: system.handles,
    position: {
      x: GROUP_PADDING,
      y: system.y - groupTop,
    },
  }))

  const systemEdges = links.map(link => ({
    id: `system:${link.system}-${link.stepId}`,
    source: link.direction === 'out' ? link.stepId : `system:${link.system}`,
    target: link.direction === 'out' ? `system:${link.system}` : link.stepId,
    stepHandle: link.system,
    systemHandle: link.stepId,
    label: link.label,
    bidirectional: link.direction === 'both',
  }))

  const stepBottoms = [...positions].map(([id, { y }]) => y + heights.get(id)!)
  return {
    positions,
    heights,
    edges,
    group,
    systems,
    systemEdges,
    stepHandles,
    width: stepsX + (steps.length > 0 ? FLOW_NODE_WIDTH : 0),
    height: Math.max(0, group ? group.position.y + group.height : 0, ...stepBottoms),
  }
}
