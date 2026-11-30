export type IncidentStatus =
  | 'reported'
  | 'acknowledged'
  | 'responding'
  | 'contained'
  | 'closed';

export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low';

export type IncidentType =
  | 'fire'
  | 'chemical'
  | 'electrical'
  | 'mechanical'
  | 'medical'
  | 'spill'
  | 'other';

export type VerificationState = 'reported_unverified' | 'responder_verified';

export type SpeechLanguageCode = 'en-US' | 'en-IN' | 'hi-IN' | 'mr-IN';

export interface OperatorProfile {
  id: string;
  name: string;
  role: string;
  badge: string;
  isResponder: boolean;
}

export interface FactoryEquipment {
  id: string;
  code: string;
  name: string;
  zoneId: string;
  x: number;
  y: number;
  kind: 'press' | 'cnc' | 'oven' | 'tank' | 'boiler' | 'switchgear' | 'conveyor' | 'control';
  aliases: string[];
}

export interface FactoryZone {
  id: string;
  code: string;
  name: string;
  shortName: string;
  description: string;
  x: number;
  y: number;
  width: number;
  height: number;
  adjacentZoneIds: string[];
  exits: { label: string; x: number; y: number }[];
}

export interface ExtractedIncidentFields {
  incidentType: IncidentType;
  severity: SeverityLevel;
  locationLabel: string;
  machineId?: string;
  zoneId: string;
  agency: string;
  reportedHazards: string[];
  affectedZoneIds: string[];
  actionTaken: string[];
  assistanceRequired: string[];
  concerns: string[];
  summary: string;
  parserNotes: string;
  matchedLanguageHint: string;
}

export interface TimelineEntry {
  id: string;
  timestamp: string;
  reporterName: string;
  reporterRole: string;
  source: 'voice' | 'text' | 'system';
  language?: SpeechLanguageCode;
  rawTranscript?: string;
  interpretedContent: string;
  statusAtTime: IncidentStatus;
  verification: VerificationState;
  kind:
    | 'initial_report'
    | 'merged_report'
    | 'acknowledgement'
    | 'responder_update'
    | 'status_change'
    | 'field_correction'
    | 'concern_resolved';
  detailsSnapshot?: {
    locationLabel?: string;
    affectedZoneIds?: string[];
    actionTaken?: string[];
    assistanceRequired?: string[];
    reportedHazards?: string[];
  };
}

export interface ConcernItem {
  id: string;
  text: string;
  raisedAt: string;
  raisedBy: string;
  resolved: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface AcknowledgementRecord {
  id: string;
  responderName: string;
  responderRole: string;
  acknowledgedAt: string;
  latencySeconds: number;
  note?: string;
}

export interface ResponderNotification {
  id: string;
  incidentId: string;
  incidentCode: string;
  recipientRole: string;
  recipientName: string;
  message: string;
  severity: SeverityLevel;
  createdAt: string;
  acknowledged: boolean;
  acknowledgedAt?: string;
}

export interface PostIncidentReview {
  generatedAt: string;
  incidentId: string;
  incidentCode: string;
  summary: string;
  chronology: {
    timestamp: string;
    actor: string;
    event: string;
    verification: VerificationState;
  }[];
  reportedActions: string[];
  acknowledgementMetrics: {
    firstAckSeconds: number | null;
    totalAcknowledgements: number;
    timeToContainSeconds: number | null;
    totalDurationSeconds: number;
  };
  outcome: string;
  generatedObservations: string[];
  disclaimer: string;
}

export interface Incident {
  id: string;
  code: string;
  title: string;
  type: IncidentType;
  severity: SeverityLevel;
  status: IncidentStatus;
  locationLabel: string;
  machineId?: string;
  primaryZoneId: string;
  affectedZoneIds: string[];
  verification: VerificationState;
  agency: string;
  reportedHazards: string[];
  actionTaken: string[];
  assistanceRequired: string[];
  createdAt: string;
  updatedAt: string;
  containedAt?: string;
  closedAt?: string;
  acknowledgedBy: AcknowledgementRecord[];
  latestResponderUpdate?: string;
  concerns: ConcernItem[];
  timeline: TimelineEntry[];
  review?: PostIncidentReview;
}
