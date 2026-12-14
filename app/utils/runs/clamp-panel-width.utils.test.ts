import { expect, test } from 'vitest'
import { clampPanelWidth, PANEL_MAX_WIDTH, PANEL_MIN_WIDTH } from './clamp-panel-width.utils.ts'

test('keeps widths inside the range on a large window', () => {
  expect(clampPanelWidth(500, 1920)).toBe(500)
  expect(clampPanelWidth(100, 1920)).toBe(PANEL_MIN_WIDTH)
  expect(clampPanelWidth(5000, 1920)).toBe(PANEL_MAX_WIDTH)
})

test('limits the panel to a share of a smaller window', () => {
  expect(clampPanelWidth(672, 1000)).toBe(600)
})

test('never goes below the minimum, even on a tiny window', () => {
  expect(clampPanelWidth(672, 400)).toBe(PANEL_MIN_WIDTH)
})

test('rounds to whole pixels', () => {
  expect(clampPanelWidth(400.6, 1920)).toBe(401)
})
