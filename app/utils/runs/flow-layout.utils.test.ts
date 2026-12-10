import { expect, test } from 'vitest'
import { layoutFlow } from './flow-layout.utils'

test('places consecutive steps top to bottom and connects them', () => {
  const { positions, edges } = layoutFlow([
    'a',
    'b',
    'c',
  ])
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

test('handles a run without steps', () => {
  const {
    positions, edges, height,
  } = layoutFlow([])
  expect(positions.size).toBe(0)
  expect(edges).toEqual([])
  expect(height).toBe(0)
})
