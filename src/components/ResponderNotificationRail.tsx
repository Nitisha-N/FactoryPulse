import React from 'react';
import { Bell, CheckCircle2, Radio } from 'lucide-react';
import { ResponderNotification } from '../types/incident';
import { formatClockTime } from '../utils/time';

interface ResponderNotificationRailProps {
  notifications: ResponderNotification[];
  onAcknowledgeNotification: (notifId: string, incidentId: string) => void;
  onSelectIncident: (incidentId: string) => void;
}

export const ResponderNotificationRail: React.FC<ResponderNotificationRailProps> = ({
  notifications,
  onAcknowledgeNotification,
  onSelectIncident,
}) => {
  if (notifications.length === 0) return null;

  return (
    <section aria-label="Simulated Responder Dispatch Notifications">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
          gap: 10,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12,
            color: 'var(--text-secondary)',
            fontWeight: 600,
          }}
        >
          <Radio size={14} color="var(--sev-high)" />
          <span>SIMULATED RESPONDER DISPATCH QUEUE</span>
          <span
            style={{
              fontWeight: 400,
              color: 'var(--text-muted)',
              fontSize: 11,
            }}
          >
            (Local prototype alert simulation — no external pager/SMS sent)
          </span>
        </div>
      </div>

      <div className="notification-strip">
        {notifications.slice(0, 6).map((n) => (
          <div
            key={n.id}
            className={`notif-card ${n.severity === 'critical' ? 'critical' : ''} ${
              n.acknowledged ? 'acked' : ''
            }`}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  marginBottom: 4,
                  flexWrap: 'wrap',
                }}
              >
                <Bell size={12} color={n.acknowledged ? '#67d39b' : '#ff9c5c'} />
                <span className="mono" style={{ fontSize: 11, fontWeight: 600 }}>
                  {n.incidentCode}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                  → {n.recipientRole} ({n.recipientName})
                </span>
                <span
                  className="mono"
                  style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 'auto' }}
                >
                  {formatClockTime(n.createdAt)}
                </span>
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                }}
                onClick={() => onSelectIncident(n.incidentId)}
              >
                {n.message}
              </div>
            </div>

            <div style={{ flexShrink: 0 }}>
              {n.acknowledged ? (
                <span className="badge badge-verified" style={{ fontSize: 10 }}>
                  <CheckCircle2 size={11} />
                  Acked
                </span>
              ) : (
                <button
                  type="button"
                  className="btn btn-amber btn-sm"
                  onClick={() => onAcknowledgeNotification(n.id, n.incidentId)}
                >
                  Ack
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
