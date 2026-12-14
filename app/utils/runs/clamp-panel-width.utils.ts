/**
 * Keep the step panel's resizable width within bounds.
 * @module
 */

/** The narrowest the panel can be, which is its default width on small screens. */
export const PANEL_MIN_WIDTH = 384

/** The widest the panel can be: 150% of its default width on large screens. */
export const PANEL_MAX_WIDTH = 672

// Leave this share of the window to the page beside the panel.
const PANEL_MAX_SHARE = 0.6

/**
 * Limit a panel width to the allowed range and to a share of the window, so the page beside the
 * panel is never crushed. On a window too small for the minimum, the minimum wins.
 * @param width - The requested width in pixels.
 * @param viewportWidth - The window width in pixels.
 * @returns A whole number of pixels between the minimum and the largest width the window allows.
 */
export function clampPanelWidth(width: number, viewportWidth: number): number {
  const max = Math.max(PANEL_MIN_WIDTH, Math.min(PANEL_MAX_WIDTH, Math.floor(viewportWidth * PANEL_MAX_SHARE)))
  return Math.round(Math.min(max, Math.max(PANEL_MIN_WIDTH, width)))
}
