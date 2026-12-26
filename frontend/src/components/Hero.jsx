import React from 'react';
import { TrendingUp, Clock, AlertCircle, Building2, Car } from 'lucide-react';

export default function Hero() {
  return (
    <section className="hero-section">
      <div className="container">
        <div className="hero-content">
          <div className="hero-pill">
            <TrendingUp size={14} className="hero-pill-icon" />
            <span>Beat The Inflation Gap in Indian Assets</span>
          </div>

          <h1 className="hero-title">
            What will your dream home or car <em>actually</em> cost when you are ready to buy?
          </h1>

          <p className="hero-description">
            In India, asset prices rarely stay flat. Between urban demand, raw material escalation (steel, cement, semiconductors), 
            and long-term inflation, buying an asset 3 to 10 years from today requires planning for tomorrow’s inflated price—not 
            today’s sticker tag.
          </p>

          <div className="hero-pillars-grid">
            <div className="hero-pillar-card">
              <div className="pillar-header">
                <Building2 size={18} className="pillar-icon" />
                <span className="pillar-title">Real Estate Compounding</span>
              </div>
              <p className="pillar-value">Planning sensitivity</p>
              <p className="pillar-detail">
                Fixed sensitivity scenarios are illustrative; the separate ML estimate uses the provenance-labeled source snapshot when available.
              </p>
            </div>

            <div className="hero-pillar-card">
              <div className="pillar-header">
                <Car size={18} className="pillar-icon" />
                <span className="pillar-title">Automobile Inflation</span>
              </div>
              <p className="pillar-value">Planning sensitivity</p>
              <p className="pillar-detail">
                Fixed sensitivities are separate from the ML estimate and do not represent retail or on-road vehicle prices.
              </p>
            </div>

            <div className="hero-pillar-card">
              <div className="pillar-header">
                <Clock size={18} className="pillar-icon" />
              <span className="pillar-title">40% Planning Reference</span>
              </div>
              <p className="pillar-value">Illustrative ratio</p>
              <p className="pillar-detail">
                A personal budgeting reference only—not a mandatory Indian lending rule or approval guarantee.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
