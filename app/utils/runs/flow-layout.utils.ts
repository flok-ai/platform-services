/**
 * Lay out run steps as a top-to-bottom flow chart.
 * @module
 */
import dagre from '@dagrejs/dagre'

export const FLOW_NODE_WIDTH = 220
export const FLOW_NODE_HEIGHT = 56

/**
 * Position steps top to bottom with dagre, connecting each step to the next in the order given.
 *
 * Edges are sequential for now because the API does not expose the workflow graph (loops such as
 * reviewer back to coder-fix are not represented).
 * @param stepIds - Step IDs in the order the API returns them.
 * @returns Top-left positions per step ID, the edges between consecutive steps and the chart height.
 */
export function layoutFlow(stepIds: string[]) {
  const graph = new dagre.graphlib.Graph()
  graph.setGraph({
    rankdir: 'TB',
    nodesep: 40,
    ranksep: 36,
  })
  graph.setDefaultEdgeLabel(() => ({}))
  for (const id of stepIds) {
    graph.setNode(id, {
      width: FLOW_NODE_WIDTH,
      height: FLOW_NODE_HEIGHT,
    })
  }
  const edges = stepIds.slice(1).map((target, index) => ({
    source: stepIds[index]!,
    target,
  }))
  for (const { source, target } of edges) {
    graph.setEdge(source, target)
  }
  dagre.layout(graph)

  const positions = new Map(stepIds.map((id) => {
    const node = graph.node(id)
    return [
      id,
      {
        x: node.x - FLOW_NODE_WIDTH / 2,
        y: node.y - FLOW_NODE_HEIGHT / 2,
      },
    ]
  }))
  const height = Math.max(0, ...[...positions.values()].map(({ y }) => y + FLOW_NODE_HEIGHT))
  return {
    positions,
    edges,
    height,
  }
}
