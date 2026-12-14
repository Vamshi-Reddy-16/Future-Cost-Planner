/**
 * Financial constants and illustrative benchmarks for Indian asset planning
 */

export const ASSET_TYPES = {
  FLAT: 'Flat',
  CAR: 'Car',
};

export const ASSET_CONFIG = {
  [ASSET_TYPES.FLAT]: {
    label: 'Residential Flat / Apartment',
    defaultPrice: 8500000, // ₹85 Lakhs
    defaultYears: 5,
    defaultDownPaymentPercent: 20,
    defaultInterestRate: 8.5, // 8.5% typical home loan
    defaultTenureYears: 20,
    maxTenureYears: 30,
    minPrice: 500000, // ₹5 Lakhs
    maxPrice: 200000000, // ₹20 Crores
    priceStep: 100000,
    // Realistic illustrative inflation rates for Indian real estate
    inflationRates: {
      low: 4.5,
      medium: 6.5,
      high: 8.5,
    },
    quickPrices: [
      { label: '₹40 L', value: 4000000 },
      { label: '₹60 L', value: 6000000 },
      { label: '₹85 L', value: 8500000 },
      { label: '₹1.2 Cr', value: 12000000 },
      { label: '₹2.0 Cr', value: 20000000 },
    ],
    description: 'Illustrative fixed sensitivity range for residential planning; actual property outcomes vary by location, property and market cycle.',
  },
  [ASSET_TYPES.CAR]: {
    label: 'Automobile / Four-Wheeler',
    defaultPrice: 1600000, // ₹16 Lakhs
    defaultYears: 3,
    defaultDownPaymentPercent: 25,
    defaultInterestRate: 9.0, // 9.0% typical car loan
    defaultTenureYears: 5,
    maxTenureYears: 7,
    minPrice: 300000, // ₹3 Lakhs
    maxPrice: 30000000, // ₹3 Crores
    priceStep: 50000,
    // Realistic illustrative inflation rates for Indian automobile market
    inflationRates: {
      low: 3.5,
      medium: 5.0,
      high: 7.0,
    },
    quickPrices: [
      { label: '₹8 L', value: 800000 },
      { label: '₹12 L', value: 1200000 },
      { label: '₹16 L', value: 1600000 },
      { label: '₹25 L', value: 2500000 },
      { label: '₹45 L', value: 4500000 },
    ],
    description: 'Illustrative fixed sensitivity range for vehicle planning; wholesale and retail/on-road prices can diverge materially.',
  },
};

export const DEFAULT_ANNUAL_SALARY_HIKE = 7.5; // User-editable illustrative planning assumption; not a forecast.
export const EXPECTED_SIP_ANNUAL_RETURN = 8.0; // User-editable illustrative planning assumption; not guaranteed or fund-specific.
