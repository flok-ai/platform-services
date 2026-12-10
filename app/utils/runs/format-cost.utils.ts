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

/**
 * Format a cost as digits with a trailing currency code, such as "0.14 USD", so numbers and letters separate neighboring values.
 * @param costUsd - The non-negative USD cost reported by the run API.
 * @returns The amount without a currency symbol followed by " USD", or "<0.01 USD" for a positive sub-cent cost.
 */
export function formatCostUsd(costUsd: number) {
  return `${formatCost(costUsd).replace('$', '')} USD`
}
