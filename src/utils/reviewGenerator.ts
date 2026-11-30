import { Incident, PostIncidentReview } from '../types/incident';

export function formatDurationSeconds(seconds: number | null): string {
  if (seconds === null || seconds < 0) return 'N/A';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m`;
}

export function generatePostIncidentReview(incident: Incident, closedAtIso: string): PostIncidentReview {
  const createdMs = new Date(incident.createdAt).getTime();
  const closedMs = new Date(closedAtIso).getTime();

  const sortedAcks = [...incident.acknowledgedBy].sort(
    (a, b) => new Date(a.acknowledgedAt).getTime() - new Date(b.acknowledgedAt).getTime()
  );

  const firstAckSeconds =
    sortedAcks.length > 0
      ? Math.max(0, Math.round((new Date(sortedAcks[0].acknowledgedAt).getTime() - createdMs) / 1000))
      : null;

  const timeToContainSeconds = incident.containedAt
    ? Math.max(0, Math.round((new Date(incident.containedAt).getTime() - createdMs) / 1000))
    : null;

  const totalDurationSeconds = Math.max(0, Math.round((closedMs - createdMs) / 1000));

  const chronology = incident.timeline.map((entry) => ({
    timestamp: entry.timestamp,
    actor: `${entry.reporterName} (${entry.reporterRole})`,
    event: entry.rawTranscript
      ? `${entry.interpretedContent} — Transcript: "${entry.rawTranscript}"`
      : entry.interpretedContent,
    verification: entry.verification,
  }));

  const reportedActions = Array.from(
    new Set(
      incident.actionTaken.filter(
        (a) => !a.toLowerCase().includes('no protective action confirmed')
      )
    )
  );

  const observations: string[] = [];

  if (firstAckSeconds === null) {
    observations.push(
      'Generated Observation: No formal responder acknowledgement was logged before closure; verify whether radio or verbal acknowledgement occurred off-system.'
    );
  } else if (firstAckSeconds > 120) {
    observations.push(
      `Generated Observation: First recorded acknowledgement took ${formatDurationSeconds(
        firstAckSeconds
      )}, exceeding a 2-minute target window for ${incident.severity.toUpperCase()} incidents.`
    );
  } else {
    observations.push(
      `Generated Observation: Initial alert was acknowledged within ${formatDurationSeconds(
        firstAckSeconds
      )}, supporting rapid early coordination.`
    );
  }

  const openConcerns = incident.concerns.filter((c) => !c.resolved);
  if (openConcerns.length > 0) {
    observations.push(
      `Generated Observation: ${openConcerns.length} logged concern(s) remained unresolved at closure (${openConcerns
        .map((c) => c.text)
        .join('; ')}). Recommend confirming physical sign-off.`
    );
  }

  const unverifiedEntries = incident.timeline.filter(
    (t) => t.verification === 'reported_unverified'
  ).length;
  const verifiedEntries = incident.timeline.filter(
    (t) => t.verification === 'responder_verified'
  ).length;

  if (verifiedEntries === 0) {
    observations.push(
      'Generated Observation: All stored timeline entries remained marked as unverified reports; encourage on-scene responders to mark verified field facts before closing.'
    );
  } else if (unverifiedEntries > verifiedEntries) {
    observations.push(
      `Generated Observation: ${unverifiedEntries} unverified report(s) vs. ${verifiedEntries} responder-verified entry/entries recorded; ensure final hazard clearance is explicitly verified.`
    );
  }

  if (incident.affectedZoneIds.length > 1) {
    observations.push(
      `Generated Observation: Incident spanned or potentially affected ${incident.affectedZoneIds.length} zones (${incident.affectedZoneIds
        .map((z) => z.toUpperCase())
        .join(', ')}). Cross-zone muster and ventilation checks should be reviewed.`
    );
  }

  const multilingualCount = incident.timeline.filter(
    (t) => t.language && !t.language.startsWith('en')
  ).length;
  if (multilingualCount > 0) {
    observations.push(
      `Generated Observation: ${multilingualCount} non-English voice update(s) were processed via local rule-based parsing; review original transcripts for nuance.`
    );
  }

  const outcome =
    openConcerns.length === 0
      ? `Incident ${incident.code} progressed to CLOSED in ${formatDurationSeconds(
          totalDurationSeconds
        )} with all logged concerns resolved.`
      : `Incident ${incident.code} was marked CLOSED after ${formatDurationSeconds(
          totalDurationSeconds
        )}, though ${openConcerns.length} concern(s) remained open in the log.`;

  return {
    generatedAt: closedAtIso,
    incidentId: incident.id,
    incidentCode: incident.code,
    summary: `${incident.title}. Category: ${incident.severity.toUpperCase()} ${incident.type}. ${
      incident.timeline.length
    } timeline events recorded across ${incident.affectedZoneIds.length} zone(s).`,
    chronology,
    reportedActions:
      reportedActions.length > 0
        ? reportedActions
        : ['No specific containment or isolation actions were logged in structured fields.'],
    acknowledgementMetrics: {
      firstAckSeconds,
      totalAcknowledgements: sortedAcks.length,
      timeToContainSeconds,
      totalDurationSeconds,
    },
    outcome,
    generatedObservations: observations,
    disclaimer:
      'Generated Observation (Automated Heuristic — Not Verified Fact): Summary metrics and communication-gap observations are synthesized solely from local stored logs and should be reviewed by EHS personnel.',
  };
}
