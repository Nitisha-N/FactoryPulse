import React, { useEffect, useState } from 'react';
import { FactoryMap } from './components/FactoryMap';
import { HeaderBar } from './components/HeaderBar';
import { IncidentDetailTimeline } from './components/IncidentDetailTimeline';
import { IncidentFeed } from './components/IncidentFeed';
import { ResponderNotificationRail } from './components/ResponderNotificationRail';
import {
  DraftSubmissionPayload,
  VoiceReporterDock,
} from './components/VoiceReporterDock';
import { FACTORY_ZONES, OPERATOR_PROFILES } from './data/factoryLayout';
import { createSeedState } from './data/seedData';
import {
  ConcernItem,
  Incident,
  IncidentStatus,
  OperatorProfile,
  ResponderNotification,
  SpeechLanguageCode,
  TimelineEntry,
} from './types/incident';
import { parseVoiceOrTextReport } from './utils/incidentParser';
import { generatePostIncidentReview } from './utils/reviewGenerator';

const STORAGE_KEY = 'factory_pulse_state_v1';

interface PersistedState {
  incidents: Incident[];
  notifications: ResponderNotification[];
  nextCounter: number;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (Array.isArray(parsed.incidents) && parsed.incidents.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed state if localStorage is unavailable or corrupt
  }
  return createSeedState();
}

function mergeUniqueStrings(existing: string[], incoming: string[]): string[] {
  const cleanedIncoming = incoming.filter(
    (item) => !item.toLowerCase().includes('no protective action confirmed')
  );
  const base = existing.filter(
    (item) =>
      cleanedIncoming.length === 0 ||
      !item.toLowerCase().includes('no protective action confirmed')
  );
  return Array.from(new Set([...base, ...cleanedIncoming]));
}

export const App: React.FC = () => {
  const plantName =
    import.meta.env.VITE_PLANT_NAME || 'Pune Plant 04 — Fabrication & Process Facility';
  const defaultSpeechLang =
    (import.meta.env.VITE_DEFAULT_SPEECH_LANG as SpeechLanguageCode) || 'en-IN';

  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(
    () => state.incidents[0]?.id ?? null
  );
  const [selectedZoneFilter, setSelectedZoneFilter] = useState<string | null>(null);
  const [activeOperator, setActiveOperator] = useState<OperatorProfile>(
    OPERATOR_PROFILES[0]
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [, setClockTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setClockTick((n) => n + 1), 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  const handleResetDemo = () => {
    const fresh = createSeedState();
    setState(fresh);
    setSelectedIncidentId(fresh.incidents[0]?.id ?? null);
    setSelectedZoneFilter(null);
    showToast('Demo data reset to seeded Zone E fire incident.');
  };

  const handleSubmitReport = (payload: DraftSubmissionPayload) => {
    const nowIso = new Date().toISOString();
    const { rawTranscript, source, language, extracted, mergeTargetIncidentId } = payload;

    // Deduplication: Merge into matching active incident if selected
    if (mergeTargetIncidentId) {
      setState((prev) => {
        const updatedIncidents = prev.incidents.map((inc) => {
          if (inc.id !== mergeTargetIncidentId) return inc;

          const nextAffectedZones = mergeUniqueStrings(
            inc.affectedZoneIds,
            extracted.affectedZoneIds
          );
          const nextHazards = mergeUniqueStrings(
            inc.reportedHazards,
            extracted.reportedHazards
          );
          const nextActions = mergeUniqueStrings(inc.actionTaken, extracted.actionTaken);
          const nextAssistance = mergeUniqueStrings(
            inc.assistanceRequired,
            extracted.assistanceRequired
          );

          const existingConcernTexts = new Set(inc.concerns.map((c) => c.text));
          const addedConcerns: ConcernItem[] = extracted.concerns
            .filter((c) => !existingConcernTexts.has(c))
            .map((c, idx) => ({
              id: `con-${Date.now()}-${idx}`,
              text: c,
              raisedAt: nowIso,
              raisedBy: `${activeOperator.name} (Parsed)`,
              resolved: false,
            }));

          const isResponder = activeOperator.isResponder;
          const mergedEntry: TimelineEntry = {
            id: `tl-${Date.now()}`,
            timestamp: nowIso,
            reporterName: activeOperator.name,
            reporterRole: activeOperator.role,
            source,
            language,
            rawTranscript,
            interpretedContent: `Merged update for ${inc.code}: ${extracted.summary}. Actions: ${extracted.actionTaken.join(
              ', '
            )}.`,
            statusAtTime: inc.status,
            verification: isResponder ? 'responder_verified' : 'reported_unverified',
            kind: 'merged_report',
            detailsSnapshot: {
              locationLabel: extracted.locationLabel,
              affectedZoneIds: nextAffectedZones,
              actionTaken: extracted.actionTaken,
              assistanceRequired: extracted.assistanceRequired,
            },
          };

          return {
            ...inc,
            affectedZoneIds: nextAffectedZones,
            reportedHazards: nextHazards,
            actionTaken: nextActions,
            assistanceRequired: nextAssistance,
            updatedAt: nowIso,
            latestResponderUpdate: isResponder
              ? rawTranscript
              : inc.latestResponderUpdate,
            concerns: [...inc.concerns, ...addedConcerns],
            timeline: [...inc.timeline, mergedEntry],
          };
        });

        return { ...prev, incidents: updatedIncidents };
      });

      setSelectedIncidentId(mergeTargetIncidentId);
      showToast('Report merged into existing active incident (duplicate avoided).');
      return;
    }

    // Create a brand new incident + simulated responder notifications
    const code = `INC-${state.nextCounter}`;
    const newId = `inc-${Date.now()}`;
    const designatedResponder =
      extracted.incidentType === 'electrical'
        ? OPERATOR_PROFILES[3]
        : extracted.incidentType === 'chemical' || extracted.incidentType === 'spill'
        ? OPERATOR_PROFILES[2]
        : OPERATOR_PROFILES[1];

    const newConcerns: ConcernItem[] = extracted.concerns.map((text, idx) => ({
      id: `con-${Date.now()}-${idx}`,
      text,
      raisedAt: nowIso,
      raisedBy: 'Local Rule-Based Parser',
      resolved: false,
    }));

    const newIncident: Incident = {
      id: newId,
      code,
      title: extracted.summary,
      type: extracted.incidentType,
      severity: extracted.severity,
      status: 'reported',
      locationLabel: extracted.locationLabel,
      machineId: extracted.machineId,
      primaryZoneId: extracted.zoneId,
      affectedZoneIds: extracted.affectedZoneIds,
      verification: 'reported_unverified',
      agency: extracted.agency,
      reportedHazards: extracted.reportedHazards,
      actionTaken: extracted.actionTaken,
      assistanceRequired: extracted.assistanceRequired,
      createdAt: nowIso,
      updatedAt: nowIso,
      acknowledgedBy: [],
      concerns: newConcerns,
      timeline: [
        {
          id: `tl-${Date.now()}`,
          timestamp: nowIso,
          reporterName: activeOperator.name,
          reporterRole: activeOperator.role,
          source,
          language,
          rawTranscript,
          interpretedContent: `Initial ${source} report (${extracted.matchedLanguageHint}): ${extracted.summary}. Hazards: ${extracted.reportedHazards.join(
            '; '
          )}.`,
          statusAtTime: 'reported',
          verification: 'reported_unverified',
          kind: 'initial_report',
          detailsSnapshot: {
            locationLabel: extracted.locationLabel,
            affectedZoneIds: extracted.affectedZoneIds,
            actionTaken: extracted.actionTaken,
            assistanceRequired: extracted.assistanceRequired,
            reportedHazards: extracted.reportedHazards,
          },
        },
      ],
    };

    const newNotification: ResponderNotification = {
      id: `notif-${Date.now()}`,
      incidentId: newId,
      incidentCode: code,
      recipientRole: designatedResponder.role,
      recipientName: designatedResponder.name,
      message: `${extracted.severity.toUpperCase()} ${extracted.incidentType.toUpperCase()} reported at ${
        extracted.locationLabel
      }. Assistance: ${extracted.assistanceRequired[0] ?? 'Assess scene'}.`,
      severity: extracted.severity,
      createdAt: nowIso,
      acknowledged: false,
    };

    setState((prev) => ({
      incidents: [newIncident, ...prev.incidents],
      notifications: [newNotification, ...prev.notifications],
      nextCounter: prev.nextCounter + 1,
    }));

    setSelectedIncidentId(newId);
    setSelectedZoneFilter(null);
    showToast(
      `Dispatched ${code} and alerted ${designatedResponder.role} (${designatedResponder.name}).`
    );
  };

  const handleAcknowledge = (incidentId: string, notifId?: string) => {
    const nowIso = new Date().toISOString();
    const ackActor = activeOperator.isResponder
      ? activeOperator
      : OPERATOR_PROFILES[1];

    setState((prev) => {
      const incidents = prev.incidents.map((inc) => {
        if (inc.id !== incidentId) return inc;
        const latencySeconds = Math.max(
          1,
          Math.round((new Date(nowIso).getTime() - new Date(inc.createdAt).getTime()) / 1000)
        );
        const nextStatus: IncidentStatus =
          inc.status === 'reported' ? 'acknowledged' : inc.status;

        const ackEntry: TimelineEntry = {
          id: `tl-${Date.now()}`,
          timestamp: nowIso,
          reporterName: ackActor.name,
          reporterRole: ackActor.role,
          source: 'system',
          interpretedContent: `Acknowledged ${inc.code} (${latencySeconds}s after initial report).`,
          statusAtTime: nextStatus,
          verification: 'responder_verified',
          kind: 'acknowledgement',
        };

        return {
          ...inc,
          status: nextStatus,
          updatedAt: nowIso,
          acknowledgedBy: [
            ...inc.acknowledgedBy,
            {
              id: `ack-${Date.now()}`,
              responderName: ackActor.name,
              responderRole: ackActor.role,
              acknowledgedAt: nowIso,
              latencySeconds,
            },
          ],
          timeline: [...inc.timeline, ackEntry],
        };
      });

      const notifications = prev.notifications.map((n) => {
        if (notifId ? n.id === notifId : n.incidentId === incidentId && !n.acknowledged) {
          return { ...n, acknowledged: true, acknowledgedAt: nowIso };
        }
        return n;
      });

      return { ...prev, incidents, notifications };
    });

    showToast(`Acknowledged by ${ackActor.name} (${ackActor.role}).`);
  };

  const handleChangeStatus = (incidentId: string, nextStatus: IncidentStatus) => {
    const nowIso = new Date().toISOString();

    setState((prev) => {
      const incidents = prev.incidents.map((inc) => {
        if (inc.id !== incidentId || inc.status === nextStatus) return inc;

        const containedAt =
          nextStatus === 'contained' && !inc.containedAt ? nowIso : inc.containedAt;
        const closedAt = nextStatus === 'closed' ? nowIso : undefined;

        const updatedIncident: Incident = {
          ...inc,
          status: nextStatus,
          updatedAt: nowIso,
          containedAt,
          closedAt,
          timeline: [
            ...inc.timeline,
            {
              id: `tl-${Date.now()}`,
              timestamp: nowIso,
              reporterName: activeOperator.name,
              reporterRole: activeOperator.role,
              source: 'system',
              interpretedContent: `Incident status updated from ${inc.status.toUpperCase()} to ${nextStatus.toUpperCase()}.`,
              statusAtTime: nextStatus,
              verification: activeOperator.isResponder
                ? 'responder_verified'
                : inc.verification,
              kind: 'status_change',
            },
          ],
        };

        if (nextStatus === 'closed') {
          updatedIncident.review = generatePostIncidentReview(updatedIncident, nowIso);
        }

        return updatedIncident;
      });

      return { ...prev, incidents };
    });

    showToast(
      nextStatus === 'closed'
        ? 'Incident closed — Post-Incident Review generated from stored logs.'
        : `Status updated to ${nextStatus.toUpperCase()}.`
    );
  };

  const handleVerifyFacts = (incidentId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      incidents: prev.incidents.map((inc) => {
        if (inc.id !== incidentId) return inc;
        return {
          ...inc,
          verification: 'responder_verified',
          updatedAt: nowIso,
          timeline: [
            ...inc.timeline,
            {
              id: `tl-${Date.now()}`,
              timestamp: nowIso,
              reporterName: activeOperator.name,
              reporterRole: activeOperator.role,
              source: 'system',
              interpretedContent:
                'On-scene responder verified reported location and hazard details as confirmed facts.',
              statusAtTime: inc.status,
              verification: 'responder_verified',
              kind: 'field_correction',
            },
          ],
        };
      }),
    }));
    showToast('Incident marked as Responder Verified.');
  };

  const handleAddResponderUpdate = (
    incidentId: string,
    text: string,
    source: 'voice' | 'text',
    language: SpeechLanguageCode,
    markVerified: boolean
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      incidents: prev.incidents.map((inc) => {
        if (inc.id !== incidentId) return inc;
        const nextVerification = markVerified
          ? 'responder_verified'
          : inc.verification;
        const nextStatus: IncidentStatus =
          inc.status === 'reported' || inc.status === 'acknowledged'
            ? 'responding'
            : inc.status;

        // Parse responder update for newly mentioned zones or actions so map & details stay live
        const parsedUpdate = parseVoiceOrTextReport(text, language, inc.primaryZoneId);
        const explicitlyMentionedZones = FACTORY_ZONES.filter((z) => {
          const letter = z.id.split('-')[1];
          return new RegExp(`\\bzone[\\s-]*${letter}\\b`, 'i').test(text);
        }).map((z) => z.id);
        const nextAffectedZones = mergeUniqueStrings(
          inc.affectedZoneIds,
          explicitlyMentionedZones.length > 0
            ? explicitlyMentionedZones
            : parsedUpdate.zoneId !== inc.primaryZoneId
            ? [parsedUpdate.zoneId]
            : []
        );
        const nextActions = mergeUniqueStrings(inc.actionTaken, parsedUpdate.actionTaken);

        const updateEntry: TimelineEntry = {
          id: `tl-${Date.now()}`,
          timestamp: nowIso,
          reporterName: activeOperator.name,
          reporterRole: activeOperator.role,
          source,
          language,
          rawTranscript: source === 'voice' ? text : undefined,
          interpretedContent: text,
          statusAtTime: nextStatus,
          verification: markVerified
            ? 'responder_verified'
            : 'reported_unverified',
          kind: 'responder_update',
          detailsSnapshot: {
            affectedZoneIds: nextAffectedZones,
            actionTaken: parsedUpdate.actionTaken,
          },
        };

        return {
          ...inc,
          status: nextStatus,
          verification: nextVerification,
          affectedZoneIds: nextAffectedZones,
          actionTaken: nextActions,
          updatedAt: nowIso,
          latestResponderUpdate: text,
          timeline: [...inc.timeline, updateEntry],
        };
      }),
    }));
    showToast('Update added to live incident timeline.');
  };

  const handleToggleAffectedZone = (incidentId: string, zoneId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      incidents: prev.incidents.map((inc) => {
        if (inc.id !== incidentId || inc.primaryZoneId === zoneId) return inc;
        const exists = inc.affectedZoneIds.includes(zoneId);
        const nextZones = exists
          ? inc.affectedZoneIds.filter((z) => z !== zoneId)
          : [...inc.affectedZoneIds, zoneId];
        const zoneCode = zoneId.toUpperCase();
        const zoneEntry: TimelineEntry = {
          id: `tl-${Date.now()}`,
          timestamp: nowIso,
          reporterName: activeOperator.name,
          reporterRole: activeOperator.role,
          source: 'system',
          interpretedContent: exists
            ? `Removed ${zoneCode} from reported affected zones on map.`
            : `Added ${zoneCode} to affected zones on map.`,
          statusAtTime: inc.status,
          verification: activeOperator.isResponder
            ? 'responder_verified'
            : 'reported_unverified',
          kind: 'field_correction',
        };
        return {
          ...inc,
          affectedZoneIds: nextZones,
          updatedAt: nowIso,
          timeline: [...inc.timeline, zoneEntry],
        };
      }),
    }));
  };

  const handleAddConcern = (incidentId: string, text: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      incidents: prev.incidents.map((inc) => {
        if (inc.id !== incidentId) return inc;
        return {
          ...inc,
          updatedAt: nowIso,
          concerns: [
            ...inc.concerns,
            {
              id: `con-${Date.now()}`,
              text,
              raisedAt: nowIso,
              raisedBy: activeOperator.name,
              resolved: false,
            },
          ],
        };
      }),
    }));
  };

  const handleResolveConcern = (incidentId: string, concernId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      incidents: prev.incidents.map((inc) => {
        if (inc.id !== incidentId) return inc;
        const target = inc.concerns.find((c) => c.id === concernId);
        return {
          ...inc,
          updatedAt: nowIso,
          concerns: inc.concerns.map((c) =>
            c.id === concernId
              ? {
                  ...c,
                  resolved: true,
                  resolvedAt: nowIso,
                  resolvedBy: activeOperator.name,
                }
              : c
          ),
          timeline: target
            ? [
                ...inc.timeline,
                {
                  id: `tl-${Date.now()}`,
                  timestamp: nowIso,
                  reporterName: activeOperator.name,
                  reporterRole: activeOperator.role,
                  source: 'system',
                  interpretedContent: `Resolved concern: "${target.text}"`,
                  statusAtTime: inc.status,
                  verification: 'responder_verified',
                  kind: 'concern_resolved',
                },
              ]
            : inc.timeline,
        };
      }),
    }));
  };

  const selectedIncident =
    state.incidents.find((inc) => inc.id === selectedIncidentId) ??
    state.incidents[0] ??
    null;

  return (
    <div className="app-shell">
      <HeaderBar
        plantName={plantName}
        incidents={state.incidents}
        notifications={state.notifications}
        activeOperator={activeOperator}
        onSelectOperator={setActiveOperator}
        onResetDemo={handleResetDemo}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: 18,
            right: 18,
            zIndex: 60,
            background: '#1f2530',
            border: '1px solid var(--sev-high)',
            color: 'var(--text-primary)',
            padding: '10px 15px',
            borderRadius: 'var(--radius-md)',
            boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          {toastMessage}
        </div>
      )}

      <main className="dashboard-main">
        <ResponderNotificationRail
          notifications={state.notifications}
          onAcknowledgeNotification={(notifId, incidentId) =>
            handleAcknowledge(incidentId, notifId)
          }
          onSelectIncident={(id) => setSelectedIncidentId(id)}
        />

        <div className="workspace-grid">
          <div className="left-column">
            <VoiceReporterDock
              incidents={state.incidents}
              defaultLanguage={defaultSpeechLang}
              preselectedZoneId={selectedZoneFilter}
              onSubmitReport={handleSubmitReport}
            />

            <IncidentFeed
              incidents={state.incidents}
              selectedIncidentId={selectedIncident?.id ?? null}
              selectedZoneFilter={selectedZoneFilter}
              onSelectIncident={(id) => setSelectedIncidentId(id)}
              onQuickAcknowledge={(id) => handleAcknowledge(id)}
            />
          </div>

          <div className="right-column">
            <FactoryMap
              incidents={state.incidents}
              selectedIncidentId={selectedIncident?.id ?? null}
              selectedZoneFilter={selectedZoneFilter}
              onSelectZone={(z) => setSelectedZoneFilter(z)}
              onSelectIncident={(id) => setSelectedIncidentId(id)}
            />

            <IncidentDetailTimeline
              incident={selectedIncident}
              activeOperator={activeOperator}
              onAcknowledge={(id) => handleAcknowledge(id)}
              onChangeStatus={handleChangeStatus}
              onVerifyFacts={handleVerifyFacts}
              onAddResponderUpdate={handleAddResponderUpdate}
              onAddConcern={handleAddConcern}
              onResolveConcern={handleResolveConcern}
              onToggleAffectedZone={handleToggleAffectedZone}
            />
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
