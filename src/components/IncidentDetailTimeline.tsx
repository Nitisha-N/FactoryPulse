import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  FileText,
  History,
  Mic,
  MicOff,
  Plus,
  Send,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { FACTORY_ZONES, SPEECH_LANGUAGES } from '../data/factoryLayout';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import {
  Incident,
  IncidentStatus,
  OperatorProfile,
  SpeechLanguageCode,
} from '../types/incident';
import { formatDurationSeconds } from '../utils/reviewGenerator';
import { formatClockTime, formatRelativeTime, formatShortDateTime } from '../utils/time';

const STATUS_FLOW: IncidentStatus[] = [
  'reported',
  'acknowledged',
  'responding',
  'contained',
  'closed',
];

interface IncidentDetailTimelineProps {
  incident: Incident | null;
  activeOperator: OperatorProfile;
  onAcknowledge: (incidentId: string) => void;
  onChangeStatus: (incidentId: string, nextStatus: IncidentStatus) => void;
  onVerifyFacts: (incidentId: string) => void;
  onAddResponderUpdate: (
    incidentId: string,
    text: string,
    source: 'voice' | 'text',
    language: SpeechLanguageCode,
    markVerified: boolean
  ) => void;
  onAddConcern: (incidentId: string, text: string) => void;
  onResolveConcern: (incidentId: string, concernId: string) => void;
  onToggleAffectedZone: (incidentId: string, zoneId: string) => void;
}

export const IncidentDetailTimeline: React.FC<IncidentDetailTimelineProps> = ({
  incident,
  activeOperator,
  onAcknowledge,
  onChangeStatus,
  onVerifyFacts,
  onAddResponderUpdate,
  onAddConcern,
  onResolveConcern,
  onToggleAffectedZone,
}) => {
  const [updateText, setUpdateText] = useState('');
  const [updateSource, setUpdateSource] = useState<'voice' | 'text'>('text');
  const [updateLang, setUpdateLang] = useState<SpeechLanguageCode>('en-IN');
  const [markVerified, setMarkVerified] = useState(true);
  const [newConcernText, setNewConcernText] = useState('');
  const [copiedReview, setCopiedReview] = useState(false);

  const responderSpeech = useSpeechRecognition({
    language: updateLang,
    continuous: true,
    onFinalTranscript: (spoken) => {
      setUpdateSource('voice');
      setUpdateText((prev) => `${prev} ${spoken}`.trim());
    },
  });

  useEffect(() => {
    setUpdateText('');
    setUpdateSource('text');
    setNewConcernText('');
    setCopiedReview(false);
  }, [incident?.id]);

  if (!incident) {
    return (
      <section className="panel" aria-label="Incident Timeline">
        <div className="panel-body" style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
          Select an incident from the feed or factory map to inspect its live timeline and coordinate response.
        </div>
      </section>
    );
  }

  const handleSubmitUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateText.trim()) return;
    responderSpeech.abort();
    onAddResponderUpdate(
      incident.id,
      updateText.trim(),
      updateSource,
      updateLang,
      markVerified
    );
    setUpdateText('');
    setUpdateSource('text');
  };

  const handleAddConcernSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newConcernText.trim()) return;
    onAddConcern(incident.id, newConcernText.trim());
    setNewConcernText('');
  };

  const handleCopyReviewMarkdown = () => {
    if (!incident.review) return;
    const rev = incident.review;
    const md = [
      `# Post-Incident Review: ${rev.incidentCode}`,
      `> ${rev.disclaimer}`,
      '',
      `## Incident Summary`,
      rev.summary,
      '',
      `## Acknowledgement & Timing`,
      `- First Acknowledgement: ${formatDurationSeconds(rev.acknowledgementMetrics.firstAckSeconds)}`,
      `- Total Acknowledgements: ${rev.acknowledgementMetrics.totalAcknowledgements}`,
      `- Time to Contain: ${formatDurationSeconds(rev.acknowledgementMetrics.timeToContainSeconds)}`,
      `- Total Duration: ${formatDurationSeconds(rev.acknowledgementMetrics.totalDurationSeconds)}`,
      '',
      `## Reported Actions`,
      ...rev.reportedActions.map((a) => `- ${a}`),
      '',
      `## Chronology`,
      ...rev.chronology.map(
        (c) =>
          `- [${formatClockTime(c.timestamp)}] (${c.verification === 'responder_verified' ? 'Verified' : 'Reported'}) ${c.actor}: ${c.event}`
      ),
      '',
      `## Outcome`,
      rev.outcome,
      '',
      `## Generated Observations & Communication Gaps`,
      ...rev.generatedObservations.map((o) => `- ${o}`),
    ].join('\n');

    navigator.clipboard?.writeText(md).then(() => {
      setCopiedReview(true);
      setTimeout(() => setCopiedReview(false), 2000);
    });
  };

  const openConcerns = incident.concerns.filter((c) => !c.resolved);
  const resolvedConcerns = incident.concerns.filter((c) => c.resolved);

  return (
    <section className="panel" aria-label="Selected Incident Coordination and Live Timeline">
      <div className="panel-header">
        <div className="panel-title" style={{ flexWrap: 'wrap' }}>
          <History size={16} color="var(--sev-high)" />
          <span className="mono">{incident.code}</span>
          <span>— {incident.title}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className={`badge sev-${incident.severity}`}>{incident.severity}</span>
          <span
            className={`badge ${
              incident.verification === 'responder_verified'
                ? 'badge-verified'
                : 'badge-unverified'
            }`}
          >
            {incident.verification === 'responder_verified'
              ? 'Responder Verified'
              : 'Reported Information (Unverified)'}
          </span>
        </div>
      </div>

      <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Status Coordination Stepper + Quick Action Buttons */}
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <div className="field-label" style={{ margin: 0 }}>
              Incident Status Progression
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {incident.status !== 'closed' && (
                <button
                  type="button"
                  className="btn btn-amber btn-sm"
                  onClick={() => onAcknowledge(incident.id)}
                >
                  <CheckCircle2 size={14} />
                  Acknowledge ({activeOperator.isResponder ? activeOperator.role : 'Duty Fire Lead'})
                </button>
              )}
              {incident.verification !== 'responder_verified' && incident.status !== 'closed' && (
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={() => onVerifyFacts(incident.id)}
                >
                  <ShieldCheck size={14} />
                  Mark Facts Responder-Verified
                </button>
              )}
            </div>
          </div>

          <div className="status-stepper" role="group" aria-label="Change incident status">
            {STATUS_FLOW.map((st) => {
              const isActive = incident.status === st;
              return (
                <button
                  key={st}
                  type="button"
                  className={`step-btn ${
                    isActive ? (st === 'closed' ? 'active-closed' : 'active') : ''
                  }`}
                  onClick={() => onChangeStatus(incident.id, st)}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>

        {/* Structured Incident Facts vs Reported Details */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 10,
          }}
        >
          <div className="kpi-tile">
            <div className="kpi-label">Location &amp; Affected Zones (Map)</div>
            <div style={{ fontWeight: 600, fontSize: 13, marginTop: 4 }}>
              {incident.locationLabel}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
              {FACTORY_ZONES.map((z) => {
                const isAffected = incident.affectedZoneIds.includes(z.id);
                const isPrimary = incident.primaryZoneId === z.id;
                return (
                  <button
                    key={z.id}
                    type="button"
                    className={`btn btn-sm ${isAffected ? 'btn-amber' : 'btn-ghost'}`}
                    style={{ minHeight: 24, padding: '0 7px', fontSize: 10 }}
                    disabled={incident.status === 'closed' || isPrimary}
                    title={
                      isPrimary
                        ? 'Primary incident zone'
                        : 'Click to toggle affected zone on the factory map'
                    }
                    onClick={() => onToggleAffectedZone(incident.id, z.id)}
                  >
                    {z.code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="kpi-tile">
            <div className="kpi-label">Designated Agency &amp; Hazards</div>
            <div style={{ fontWeight: 600, fontSize: 13, marginTop: 4 }}>{incident.agency}</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              {incident.reportedHazards.join(' • ')}
            </div>
          </div>

          <div className="kpi-tile">
            <div className="kpi-label">Reported Actions &amp; Assistance</div>
            <div style={{ fontSize: 12, marginTop: 4 }}>
              <strong>Actions:</strong> {incident.actionTaken.join('; ')}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              <strong>Assistance:</strong> {incident.assistanceRequired.join('; ')}
            </div>
          </div>

          <div className="kpi-tile">
            <div className="kpi-label">Acknowledgements ({incident.acknowledgedBy.length})</div>
            {incident.acknowledgedBy.length === 0 ? (
              <div style={{ fontSize: 12, color: '#f9c568', marginTop: 4 }}>
                Pending first responder acknowledgement
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
                {incident.acknowledgedBy.map((ack) => (
                  <div key={ack.id} style={{ fontSize: 12 }}>
                    <strong>{ack.responderName}</strong> ({ack.responderRole}) —{' '}
                    <span className="mono" style={{ color: '#67d39b' }}>
                      {formatDurationSeconds(ack.latencySeconds)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Unresolved Concerns Tracker */}
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600 }}>
              <AlertTriangle size={15} color="var(--sev-medium)" />
              <span>Unresolved Concerns ({openConcerns.length} Open)</span>
            </div>
          </div>

          {openConcerns.length === 0 && resolvedConcerns.length === 0 && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              No unresolved field concerns currently flagged.
            </div>
          )}

          {openConcerns.map((c) => (
            <div
              key={c.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                background: 'rgba(245, 166, 35, 0.08)',
                border: '1px solid rgba(245, 166, 35, 0.35)',
                borderRadius: 'var(--radius-sm)',
                padding: '7px 10px',
                fontSize: 12,
              }}
            >
              <div>
                <div style={{ color: '#f9c568', fontWeight: 500 }}>{c.text}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Raised by {c.raisedBy} at {formatClockTime(c.raisedAt)}
                </div>
              </div>
              {incident.status !== 'closed' && (
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={() => onResolveConcern(incident.id, c.id)}
                >
                  Resolve
                </button>
              )}
            </div>
          ))}

          {resolvedConcerns.map((c) => (
            <div
              key={c.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                opacity: 0.7,
                fontSize: 12,
                padding: '4px 8px',
              }}
            >
              <span style={{ textDecoration: 'line-through', color: 'var(--text-secondary)' }}>
                {c.text}
              </span>
              <span className="mono" style={{ fontSize: 11, color: '#67d39b' }}>
                Resolved by {c.resolvedBy}
              </span>
            </div>
          ))}

          {incident.status !== 'closed' && (
            <form onSubmit={handleAddConcernSubmit} style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <input
                className="field-input"
                placeholder="Flag an unresolved safety concern (e.g., Valve V-14 clearance unconfirmed)…"
                value={newConcernText}
                onChange={(e) => setNewConcernText(e.target.value)}
              />
              <button type="submit" className="btn btn-sm" disabled={!newConcernText.trim()}>
                <Plus size={14} /> Flag
              </button>
            </form>
          )}
        </div>

        {/* Responder Voice / Typed Update Form */}
        {incident.status !== 'closed' && (
          <form
            onSubmit={handleSubmitUpdate}
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-md)',
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                Add Responder / Field Update ({activeOperator.name})
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <select
                  aria-label="Responder voice language"
                  className="field-select"
                  style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                  value={updateLang}
                  onChange={(e) => setUpdateLang(e.target.value as SpeechLanguageCode)}
                >
                  {SPEECH_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.shortLabel}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className={`btn btn-sm ${
                    responderSpeech.isListening ? 'btn-danger' : 'btn-ghost'
                  }`}
                  onClick={() => {
                    if (responderSpeech.isListening) {
                      responderSpeech.stop();
                    } else {
                      responderSpeech.start(updateLang);
                    }
                  }}
                >
                  {responderSpeech.isListening ? <MicOff size={14} /> : <Mic size={14} />}
                  {responderSpeech.isListening ? 'Stop Mic' : 'Voice Update'}
                </button>
              </div>
            </div>

            {responderSpeech.isListening && (
              <div className="mono" style={{ fontSize: 11, color: '#ff8689' }}>
                <Volume2 size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                Listening: {responderSpeech.interimTranscript || responderSpeech.finalTranscript || '...'}
              </div>
            )}

            <textarea
              className="field-textarea"
              style={{ minHeight: 56 }}
              placeholder="Log field observation, containment action, or zone change (e.g., Electrical isolated, flames knocked down, Zone C clear)…"
              value={updateText}
              onChange={(e) => setUpdateText(e.target.value)}
            />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={markVerified}
                  onChange={(e) => setMarkVerified(e.target.checked)}
                />
                Mark this update as Responder-Verified Field Fact
              </label>

              <button type="submit" className="btn btn-amber" disabled={!updateText.trim()}>
                <Send size={14} /> Post Update to Timeline
              </button>
            </div>
          </form>
        )}

        {/* Post-Incident Review (Generated automatically when closed) */}
        {incident.status === 'closed' && incident.review && (
          <div className="review-box" aria-label="Post-Incident Review">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
                <FileText size={17} color="#60a5fa" />
                <span>Automated Post-Incident Review — {incident.review.incidentCode}</span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleCopyReviewMarkdown}
              >
                {copiedReview ? <ClipboardCheck size={14} /> : <Copy size={14} />}
                {copiedReview ? 'Copied Markdown' : 'Copy Review Markdown'}
              </button>
            </div>

            <div className="review-disclaimer">{incident.review.disclaimer}</div>

            <div>
              <div className="field-label">Incident Summary</div>
              <div style={{ fontSize: 13 }}>{incident.review.summary}</div>
            </div>

            <div className="kpi-grid-4">
              <div className="kpi-tile">
                <div className="kpi-label">First Acknowledgement</div>
                <div className="kpi-value">
                  {formatDurationSeconds(incident.review.acknowledgementMetrics.firstAckSeconds)}
                </div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-label">Total Acknowledgements</div>
                <div className="kpi-value">
                  {incident.review.acknowledgementMetrics.totalAcknowledgements}
                </div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-label">Time to Contain</div>
                <div className="kpi-value">
                  {formatDurationSeconds(incident.review.acknowledgementMetrics.timeToContainSeconds)}
                </div>
              </div>
              <div className="kpi-tile">
                <div className="kpi-label">Total Duration</div>
                <div className="kpi-value">
                  {formatDurationSeconds(incident.review.acknowledgementMetrics.totalDurationSeconds)}
                </div>
              </div>
            </div>

            <div className="form-grid-2">
              <div>
                <div className="field-label">Reported Actions</div>
                <ul style={{ margin: '4px 0 0 18px', padding: 0, fontSize: 12, color: 'var(--text-secondary)' }}>
                  {incident.review.reportedActions.map((act, idx) => (
                    <li key={idx} style={{ marginBottom: 4 }}>
                      {act}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="field-label">Outcome</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {incident.review.outcome}
                </div>
              </div>
            </div>

            <div>
              <div className="field-label">
                Lessons &amp; Communication Gaps (Generated Observations — Not Facts)
              </div>
              <ul style={{ margin: '4px 0 0 18px', padding: 0, fontSize: 12, color: '#f3ce83' }}>
                {incident.review.generatedObservations.map((obs, idx) => (
                  <li key={idx} style={{ marginBottom: 5 }}>
                    {obs}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="field-label">Chronology Snapshot</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                {incident.review.chronology.map((c, idx) => (
                  <div key={idx} style={{ color: 'var(--text-secondary)' }}>
                    <span className="mono" style={{ color: 'var(--text-muted)' }}>
                      [{formatClockTime(c.timestamp)}]
                    </span>{' '}
                    <strong>{c.actor}:</strong> {c.event}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Chronological Live Incident Timeline */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
            }}
          >
            <div className="field-label" style={{ margin: 0 }}>
              Live Chronological Incident Timeline ({incident.timeline.length} Events)
            </div>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Opened {formatShortDateTime(incident.createdAt)}
            </span>
          </div>

          <div className="timeline-list">
            {[...incident.timeline].reverse().map((entry) => {
              const isVerified = entry.verification === 'responder_verified';
              return (
                <article
                  key={entry.id}
                  className={`timeline-item ${isVerified ? 'verified' : 'unverified'}`}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                      marginBottom: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        <Clock size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        {formatClockTime(entry.timestamp)} ({formatRelativeTime(entry.timestamp)})
                      </span>
                      <span style={{ fontWeight: 600, fontSize: 12 }}>
                        {entry.reporterName}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        ({entry.reporterRole})
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={`badge badge-status status-${entry.statusAtTime}`}>
                        {entry.statusAtTime}
                      </span>
                      <span
                        className={`badge ${
                          isVerified ? 'badge-verified' : 'badge-unverified'
                        }`}
                      >
                        {isVerified ? 'Verified Fact' : 'Reported'}
                      </span>
                    </div>
                  </div>

                  <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                    {entry.interpretedContent}
                  </div>

                  {entry.rawTranscript && (
                    <div
                      style={{
                        marginTop: 6,
                        padding: '6px 9px',
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                        ORIGINAL {entry.source.toUpperCase()}
                        {entry.language ? ` (${entry.language})` : ''}:{' '}
                      </span>
                      &ldquo;{entry.rawTranscript}&rdquo;
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
