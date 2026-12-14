/**
 * Calculation bridges and re-exports for Future Cost Planner
 * Exports all pure financial math functions from ./finance.js and Indian currency/words formatters from ./formatters.js
 */

export * from './finance.js';
export {
  formatCompactINR,
  formatToIndianWords,
  formatPercent,
  formatYears,
} from './formatters.js';
