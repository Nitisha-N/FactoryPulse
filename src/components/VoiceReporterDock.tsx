import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  Languages,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  FACTORY_EQUIPMENT,
  FACTORY_ZONES,
  SAMPLE_VOICE_PHRASES,
  SPEECH_LANGUAGES,
} from '../data/factoryLayout';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import {
  ExtractedIncidentFields,
  Incident,
  IncidentType,
  SeverityLevel,
  SpeechLanguageCode,
} from '../types/incident';
import {
  findMatchingActiveIncident,
  parseConfirmationUtterance,
  parseVoiceOrTextReport,
} from '../utils/incidentParser';

export interface DraftSubmissionPayload {
  rawTranscript: string;
  source: 'voice' | 'text';
  language: SpeechLanguageCode;
  extracted: ExtractedIncidentFields;
  mergeTargetIncidentId: string | null;
}

interface VoiceReporterDockProps {
  incidents: Incident[];
  defaultLanguage: SpeechLanguageCode;
  preselectedZoneId?: string | null;
  onSubmitReport: (payload: DraftSubmissionPayload) => void;
}

export const VoiceReporterDock: React.FC<VoiceReporterDockProps> = ({
  incidents,
  defaultLanguage,
  preselectedZoneId,
  onSubmitReport,
}) => {
  const [language, setLanguage] = useState<SpeechLanguageCode>(defaultLanguage);
  const [rawText, setRawText] = useState('');
  const [inputSource, setInputSource] = useState<'voice' | 'text'>('text');
  const [draft, setDraft] = useState<ExtractedIncidentFields | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [confirmPromptOpen, setConfirmPromptOpen] = useState(false);
  const [confirmVoiceNote, setConfirmVoiceNote] = useState<string | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState<string | null>(null);
  const [mergeReason, setMergeReason] = useState<string | null>(null);

  const runInterpretation = (
    text: string,
    source: 'voice' | 'text',
    langOverride?: SpeechLanguageCode,
    askVocalConfirm = false
  ) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const effectiveLang = langOverride ?? language;
    const parsed = parseVoiceOrTextReport(trimmed, effectiveLang, preselectedZoneId ?? undefined);
    const match = findMatchingActiveIncident(parsed, trimmed, incidents);

    setRawText(trimmed);
    setInputSource(source);
    setDraft(parsed);
    setMergeTargetId(match && match.autoMerge ? match.incident.id : null);
    setMergeReason(match ? match.reason : null);
    setConfirmVoiceNote(null);

    if (askVocalConfirm) {
      setConfirmPromptOpen(true);
      setShowEditor(false);
    } else {
      setConfirmPromptOpen(true);
    }
  };

  // Primary speech recognition hook
  const primarySpeech = useSpeechRecognition({
    language,
    continuous: true,
    onFinalTranscript: (spokenText) => {
      runInterpretation(spokenText, 'voice', language, true);
    },
  });

  // Secondary lightweight listener for "Should I submit?" vocal confirmation
  const confirmSpeech = useSpeechRecognition({
    language,
    continuous: false,
    onFinalTranscript: (spokenAnswer) => {
      const intent = parseConfirmationUtterance(spokenAnswer);
      setConfirmVoiceNote(`Heard: "${spokenAnswer}"`);
      if (intent === 'confirm') {
        handleFinalSubmit(spokenAnswer);
      } else if (intent === 'cancel') {
        handleDiscard();
      } else if (intent === 'edit') {
        setConfirmPromptOpen(false);
        setShowEditor(true);
      } else {
        setConfirmVoiceNote(
          `Heard "${spokenAnswer}" — say "Yes / Submit", "Edit", or "Cancel", or tap a button.`
        );
      }
    },
  });

  // Automatically start vocal confirmation listener if speech is supported and prompt opens from voice
  useEffect(() => {
    if (confirmPromptOpen && inputSource === 'voice' && confirmSpeech.isSupported) {
      const timer = setTimeout(() => {
        confirmSpeech.start(language);
      }, 250);
      return () => clearTimeout(timer);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmPromptOpen, inputSource]);

  const activeLangMeta = useMemo(
    () => SPEECH_LANGUAGES.find((l) => l.code === language) ?? SPEECH_LANGUAGES[0],
    [language]
  );

  const handleMicToggle = () => {
    confirmSpeech.abort();
    if (primarySpeech.isListening) {
      primarySpeech.stop();
      const combined = `${primarySpeech.finalTranscript} ${primarySpeech.interimTranscript}`.trim();
      if (combined) {
        runInterpretation(combined, 'voice', language, true);
      }
    } else {
      setDraft(null);
      setConfirmPromptOpen(false);
      primarySpeech.start(language);
    }
  };

  const handleTextAnalyze = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!rawText.trim()) return;
    runInterpretation(rawText, 'text', language, false);
    setShowEditor(true);
  };

  const handleSampleTrigger = (sampleText: string, sampleLang: SpeechLanguageCode) => {
    primarySpeech.abort();
    confirmSpeech.abort();
    setLanguage(sampleLang);
    runInterpretation(sampleText, 'voice', sampleLang, true);
  };

  const handleFinalSubmit = (_spokenConfirm?: string) => {
    if (!draft) return;
    confirmSpeech.abort();
    onSubmitReport({
      rawTranscript: rawText.trim(),
      source: inputSource,
      language,
      extracted: draft,
      mergeTargetIncidentId: mergeTargetId,
    });
    setRawText('');
    setDraft(null);
    setShowEditor(false);
    setConfirmPromptOpen(false);
    setConfirmVoiceNote(null);
    setMergeTargetId(null);
    setMergeReason(null);
  };

  const handleDiscard = () => {
    confirmSpeech.abort();
    setConfirmPromptOpen(false);
    setShowEditor(false);
    setDraft(null);
    setConfirmVoiceNote(null);
  };

  const activeIncidents = incidents.filter((i) => i.status !== 'closed');

  const liveTranscriptDisplay = primarySpeech.isListening
    ? `${primarySpeech.finalTranscript} ${primarySpeech.interimTranscript}`.trim() ||
      'Listening… speak now (e.g. "Help, there is a fire near machine 12" or "वात्सवा आग लगली")'
    : '';

  return (
    <section className="panel" aria-label="Voice-First Incident Reporter">
      <div className="panel-header">
        <div className="panel-title">
          <Mic size={16} color="var(--sev-critical)" />
          <span>Voice-First Emergency Intake</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Languages size={14} color="var(--text-secondary)" />
          <select
            aria-label="Speech recognition language"
            className="field-select"
            style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}
            value={language}
            onChange={(e) => {
              primarySpeech.abort();
              primarySpeech.setError(null);
              setLanguage(e.target.value as SpeechLanguageCode);
            }}
          >
            {SPEECH_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="panel-body voice-hero">
        {/* Large Tactile Microphone Control */}
        <div className="mic-row">
          <button
            type="button"
            className={`mic-button ${primarySpeech.isListening ? 'listening' : ''}`}
            onClick={handleMicToggle}
            aria-label={
              primarySpeech.isListening
                ? 'Stop voice recording'
                : 'Start hands-free voice report'
            }
            title={
              primarySpeech.isSupported
                ? 'Click to start/stop browser speech recognition'
                : 'Speech recognition unavailable in this browser; use text fallback'
            }
          >
            {primarySpeech.isListening ? <MicOff size={28} /> : <Mic size={28} />}
          </button>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>
              {primarySpeech.isListening
                ? `Listening in ${activeLangMeta.label}… Tap mic when done`
                : primarySpeech.isSupported
                ? 'Tap Mic to Report Hands-Free'
                : 'Speech API Unavailable — Text Fallback Active'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
              {primarySpeech.isSupported
                ? 'Supports English, Hindi (हिन्दी), and Marathi (मराठी). Speak danger, machine/zone, or actions.'
                : 'Your browser does not expose Web Speech API. Type below or click a quick voice phrase simulation.'}
            </div>
          </div>
        </div>

        {primarySpeech.isListening && (
          <div
            style={{
              background: 'rgba(229, 72, 77, 0.1)',
              border: '1px solid rgba(229, 72, 77, 0.4)',
              borderRadius: 'var(--radius-sm)',
              padding: '9px 11px',
              fontSize: 13,
            }}
          >
            <span className="mono" style={{ fontSize: 11, color: '#ff8689', display: 'block' }}>
              LIVE TRANSCRIPT ({activeLangMeta.shortLabel}):
            </span>
            <span>{liveTranscriptDisplay}</span>
          </div>
        )}

        {primarySpeech.error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: 'rgba(245, 166, 35, 0.1)',
              border: '1px solid rgba(245, 166, 35, 0.4)',
              borderRadius: 'var(--radius-sm)',
              padding: '8px 10px',
              fontSize: 12,
              color: '#f3ce83',
            }}
          >
            <AlertCircle size={15} />
            <span>{primarySpeech.error}</span>
          </div>
        )}

        {/* Text Input Fallback / Transcript Box */}
        <form onSubmit={handleTextAnalyze} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label className="field-label" htmlFor="voice-fallback-input">
            Spoken Transcript / Text Fallback
          </label>
          <textarea
            id="voice-fallback-input"
            className="field-textarea"
            placeholder={activeLangMeta.placeholder}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              <Sparkles size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Local rule-based parser (no API key)
            </span>
            <button
              type="submit"
              className="btn btn-amber btn-sm"
              disabled={!rawText.trim()}
            >
              Interpret & Review
            </button>
          </div>
        </form>

        {/* Quick Voice Test Chips */}
        <div>
          <div className="field-label" style={{ marginBottom: 6 }}>
            Simulate Spoken Input (No Mic Needed)
          </div>
          <div className="sample-chips">
            {SAMPLE_VOICE_PHRASES.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className="sample-chip"
                onClick={() => handleSampleTrigger(chip.text, chip.language)}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Small "Should I submit?" Vocal / Quick Prompt */}
        {draft && confirmPromptOpen && (
          <div className="confirm-banner" role="region" aria-label="Voice submission confirmation">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13 }}>
                <Volume2 size={16} color="#ff9c5c" />
                <span>Should I submit?</span>
                {confirmSpeech.isListening && (
                  <span className="badge sev-high" style={{ fontSize: 10 }}>
                    Listening for Yes / No / Edit…
                  </span>
                )}
              </div>
              {confirmSpeech.isSupported && !confirmSpeech.isListening && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => confirmSpeech.start(language)}
                >
                  <Mic size={12} /> Voice Reply
                </button>
              )}
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Say <strong>&ldquo;Yes&rdquo; / &ldquo;Submit&rdquo;</strong> (हाँ / हो) to dispatch immediately,{' '}
              <strong>&ldquo;Edit&rdquo;</strong> to adjust details, or{' '}
              <strong>&ldquo;Cancel&rdquo;</strong> (नहीं / नाही).
            </div>

            {confirmVoiceNote && (
              <div className="mono" style={{ fontSize: 11, color: '#ffb07d' }}>
                {confirmVoiceNote}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => handleFinalSubmit()}
              >
                <Check size={14} /> Yes, Submit Report
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  confirmSpeech.abort();
                  setConfirmPromptOpen(false);
                  setShowEditor(true);
                }}
              >
                <Edit3 size={14} /> Review & Correct
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleDiscard}
              >
                <X size={14} /> Cancel
              </button>
            </div>
          </div>
        )}

        {/* Interpreted Incident Preview & Correction Card */}
        {draft && (
          <div className="interpreted-card" aria-label="Interpreted Incident Preview">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span className="badge badge-unverified">
                Local Rule-Based Interpretation (Unverified)
              </span>
              <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {draft.matchedLanguageHint}
              </span>
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              <strong>Original Transcript:</strong> &ldquo;{rawText}&rdquo;
            </div>

            {mergeReason && (
              <div
                style={{
                  background: 'rgba(59, 130, 246, 0.12)',
                  border: '1px solid rgba(59, 130, 246, 0.4)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '8px 10px',
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 600, color: '#93c5fd', marginBottom: 4 }}>
                  Deduplication Match Detected
                </div>
                <div style={{ color: 'var(--text-secondary)', marginBottom: 6 }}>
                  {mergeReason}
                </div>
                <select
                  aria-label="Target incident or new incident"
                  className="field-select"
                  value={mergeTargetId ?? 'NEW'}
                  onChange={(e) =>
                    setMergeTargetId(e.target.value === 'NEW' ? null : e.target.value)
                  }
                >
                  <option value="NEW">Create Separate New Incident</option>
                  {activeIncidents.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      Append Update to {inc.code} — {inc.locationLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!showEditor ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                <div>
                  <strong>Type / Severity:</strong> {draft.incidentType.toUpperCase()} /{' '}
                  <span style={{ color: 'var(--sev-high)', fontWeight: 600 }}>
                    {draft.severity.toUpperCase()}
                  </span>
                </div>
                <div>
                  <strong>Location:</strong> {draft.locationLabel}
                </div>
                <div>
                  <strong>Affected Zones (Reported):</strong>{' '}
                  {draft.affectedZoneIds.map((z) => z.toUpperCase()).join(', ')}
                </div>
                <div>
                  <strong>Agency:</strong> {draft.agency}
                </div>
                <div>
                  <strong>Hazards:</strong> {draft.reportedHazards.join('; ')}
                </div>
                <div>
                  <strong>Action Taken:</strong> {draft.actionTaken.join('; ')}
                </div>
                <div>
                  <strong>Assistance Required:</strong> {draft.assistanceRequired.join('; ')}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="form-grid-2">
                  <div>
                    <label className="field-label" htmlFor="edit-type">
                      Incident Type
                    </label>
                    <select
                      id="edit-type"
                      className="field-select"
                      value={draft.incidentType}
                      onChange={(e) =>
                        setDraft({ ...draft, incidentType: e.target.value as IncidentType })
                      }
                    >
                      <option value="fire">Fire / Thermal</option>
                      <option value="chemical">Chemical / Gas Leak</option>
                      <option value="electrical">Electrical Hazard</option>
                      <option value="mechanical">Mechanical Emergency</option>
                      <option value="medical">Medical / Injury</option>
                      <option value="spill">Liquid / Oil Spill</option>
                      <option value="other">Other Safety Hazard</option>
                    </select>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="edit-severity">
                      Severity
                    </label>
                    <select
                      id="edit-severity"
                      className="field-select"
                      value={draft.severity}
                      onChange={(e) =>
                        setDraft({ ...draft, severity: e.target.value as SeverityLevel })
                      }
                    >
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                </div>

                <div className="form-grid-2">
                  <div>
                    <label className="field-label" htmlFor="edit-zone">
                      Primary Zone
                    </label>
                    <select
                      id="edit-zone"
                      className="field-select"
                      value={draft.zoneId}
                      onChange={(e) => {
                        const newZoneId = e.target.value;
                        const z = FACTORY_ZONES.find((fz) => fz.id === newZoneId);
                        const nextAffected = draft.affectedZoneIds.includes(newZoneId)
                          ? draft.affectedZoneIds
                          : [newZoneId, ...draft.affectedZoneIds];
                        setDraft({
                          ...draft,
                          zoneId: newZoneId,
                          affectedZoneIds: nextAffected,
                          locationLabel: z ? `${z.code} — ${z.name}` : draft.locationLabel,
                        });
                      }}
                    >
                      {FACTORY_ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.code} — {z.shortName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="edit-machine">
                      Equipment (Optional)
                    </label>
                    <select
                      id="edit-machine"
                      className="field-select"
                      value={draft.machineId ?? ''}
                      onChange={(e) => {
                        const eqId = e.target.value || undefined;
                        const eq = FACTORY_EQUIPMENT.find((item) => item.id === eqId);
                        if (eq) {
                          const z = FACTORY_ZONES.find((fz) => fz.id === eq.zoneId);
                          setDraft({
                            ...draft,
                            machineId: eq.id,
                            zoneId: eq.zoneId,
                            locationLabel: `${eq.name} (${z?.code ?? eq.zoneId})`,
                            affectedZoneIds: draft.affectedZoneIds.includes(eq.zoneId)
                              ? draft.affectedZoneIds
                              : [eq.zoneId, ...draft.affectedZoneIds],
                          });
                        } else {
                          setDraft({ ...draft, machineId: undefined });
                        }
                      }}
                    >
                      <option value="">General Zone Area</option>
                      {FACTORY_EQUIPMENT.map((eq) => (
                        <option key={eq.id} value={eq.id}>
                          {eq.code} — {eq.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-location-label">
                    Location Description
                  </label>
                  <input
                    id="edit-location-label"
                    className="field-input"
                    value={draft.locationLabel}
                    onChange={(e) => setDraft({ ...draft, locationLabel: e.target.value })}
                  />
                </div>

                <div>
                  <span className="field-label">Affected Zones on Map (Reported)</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {FACTORY_ZONES.map((z) => {
                      const active = draft.affectedZoneIds.includes(z.id);
                      const isPrimary = draft.zoneId === z.id;
                      return (
                        <button
                          key={z.id}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-amber' : 'btn-ghost'}`}
                          disabled={isPrimary}
                          title={
                            isPrimary
                              ? 'Primary incident zone'
                              : 'Toggle potentially affected zone'
                          }
                          onClick={() => {
                            const next = active
                              ? draft.affectedZoneIds.filter((id) => id !== z.id)
                              : [...draft.affectedZoneIds, z.id];
                            setDraft({ ...draft, affectedZoneIds: next });
                          }}
                        >
                          {z.code}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-agency">
                    Designated Agency / Team
                  </label>
                  <input
                    id="edit-agency"
                    className="field-input"
                    value={draft.agency}
                    onChange={(e) => setDraft({ ...draft, agency: e.target.value })}
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-hazards">
                    Reported Hazards (comma-separated)
                  </label>
                  <input
                    id="edit-hazards"
                    className="field-input"
                    value={draft.reportedHazards.join(', ')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        reportedHazards: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-actions">
                    Action Taken (comma-separated)
                  </label>
                  <input
                    id="edit-actions"
                    className="field-input"
                    value={draft.actionTaken.join(', ')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        actionTaken: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-assist">
                    Assistance Required (comma-separated)
                  </label>
                  <input
                    id="edit-assist"
                    className="field-input"
                    value={draft.assistanceRequired.join(', ')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        assistanceRequired: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={handleDiscard}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => handleFinalSubmit()}
                  >
                    <Send size={14} />
                    {mergeTargetId ? 'Submit Update to Existing Incident' : 'Dispatch New Incident'}
                  </button>
                </div>
              </div>
            )}

            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{draft.parserNotes}</div>
          </div>
        )}
      </div>
    </section>
  );
};
