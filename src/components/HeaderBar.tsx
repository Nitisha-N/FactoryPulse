import React from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  RotateCcw,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { OPERATOR_PROFILES } from '../data/factoryLayout';
import { Incident, OperatorProfile, ResponderNotification } from '../types/incident';

interface HeaderBarProps {
  plantName: string;
  incidents: Incident[];
  notifications: ResponderNotification[];
  activeOperator: OperatorProfile;
  onSelectOperator: (op: OperatorProfile) => void;
  onResetDemo: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  plantName,
  incidents,
  notifications,
  activeOperator,
  onSelectOperator,
  onResetDemo,
}) => {
  const activeIncidents = incidents.filter((i) => i.status !== 'closed');
  const criticalOrHigh = activeIncidents.filter(
    (i) => i.severity === 'critical' || i.severity === 'high'
  ).length;
  const unackedAlerts = notifications.filter((n) => !n.acknowledged).length;
  const unverifiedCount = activeIncidents.filter(
    (i) => i.verification === 'reported_unverified'
  ).length;

  return (
    <header className="command-header">
      <div className="brand-group">
        <div className="brand-mark" aria-hidden="true">
          <Activity size={20} />
        </div>
        <div>
          <div className="brand-title">
            <span>Factory Pulse</span>
            <span className="live-dot" title="Local real-time coordination active" />
            <span
              className="badge"
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
                fontSize: 10,
              }}
            >
              VOICE-FIRST EOC
            </span>
          </div>
          <div className="brand-subtitle">{plantName}</div>
        </div>
      </div>

      <div className="header-metrics" aria-label="Operational Summary">
        <div className={`metric-chip ${activeIncidents.length > 0 ? 'alert' : ''}`}>
          <ShieldAlert size={14} color="var(--sev-critical)" />
          <span>Active</span>
          <strong>{activeIncidents.length}</strong>
        </div>

        <div className={`metric-chip ${criticalOrHigh > 0 ? 'alert' : ''}`}>
          <AlertTriangle size={14} color="var(--sev-high)" />
          <span>Critical/High</span>
          <strong>{criticalOrHigh}</strong>
        </div>

        <div className={`metric-chip ${unackedAlerts > 0 ? 'warn' : ''}`}>
          <BellRing size={14} color="var(--sev-medium)" />
          <span>Pending Ack</span>
          <strong>{unackedAlerts}</strong>
        </div>

        <div className={`metric-chip ${unverifiedCount > 0 ? 'warn' : ''}`}>
          <UserCheck size={14} color="var(--text-secondary)" />
          <span>Unverified</span>
          <strong>{unverifiedCount}</strong>
        </div>
      </div>

      <div className="header-controls">
        <div className="role-switcher">
          <label htmlFor="operator-select">Active Role</label>
          <select
            id="operator-select"
            value={activeOperator.id}
            onChange={(e) => {
              const found = OPERATOR_PROFILES.find((p) => p.id === e.target.value);
              if (found) onSelectOperator(found);
            }}
          >
            {OPERATOR_PROFILES.map((op) => (
              <option key={op.id} value={op.id}>
                {op.name} — {op.role}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onResetDemo}
          title="Restore seeded fire incident and clear local test data"
        >
          <RotateCcw size={14} />
          Reset Demo Data
        </button>
      </div>
    </header>
  );
};
