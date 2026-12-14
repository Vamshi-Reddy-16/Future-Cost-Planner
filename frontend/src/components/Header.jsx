import React from 'react';
import { Compass, IndianRupee, Server, ShieldCheck } from 'lucide-react';

export default function Header({ apiStatus = 'connected', apiSource = 'backend', isCalculating = false }) {
  const isConnected = apiStatus === 'connected';

  return (
    <header className="site-header">
      <div className="container header-container">
        <div className="logo-group">
          <div className="logo-icon-wrapper">
            <Compass className="logo-icon" size={22} strokeWidth={2.2} />
          </div>
          <div>
            <div className="logo-title-row">
              <span className="logo-title">Future Cost Planner</span>
              <span className="country-badge">
                <span className="country-flag-dot" />
                India Edition
              </span>
            </div>
            <p className="logo-subtitle">Asset & Inflation Forecasting</p>
          </div>
        </div>

        <div className="header-meta">
          {/* API Server & Fallback Status Pill */}
          <div className={`meta-pill ${isConnected ? 'meta-pill-connected' : 'meta-pill-fallback'}`} title={isConnected ? 'Connected to Node.js & Express calculation service on port 5001' : 'Backend offline or unconfigured. Deterministic client-side calculations active.'}>
            <span className={`status-dot ${isConnected ? 'dot-green' : 'dot-amber'}`} />
            <Server size={13} className="meta-pill-icon" />
            <span>
              {isCalculating
                ? 'Syncing API...'
                : isConnected
                  ? 'Express API (5001)'
                  : 'Deterministic Fallback'}
            </span>
          </div>

          <div className="meta-pill">
            <IndianRupee size={14} className="meta-pill-icon" />
            <span>INR (₹) Standard</span>
          </div>

          <div className="meta-pill meta-pill-secondary">
            <ShieldCheck size={14} className="meta-pill-icon" />
            <span>Planning Engine Ready</span>
          </div>
        </div>
      </div>
    </header>
  );
}
