import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  MapPin,
  MessageSquareText,
  ShieldAlert,
} from 'lucide-react';
import { Incident } from '../types/incident';
import { formatClockTime, formatRelativeTime } from '../utils/time';

interface IncidentFeedProps {
  incidents: Incident[];
  selectedIncidentId: string | null;
  selectedZoneFilter: string | null;
  onSelectIncident: (id: string) => void;
  onQuickAcknowledge: (id: string) => void;
}

export const IncidentFeed: React.FC<IncidentFeedProps> = ({
  incidents,
  selectedIncidentId,
  selectedZoneFilter,
  onSelectIncident,
  onQuickAcknowledge,
}) => {
  const [filterMode, setFilterMode] = useState<'active' | 'all' | 'closed'>('active');

  const filtered = incidents.filter((inc) => {
    if (filterMode === 'active' && inc.status === 'closed') return false;
    if (filterMode === 'closed' && inc.status !== 'closed') return false;
    if (
      selectedZoneFilter &&
      inc.primaryZoneId !== selectedZoneFilter &&
      !inc.affectedZoneIds.includes(selectedZoneFilter)
    ) {
      return false;
    }
    return true;
  });

  return (
    <section className="panel" aria-label="Incident Feed">
      <div className="panel-header">
        <div className="panel-title">
          <Flame size={16} color="var(--sev-high)" />
          <span>Incident Feed ({filtered.length})</span>
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          {(['active', 'all', 'closed'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`btn btn-sm ${filterMode === mode ? 'btn-amber' : 'btn-ghost'}`}
              onClick={() => setFilterMode(mode)}
            >
              {mode === 'active' ? 'Active' : mode === 'all' ? 'All' : 'Closed'}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-body">
        {filtered.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '28px 14px',
              color: 'var(--text-muted)',
              fontSize: 13,
            }}
          >
            No incidents match the current filter. Use voice reporting above or clear filters.
          </div>
        ) : (
          <div className="incident-list">
            {filtered.map((inc) => {
              const isSelected = inc.id === selectedIncidentId;
              const isAcked = inc.acknowledgedBy.length > 0;
              const openConcerns = inc.concerns.filter((c) => !c.resolved).length;

              return (
                <article
                  key={inc.id}
                  className={`incident-card sev-border-${inc.severity} ${
                    isSelected ? 'selected' : ''
                  }`}
                  onClick={() => onSelectIncident(inc.id)}
                >
                  {/* Top Row: Code, Severity, Status, Provenance */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className="mono" style={{ fontWeight: 700, fontSize: 12 }}>
                        {inc.code}
                      </span>
                      <span className={`badge sev-${inc.severity}`}>{inc.severity}</span>
                      <span className={`badge badge-status status-${inc.status}`}>
                        {inc.status}
                      </span>
                    </div>

                    <span
                      className={`badge ${
                        inc.verification === 'responder_verified'
                          ? 'badge-verified'
                          : 'badge-unverified'
                      }`}
                    >
                      {inc.verification === 'responder_verified'
                        ? 'Responder Verified'
                        : 'Reported (Unverified)'}
                    </span>
                  </div>

                  {/* Title */}
                  <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>
                    {inc.title}
                  </div>

                  {/* Location & Affected Zones */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 10,
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={13} color="var(--sev-high)" />
                      {inc.locationLabel}
                    </span>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Zones: {inc.affectedZoneIds.map((z) => z.toUpperCase()).join(', ')}
                    </span>
                  </div>

                  {/* Acknowledgement & Timestamps */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                      fontSize: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {isAcked ? (
                        <span style={{ color: '#67d39b', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <CheckCircle2 size={13} />
                          Acked by {inc.acknowledgedBy[0].responderName}
                        </span>
                      ) : (
                        <span style={{ color: '#f9c568', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <ShieldAlert size={13} />
                          Awaiting Responder Ack
                        </span>
                      )}
                      {openConcerns > 0 && (
                        <span className="badge sev-medium" style={{ fontSize: 10 }}>
                          {openConcerns} Open Concern{openConcerns > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>

                    <span
                      className="mono"
                      style={{
                        fontSize: 11,
                        color: 'var(--text-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Clock size={11} />
                      {formatClockTime(inc.updatedAt)} ({formatRelativeTime(inc.updatedAt)})
                    </span>
                  </div>

                  {/* Latest Responder Update */}
                  {inc.latestResponderUpdate ? (
                    <div
                      style={{
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '7px 9px',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 6,
                      }}
                    >
                      <MessageSquareText size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>
                        <strong style={{ color: 'var(--text-primary)' }}>Responder:</strong>{' '}
                        {inc.latestResponderUpdate}
                      </span>
                    </div>
                  ) : (
                    !isAcked &&
                    inc.status !== 'closed' && (
                      <div
                        style={{ display: 'flex', justifyContent: 'flex-end' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="btn btn-amber btn-sm"
                          onClick={() => onQuickAcknowledge(inc.id)}
                        >
                          Acknowledge Alert
                        </button>
                      </div>
                    )
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
