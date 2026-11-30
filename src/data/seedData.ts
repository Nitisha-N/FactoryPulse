import { Incident, ResponderNotification } from '../types/incident';

export function createSeedState(): {
  incidents: Incident[];
  notifications: ResponderNotification[];
  nextCounter: number;
} {
  const now = Date.now();
  const t0 = new Date(now - 6 * 60 * 1000).toISOString(); // 6 min ago
  const t1 = new Date(now - 5 * 60 * 1000 - 15 * 1000).toISOString(); // 5m 15s ago
  const t2 = new Date(now - 2 * 60 * 1000 - 40 * 1000).toISOString(); // 2m 40s ago

  const seededIncident: Incident = {
    id: 'inc-seed-2041',
    code: 'INC-2041',
    title: 'Thermal Ignition & Heavy Smoke near Boiler B-1 (ZONE E)',
    type: 'fire',
    severity: 'high',
    status: 'responding',
    locationLabel: 'Boiler B-1 (ZONE E)',
    machineId: 'eq-blr-01',
    primaryZoneId: 'zone-e',
    affectedZoneIds: ['zone-e', 'zone-b', 'zone-f'],
    verification: 'responder_verified',
    agency: 'Plant Fire Brigade & EHS',
    reportedHazards: [
      'Insulated oil line ignition on Boiler B-1',
      'Heavy smoke drifting toward Zone B corridor',
      'Proximity to HV Switchgear SUB-01',
    ],
    actionTaken: [
      'Pressed emergency stop (E-stop)',
      'Shut off supply / fuel valve',
      'Evacuating nearby personnel from Zone E',
    ],
    assistanceRequired: [
      'Fire suppression team',
      'Electrical lockout / isolation',
    ],
    createdAt: t0,
    updatedAt: t2,
    acknowledgedBy: [
      {
        id: 'ack-seed-1',
        responderName: 'Capt. Vikram Nair',
        responderRole: 'Plant Fire Lead',
        acknowledgedAt: t1,
        latencySeconds: 45,
        note: 'Fire team en route with CO2 & foam units.',
      },
    ],
    latestResponderUpdate:
      'Fuel supply valve confirmed shut; CO2 suppression active on Boiler B-1 base. Waiting on HV Switchgear SUB-01 lockout confirmation.',
    concerns: [
      {
        id: 'con-seed-1',
        text: 'Confirm HV Switchgear SUB-01 electrical isolation before foam washdown',
        raisedAt: t2,
        raisedBy: 'Capt. Vikram Nair',
        resolved: false,
      },
      {
        id: 'con-seed-2',
        text: 'Verify Zone E operator headcount at Assembly Point East',
        raisedAt: t0,
        raisedBy: 'Automated Heuristic',
        resolved: true,
        resolvedAt: t2,
        resolvedBy: 'Capt. Vikram Nair',
      },
    ],
    timeline: [
      {
        id: 'tl-seed-1',
        timestamp: t0,
        reporterName: 'Anil Jadhav',
        reporterRole: 'Utility Shift Tech',
        source: 'voice',
        language: 'en-IN',
        rawTranscript:
          'Fire near boiler B-1! Oil line leaking and catching fire, lots of smoke. Hit emergency stop, getting everyone out of Zone E.',
        interpretedContent:
          'Initial voice report: Fire / Thermal hazard at Boiler B-1 (ZONE E). Heavy smoke reported; operator triggered E-stop and initiated evacuation.',
        statusAtTime: 'reported',
        verification: 'reported_unverified',
        kind: 'initial_report',
        detailsSnapshot: {
          locationLabel: 'Boiler B-1 (ZONE E)',
          affectedZoneIds: ['zone-e', 'zone-b'],
          actionTaken: ['Pressed emergency stop (E-stop)', 'Evacuating nearby personnel'],
          assistanceRequired: ['Fire suppression team'],
          reportedHazards: ['Active fire / smoke hazard reported', 'Oil line ignition'],
        },
      },
      {
        id: 'tl-seed-2',
        timestamp: t1,
        reporterName: 'Capt. Vikram Nair',
        reporterRole: 'Plant Fire Lead',
        source: 'system',
        interpretedContent:
          'Acknowledged alert in 45s. Dispatching Plant Fire Brigade to Zone E North Door.',
        statusAtTime: 'acknowledged',
        verification: 'responder_verified',
        kind: 'acknowledgement',
      },
      {
        id: 'tl-seed-3',
        timestamp: t2,
        reporterName: 'Capt. Vikram Nair',
        reporterRole: 'Plant Fire Lead',
        source: 'voice',
        language: 'en-IN',
        rawTranscript:
          'On scene at Boiler B-1. Fuel valve is shut and headcount is clear, smoke drifting toward Zone F control corridor. Need electrical isolation on SUB-01.',
        interpretedContent:
          'Responder field verification: Fuel valve isolated, Zone E headcount verified clear. Smoke drift extends advisory boundary to Zone F; awaiting SUB-01 electrical LOTO.',
        statusAtTime: 'responding',
        verification: 'responder_verified',
        kind: 'responder_update',
        detailsSnapshot: {
          affectedZoneIds: ['zone-e', 'zone-b', 'zone-f'],
          actionTaken: ['Shut off supply / fuel valve'],
          assistanceRequired: ['Electrical lockout / isolation'],
        },
      },
    ],
  };

  const notifications: ResponderNotification[] = [
    {
      id: 'notif-seed-1',
      incidentId: seededIncident.id,
      incidentCode: seededIncident.code,
      recipientRole: 'Plant Fire Lead',
      recipientName: 'Capt. Vikram Nair',
      message: 'HIGH FIRE ALERT at Boiler B-1 (ZONE E) — Fire suppression team requested.',
      severity: 'high',
      createdAt: t0,
      acknowledged: true,
      acknowledgedAt: t1,
    },
    {
      id: 'notif-seed-2',
      incidentId: seededIncident.id,
      incidentCode: seededIncident.code,
      recipientRole: 'Electrical & Isolation Lead',
      recipientName: 'Suresh Patil',
      message: 'LOTO isolation requested near HV Switchgear SUB-01 (ZONE E) for INC-2041.',
      severity: 'high',
      createdAt: t2,
      acknowledged: false,
    },
  ];

  return {
    incidents: [seededIncident],
    notifications,
    nextCounter: 2042,
  };
}
