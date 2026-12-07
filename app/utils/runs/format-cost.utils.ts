/**
 * Display USD costs consistently wherever runs or steps appear.
 * @module
 */

const usdFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

/**
 * Format reported USD cost to cents while giving positive sub-cent costs their own label.
 * @param costUsd - The non-negative USD cost reported by the run API.
 * @returns A USD amount or a label indicating a positive cost below one cent.
 */
export function formatCost(costUsd: number) {
  return costUsd > 0 && costUsd < 0.01 ? '<$0.01' : usdFormat.format(costUsd)
}
