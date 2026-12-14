/**
 * Indian currency and numerical formatting helpers
 */

/**
 * Formats a number into full Indian Rupee currency format (e.g., ₹85,00,000)
 */
export function formatINR(amount, options = {}) {
  if (amount === null || amount === undefined || amount === '' || isNaN(amount)) {
    return '₹0';
  }

  const num = Number(amount);
  if (!Number.isFinite(num)) {
    return '₹0';
  }

  const { maximumFractionDigits = 0, minimumFractionDigits = 0 } = options;
  const valueToFormat = maximumFractionDigits === 0 ? Math.round(num) : num;
  const safeValue = Object.is(valueToFormat, -0) ? 0 : valueToFormat;

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits,
      minimumFractionDigits,
    }).format(safeValue);
  } catch {
    return `₹${Math.round(safeValue).toLocaleString('en-IN')}`;
  }
}

/**
 * Formats a number into compact Indian notation (₹12.5 L, ₹1.4 Cr, ₹45 K)
 */
export function formatCompactINR(amount) {
  if (amount === null || amount === undefined || amount === '' || isNaN(amount)) {
    return '₹0';
  }

  const num = Number(amount);
  if (!Number.isFinite(num) || num === 0) {
    return '₹0';
  }

  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';

  if (abs >= 10000000) {
    const cr = abs / 10000000;
    return `${sign}₹${cr >= 10 ? cr.toFixed(1) : cr.toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    const lakh = abs / 100000;
    return `${sign}₹${lakh >= 10 ? lakh.toFixed(1) : lakh.toFixed(2)} L`;
  }
  if (abs >= 1000) {
    const k = abs / 1000;
    return `${sign}₹${k.toFixed(1)} K`;
  }

  return `${sign}₹${Math.round(abs)}`;
}

/**
 * Converts a raw number into readable Indian words (e.g., "85 Lakhs", "1.20 Crores")
 * Useful for input helpers to avoid counting zeros.
 */
export function formatToIndianWords(num) {
  if (num === null || num === undefined || num === '' || isNaN(num)) return '';

  const n = Number(num);
  if (!Number.isFinite(n) || n <= 0) return '';

  if (n >= 10000000) {
    const cr = (n / 10000000).toFixed(2);
    return `₹${cr.endsWith('.00') ? cr.slice(0, -3) : cr} Crore${n >= 20000000 ? 's' : ''}`;
  }
  if (n >= 100000) {
    const lakh = (n / 100000).toFixed(2);
    return `₹${lakh.endsWith('.00') ? lakh.slice(0, -3) : lakh} Lakh${n >= 200000 ? 's' : ''}`;
  }
  if (n >= 1000) {
    const th = (n / 1000).toFixed(1);
    return `₹${th.endsWith('.0') ? th.slice(0, -2) : th} Thousand`;
  }
  return `₹${Math.round(n)}`;
}

/**
 * Formats a percentage value (e.g. "8.5%")
 */
export function formatPercent(value, decimals = 1) {
  if (value === null || value === undefined || value === '' || isNaN(value)) return '0%';
  const num = Number(value);
  if (!Number.isFinite(num)) return '0%';
  return `${num.toFixed(decimals)}%`;
}

/**
 * Formats years into label (e.g. "5 Years", "1 Year")
 */
export function formatYears(years) {
  const y = Number(years);
  if (!Number.isFinite(y) || y < 0) return '0 Years';
  return `${y} ${y === 1 ? 'Year' : 'Years'}`;
}
