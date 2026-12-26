import { ASSET_TYPES } from './constants.js';

export function isFeatureEnabled(value, fallback = false) {
  return value === undefined ? fallback : String(value).toLowerCase() === 'true';
}

export function sanitizeAssetType(assetType, automobileEnabled = false) {
  if (assetType === ASSET_TYPES.CAR && !automobileEnabled) return ASSET_TYPES.FLAT;
  return assetType || ASSET_TYPES.FLAT;
}

export function shouldRenderAssetCard(assetType, automobileEnabled = false) {
  return assetType === ASSET_TYPES.FLAT || (assetType === ASSET_TYPES.CAR && automobileEnabled);
}
