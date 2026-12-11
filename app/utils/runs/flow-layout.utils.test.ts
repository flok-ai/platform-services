import { expect, test } from 'vitest'
import { FLOW_NODE_ERROR_HEIGHT, FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH, layoutFlow } from './flow-layout.utils'

const steps = [
  {
    id: 'a',
    role: 'planner',
  },
  {
    id: 'b',
    role: 'coder',
  },
  {
    id: 'c',
    role: 'reviewer',
  },
]

test('places consecutive steps top to bottom and connects them', () => {
  const { positions, edges } = layoutFlow(steps)
  expect(edges).toEqual([
    {
      source: 'a',
      target: 'b',
    },
    {
      source: 'b',
      target: 'c',
    },
  ])
  expect(positions.get('a')!.y).toBeLessThan(positions.get('b')!.y)
  expect(positions.get('b')!.y).toBeLessThan(positions.get('c')!.y)
})

test('connects the GitHub objects to the steps that use them', () => {
  const { systems, systemEdges } = layoutFlow(steps)
  expect(systems.map(system => system.id)).toEqual([
    'system:issues',
    'system:code',
    'system:pull-request',
  ])
  expect(systemEdges.map(edge => [edge.source, edge.target])).toEqual([
    ['system:issues', 'a'],
    ['system:code', 'b'],
    ['b', 'system:pull-request'],
    ['system:pull-request', 'c'],
  ])
  expect(systemEdges.find(edge => edge.target === 'b')!.bidirectional).toBe(true)
})

test('puts the GitHub objects in a group left of the steps', () => {
  const {
    positions, group, systems,
  } = layoutFlow(steps)
  expect(group!.position.x + group!.width).toBeLessThan(positions.get('a')!.x)
  for (const system of systems) {
    expect(system.parent).toBe(group!.id)
    expect(system.position.y).toBeGreaterThanOrEqual(0)
    expect(system.position.y + system.height).toBeLessThanOrEqual(group!.height)
  }
})

test('gives a step one connection point per object it touches, so edges do not share one', () => {
  const { stepHandles } = layoutFlow(steps)
  expect(stepHandles.get('a')!.map(handle => handle.id)).toEqual(['issues'])
  expect(stepHandles.get('b')!.map(handle => handle.id)).toEqual(['code', 'pull-request'])
  expect(stepHandles.get('c')!.map(handle => handle.id)).toEqual(['pull-request'])
  const [first, second] = stepHandles.get('b')!
  expect(first!.top).toBeLessThan(second!.top)
})

test('gives each object a connection point per edge and every object the same height', () => {
  const { systems } = layoutFlow(steps)
  const byId = (id: string) => systems.find(system => system.id === id)!
  expect(byId('system:issues').handles.map(handle => handle.id)).toEqual(['a'])
  expect(byId('system:code').handles.map(handle => handle.id)).toEqual(['b'])
  expect(byId('system:pull-request').handles.map(handle => handle.id)).toEqual(['b', 'c'])
  expect(byId('system:pull-request').height).toBe(byId('system:issues').height)
})

test('keeps objects from overlapping when one step uses several', () => {
  const { systems } = layoutFlow([steps[1]!])
  expect(systems).toHaveLength(2)
  expect(systems[1]!.position.y).toBeGreaterThanOrEqual(systems[0]!.position.y + systems[0]!.height)
})

test('makes a step with an error taller and keeps the others apart', () => {
  const { positions, heights } = layoutFlow([
    {
      id: 'a',
      role: 'planner',
      hasError: true,
    },
    {
      id: 'b',
      role: 'coder',
    },
  ])
  expect(heights.get('a')).toBe(FLOW_NODE_HEIGHT + FLOW_NODE_ERROR_HEIGHT)
  expect(heights.get('b')).toBe(FLOW_NODE_HEIGHT)
  expect(positions.get('b')!.y).toBeGreaterThanOrEqual(positions.get('a')!.y + heights.get('a')!)
})

test('adds no group for an unknown role', () => {
  const {
    group, systems, systemEdges, width,
  } = layoutFlow([
    {
      id: 'x',
      role: 'other',
    },
  ])
  expect(group).toBeNull()
  expect(systems).toEqual([])
  expect(systemEdges).toEqual([])
  expect(width).toBe(FLOW_NODE_WIDTH)
})

test('handles a run without steps', () => {
  const {
    positions, edges, height, width, group,
  } = layoutFlow([])
  expect(positions.size).toBe(0)
  expect(edges).toEqual([])
  expect(group).toBeNull()
  expect(height).toBe(0)
  expect(width).toBe(0)
})
