import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Activity,
  Bot,
  UserRound,
  BookOpen,
  CarFront,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Home,
  LineChart,
  Menu,
  Moon,
  PanelLeft,
  Settings2,
  Sun,
  WalletCards,
  X,
} from 'lucide-react';
import { getStoredTheme, persistTheme, resolveTheme } from '../utils/theme';

const NAV_ITEMS = [
  { id: 'overview', label: 'Home Planner', icon: Home },
  { id: 'affordability', label: 'Affordability', icon: WalletCards },
  { id: 'rent-vs-buy', label: 'Rent vs Buy', icon: Home },
  { id: 'loan-intelligence', label: 'Loan Analysis', icon: CircleDollarSign },
  { id: 'methodology', label: 'Methodology', icon: BookOpen },
];

function ThemeToggle({ preference, onChange }) {
  const options = [
    { value: 'light', label: 'Light theme', icon: Sun },
    { value: 'dark', label: 'Dark theme', icon: Moon },
    { value: 'system', label: 'System theme', icon: Settings2 },
  ];
  return (
    <div className="theme-toggle" aria-label="Theme preference">
      {options.map(({ value, label, icon: Icon }) => (
        <button key={value} type="button" className={preference === value ? 'active' : ''} onClick={() => onChange(value)} aria-label={label} aria-pressed={preference === value}>
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}
export default function AppShell({ children, apiStatus, apiSource, isCalculating, activeSection = 'overview', onNavigate }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileMenuRef = useRef(null);
  const mobileCloseRef = useRef(null);
  useEffect(() => {
    if (!mobileOpen) return undefined;
    mobileCloseRef.current?.focus();
    const close = event => {
      if (event.key === 'Escape') { setMobileOpen(false); mobileMenuRef.current?.focus(); }
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [mobileOpen]);
  const [themePreference, setThemePreference] = useState(getStoredTheme);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme = resolveTheme(themePreference, media?.matches);
    };
    apply();
    media?.addEventListener?.('change', apply);
    return () => media?.removeEventListener?.('change', apply);
  }, [themePreference]);

  const handleThemeChange = (value) => {
    persistTheme(value);
    setThemePreference(value);
  };

  const navigate = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <div className={`v2-app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <aside id="primary-sidebar" className={`v2-sidebar ${mobileOpen ? 'mobile-open' : ''}`} aria-label="Primary navigation">
        <div className="brand-lockup">
          <div className="brand-mark"><CarFront size={19} /></div>
          {!collapsed && <div><strong>Future Cost</strong><span>Planner</span></div>}
          <button type="button" className="mobile-close" ref={mobileCloseRef} onClick={() => { setMobileOpen(false); mobileMenuRef.current?.focus(); }} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <div className="workspace-label">Workspace</div>
        <nav className="v2-nav">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={activeSection === id ? 'active' : ''} onClick={() => navigate(id)} aria-current={activeSection === id ? 'page' : undefined} aria-label={label} title={collapsed ? label : undefined}>
              <Icon size={17} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-trust"><span className="status-dot dot-green" />{!collapsed && <span>Planning engine ready</span>}</div>
          <button type="button" className="collapse-button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <ChevronRight size={17} /> : <><ChevronLeft size={17} /><span>Collapse sidebar</span></>}
          </button>
        </div>
      </aside>

      {mobileOpen && <button type="button" className="mobile-scrim" aria-label="Close navigation" onClick={() => { setMobileOpen(false); mobileMenuRef.current?.focus(); }} />}

      <div className="v2-page">
        <header className="v2-topbar">
          <div className="topbar-left">
            <button type="button" className="mobile-menu" ref={mobileMenuRef} aria-expanded={mobileOpen} aria-controls="primary-sidebar" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
            <div className="breadcrumb"><span>Planning workspace</span><strong>/ {NAV_ITEMS.find((item) => item.id === activeSection)?.label}</strong></div>
          </div>
          <div className="topbar-actions">
            <div className={`engine-status ${apiStatus === 'connected' ? 'online' : 'offline'}`}><span className="status-dot" />{isCalculating ? 'Updating plan' : apiStatus === 'blocked' ? 'Request unavailable' : apiSource === 'backend' && apiStatus === 'connected' ? 'Live engine' : 'Offline-ready'}</div>
            <ThemeToggle preference={themePreference} onChange={handleThemeChange} />
          </div>
        </header>
        <main className="v2-main">{children}</main>
      </div>
    </div>
  );
}
