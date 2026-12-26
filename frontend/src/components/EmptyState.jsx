import React from 'react';
import { AlertCircle, RotateCcw, Building2, Car } from 'lucide-react';
import { ASSET_TYPES } from '../utils/constants';

export default function EmptyState({ message, onReset, onLoadSample, showAutomobile = false }) {
  return (
    <div className="empty-state-card">
      <div className="empty-state-icon-box">
        <AlertCircle size={32} className="empty-icon" />
      </div>

      <h3 className="empty-state-title">Calculation Paused</h3>
      <p className="empty-state-description">
        {message || 'Please provide valid positive numbers for asset price, purchase horizon, and loan terms to view your tailored projection.'}
      </p>

      <div className="empty-state-actions">
        {showAutomobile && <button
          type="button"
          className="btn-outline"
          onClick={() => onLoadSample(ASSET_TYPES.FLAT)}
        >
          <Building2 size={16} />
          <span>Load 2-BHK Flat Sample</span>
        </button>}

        <button
          type="button"
          className="btn-outline"
          onClick={() => onLoadSample(ASSET_TYPES.CAR)}
        >
          <Car size={16} />
          <span>Load Mid-SUV Sample</span>
        </button>

        <button
          type="button"
          className="btn-primary"
          onClick={onReset}
        >
          <RotateCcw size={16} />
          <span>Reset Defaults</span>
        </button>
      </div>
    </div>
  );
}
