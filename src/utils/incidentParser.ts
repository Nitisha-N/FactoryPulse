import { FACTORY_EQUIPMENT, FACTORY_ZONES } from '../data/factoryLayout';
import {
  ExtractedIncidentFields,
  Incident,
  IncidentType,
  SeverityLevel,
  SpeechLanguageCode,
} from '../types/incident';

export type VocalConfirmIntent = 'confirm' | 'cancel' | 'edit' | 'unknown';

interface KeywordGroup {
  type: IncidentType;
  agency: string;
  patterns: RegExp[];
  defaultHazard: string;
}

const TYPE_RULES: KeywordGroup[] = [
  {
    type: 'fire',
    agency: 'Plant Fire Brigade & EHS',
    patterns: [
      /\b(fire|flames?|burning|smoke|ignite|ignition|blaze|smolder|smouldering)\b/i,
      /(आग|लपटें|धुआं|धुआँ|धूर|जळ|जल|लगली|लागली|लगी|वात्सवा|वाचवा|बचाओ)/i,
    ],
    defaultHazard: 'Active fire / smoke hazard reported',
  },
  {
    type: 'chemical',
    agency: 'Hazmat Team & EHS',
    patterns: [
      /\b(chemical|solvent|gas|fumes?|vapor|vapour|toxic|ammonia|chlorine|acid|leak|leaking)\b/i,
      /(केमिकल|रसायन|गैस|गॅस|रिसाव|गळती|वायू|धूर|फ्यूम)/i,
    ],
    defaultHazard: 'Hazardous chemical / vapor release reported',
  },
  {
    type: 'electrical',
    agency: 'Electrical Isolation & Maintenance',
    patterns: [
      /\b(spark|sparks|sparking|arc|arcing|short circuit|shock|electrocution|voltage|breaker|switchgear)\b/i,
      /(शॉर्ट सर्किट|चिंगारी|ठिणगी|करंट|वीज|बिजली)/i,
    ],
    defaultHazard: 'Electrical arc / energized equipment hazard',
  },
  {
    type: 'medical',
    agency: 'Site Medical & First Aid',
    patterns: [
      /\b(injur|hurt|bleeding|unconscious|burn|burned|fracture|collapse|fainted|ambulance|medical)\b/i,
      /(चोट|जखम|जख्मी|बेशुद्ध|रक्त|ॲम्ब्युलन्स|एम्बुलेंस|दुखापत)/i,
    ],
    defaultHazard: 'Personnel injury / medical emergency',
  },
  {
    type: 'mechanical',
    agency: 'Maintenance & Rescue Team',
    patterns: [
      /\b(jam|jammed|crush|crushed|trapped|entangled|hydraulic|burst|explosion|pressure)\b/i,
      /(फंसा|अडकला|दब|दबला|हायड्रॉलिक|प्रेशर)/i,
    ],
    defaultHazard: 'Mechanical failure / entanglement risk',
  },
  {
    type: 'spill',
    agency: 'EHS & Facility Containment',
    patterns: [
      /\b(spill|spilled|overflow|oil slick|slippery|drum)\b/i,
      /(तेल|सांडले|बिखरा|ओवरफ्लो)/i,
    ],
    defaultHazard: 'Liquid / oil containment spill',
  },
];

const CRITICAL_PATTERNS = [
  /\b(help|emergency|critical|trapped|explosion|spreading|heavy smoke|unconscious|urgent|evacuate|mayday)\b/i,
  /(वात्सवा|वाचवा|बचाओ|ताबडतोब|तुरंत|खूप धूर|भयंकर|फैल|पसरत|अडकला|फंसा)/i,
];

const HIGH_PATTERNS = [
  /\b(fire|flames?|gas leak|chemical|sparking|burn|injured|smoke)\b/i,
  /(आग|गैस|गॅस|रिसाव|गळती|धुआं|धूर|चोट|जखम)/i,
];

const LOW_PATTERNS = [
  /\b(minor|small|contained|resolved|clearing|under control|false alarm)\b/i,
  /(छोटा|कमी|नियंत्रण|काबू|कंट्रोल)/i,
];

const ACTION_RULES: { label: string; patterns: RegExp[] }[] = [
  {
    label: 'Pressed emergency stop (E-stop)',
    patterns: [/\b(e-?stop|emergency stop|shut down|shutdown|stopped machine)\b/i, /(इमरजेंसी स्टॉप|बंद किया|थांबवली)/i],
  },
  {
    label: 'Evacuating nearby personnel',
    patterns: [/\b(evacuat|clearing out|moving away|cleared area|खाली कर)\b/i, /(बाहर निकाल|खाली|बाहेर)/i],
  },
  {
    label: 'Shut off supply / fuel valve',
    patterns: [/\b(valve|shut off|closed supply|cutoff|isolated supply)\b/i, /(वाल्व|बंद|सप्लाई)/i],
  },
  {
    label: 'Applied fire extinguisher / suppression',
    patterns: [/\b(extinguisher|co2|foam|sprinkler|doused|water)\b/i, /(अग्निशमन|फायर एक्सटिंग्विशर|पाणी|पानी)/i],
  },
  {
    label: 'Isolated electrical power',
    patterns: [/\b(power off|breaker off|isolated power|electrical isolated|cut power)\b/i, /(पावर बंद|वीज बंद|बिजली बंद)/i],
  },
];

const ASSISTANCE_RULES: { label: string; patterns: RegExp[] }[] = [
  {
    label: 'Fire suppression team',
    patterns: [/\b(fire team|fire brigade|firefighters|extinguish)\b/i, /(आग|फायर|वात्सवा|वाचवा|बचाओ|मदत|मदद)/i],
  },
  {
    label: 'Hazmat & ventilation support',
    patterns: [/\b(hazmat|scba|respirator|ventilation|fumes)\b/i, /(हज़मत|हजमत|गैस|गॅस|केमिकल)/i],
  },
  {
    label: 'Medical / ambulance response',
    patterns: [/\b(ambulance|medic|first aid|paramedic|injured)\b/i, /(एम्बुलेंस|ॲम्ब्युलन्स|चोट|जखम|डॉक्टर)/i],
  },
  {
    label: 'Electrical lockout / isolation',
    patterns: [/\b(power isolation|electrician|lockout|loto|cut power|isolation still needed)\b/i, /(वीज|बिजली|इलेक्ट्रिकल)/i],
  },
];

function normalizeDigits(text: string): string {
  const devanagariDigits = '०१२३४५६७८९';
  return text.replace(/[०-९]/g, (d) => String(devanagariDigits.indexOf(d)));
}

function detectLanguageHint(text: string, selectedLang: SpeechLanguageCode): string {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  if (!hasDevanagari) {
    return selectedLang.startsWith('en') ? 'English' : `${selectedLang} (Latin/Mixed)`;
  }
  if (/(वात्सवा|वाचवा|लगली|लागली|जवळ|धूर|मदत|ताबडतोब|गळती|आहे)/.test(text)) {
    return 'Marathi (मराठी)';
  }
  if (/(बचाओ|लगी|धुआं|रिसाव|मदद|जोन|है)/.test(text)) {
    return 'Hindi (हिन्दी)';
  }
  return selectedLang === 'mr-IN' ? 'Marathi (मराठी)' : 'Hindi (हिन्दी)';
}

const ZONE_MATCHERS: { zoneId: string; patterns: RegExp[] }[] = [
  { zoneId: 'zone-a', patterns: [/\bzone[\s-]*a\b/i, /\breceiving\b/i, /\bforklift\b/i, /जोन\s*ए/i] },
  { zoneId: 'zone-b', patterns: [/\bzone[\s-]*b\b/i, /\bfabrication\b/i, /\bpress\b/i, /जोन\s*बी/i] },
  { zoneId: 'zone-c', patterns: [/\bzone[\s-]*c\b/i, /\bchemical\b/i, /\bsolvent\b/i, /जोन\s*सी/i, /झोन\s*सी/i] },
  { zoneId: 'zone-d', patterns: [/\bzone[\s-]*d\b/i, /\bassembly\b/i, /\bpackaging\b/i, /जोन\s*डी/i, /पॅकेजिंग/i] },
  { zoneId: 'zone-e', patterns: [/\bzone[\s-]*e\b/i, /\bboiler\b/i, /\bsubstation\b/i, /\bpower\b/i, /जोन\s*ई/i] },
  { zoneId: 'zone-f', patterns: [/\bzone[\s-]*f\b/i, /\bcontrol\b/i, /\bdock\b/i, /जोन\s*एफ/i] },
];

function extractMentionedZoneIds(normalizedText: string): string[] {
  const matched: string[] = [];
  for (const zm of ZONE_MATCHERS) {
    if (zm.patterns.some((p) => p.test(normalizedText))) {
      matched.push(zm.zoneId);
    }
  }
  return matched;
}

function matchEquipmentAndZone(normalizedText: string): {
  machineId?: string;
  zoneId: string;
  locationLabel: string;
} {
  const lower = normalizedText.toLowerCase();

  for (const eq of FACTORY_EQUIPMENT) {
    for (const alias of eq.aliases) {
      if (lower.includes(alias.toLowerCase())) {
        const zone = FACTORY_ZONES.find((z) => z.id === eq.zoneId);
        return {
          machineId: eq.id,
          zoneId: eq.zoneId,
          locationLabel: `${eq.name} (${zone?.code ?? eq.zoneId})`,
        };
      }
    }
  }

  // Generic "machine <num>" fallback
  const machineNumMatch = lower.match(/(?:machine|m-|मशीन|मशिन)\s*(\d+)/i);
  if (machineNumMatch) {
    const num = machineNumMatch[1];
    if (num === '12') {
      const m12 = FACTORY_EQUIPMENT.find((e) => e.id === 'eq-m-12')!;
      return {
        machineId: m12.id,
        zoneId: m12.zoneId,
        locationLabel: `${m12.name} (ZONE B)`,
      };
    }
    return {
      zoneId: 'zone-b',
      locationLabel: `Machine ${num} — Fabrication Bay (ZONE B)`,
    };
  }

  // Zone matching
  for (const zm of ZONE_MATCHERS) {
    if (zm.patterns.some((p) => p.test(normalizedText))) {
      const zone = FACTORY_ZONES.find((z) => z.id === zm.zoneId)!;
      return {
        zoneId: zone.id,
        locationLabel: `${zone.code} — ${zone.name}`,
      };
    }
  }

  // Default fallback when frantic operator didn't specify zone (e.g., "वात्सवा आग लगली")
  const defaultZone = FACTORY_ZONES.find((z) => z.id === 'zone-b')!;
  return {
    zoneId: defaultZone.id,
    locationLabel: `${defaultZone.code} — Unspecified Floor Location (verify with caller)`,
  };
}

export function parseVoiceOrTextReport(
  rawText: string,
  selectedLang: SpeechLanguageCode = 'en-IN',
  fallbackZoneId?: string
): ExtractedIncidentFields {
  const normalized = normalizeDigits(rawText.trim());
  const matchedLanguageHint = detectLanguageHint(normalized, selectedLang);

  // 1. Incident Type & Agency
  let incidentType: IncidentType = 'other';
  let agency = 'EHS & Floor Supervisor';
  const reportedHazards: string[] = [];

  for (const rule of TYPE_RULES) {
    if (rule.patterns.some((p) => p.test(normalized))) {
      if (incidentType === 'other') {
        incidentType = rule.type;
        agency = rule.agency;
      }
      reportedHazards.push(rule.defaultHazard);
    }
  }

  if (/smoke|धुआं|धुआँ|धूर/i.test(normalized) && !reportedHazards.some((h) => h.toLowerCase().includes('smoke'))) {
    reportedHazards.push('Heavy smoke / reduced visibility reported');
  }
  if (/oil|hydraulic|तेल/i.test(normalized)) {
    reportedHazards.push('Pressurized hydraulic / oil ignition risk');
  }
  if (reportedHazards.length === 0) {
    reportedHazards.push('Unspecified operational hazard reported');
  }

  // 2. Severity
  let severity: SeverityLevel = 'medium';
  if (CRITICAL_PATTERNS.some((p) => p.test(normalized))) {
    severity = 'critical';
  } else if (HIGH_PATTERNS.some((p) => p.test(normalized))) {
    severity = 'high';
  } else if (LOW_PATTERNS.some((p) => p.test(normalized))) {
    severity = 'low';
  }

  // 3. Location / Equipment / Zone
  const loc = matchEquipmentAndZone(normalized);
  let zoneId = loc.zoneId;
  let locationLabel = loc.locationLabel;
  if (!loc.machineId && locationLabel.includes('Unspecified') && fallbackZoneId) {
    const z = FACTORY_ZONES.find((fz) => fz.id === fallbackZoneId);
    if (z) {
      zoneId = z.id;
      locationLabel = `${z.code} — ${z.name} (defaulted from active view)`;
    }
  }

  // 4. Affected zones (primary + any explicitly mentioned zones + adjacent potentially affected)
  const zoneObj = FACTORY_ZONES.find((z) => z.id === zoneId) ?? FACTORY_ZONES[1];
  const affectedZoneIds = [zoneObj.id];
  for (const mentionedZoneId of extractMentionedZoneIds(normalized)) {
    if (!affectedZoneIds.includes(mentionedZoneId)) {
      affectedZoneIds.push(mentionedZoneId);
    }
  }
  if (
    (incidentType === 'fire' || incidentType === 'chemical') &&
    (severity === 'critical' || severity === 'high' || /spreading|towards|फैल|पसरत/i.test(normalized))
  ) {
    for (const adj of zoneObj.adjacentZoneIds.slice(0, 2)) {
      if (!affectedZoneIds.includes(adj)) {
        affectedZoneIds.push(adj);
      }
    }
  }

  // 5. Actions taken
  const actionTaken = ACTION_RULES.filter((r) => r.patterns.some((p) => p.test(normalized))).map((r) => r.label);
  if (actionTaken.length === 0) {
    actionTaken.push('No protective action confirmed in initial utterance');
  }

  // 6. Assistance required
  const assistanceRequired = ASSISTANCE_RULES.filter((r) => r.patterns.some((p) => p.test(normalized))).map(
    (r) => r.label
  );
  if (assistanceRequired.length === 0) {
    assistanceRequired.push(
      incidentType === 'fire'
        ? 'Fire suppression team & safety sweep'
        : 'On-scene supervisor assessment'
    );
  }

  // 7. Unresolved concerns heuristic
  const concerns: string[] = [];
  if (locationLabel.includes('Unspecified')) {
    concerns.push('Exact machine / bay location not stated in initial report — confirm with reporter.');
  }
  if (
    (incidentType === 'fire' || incidentType === 'electrical') &&
    !actionTaken.some((a) => a.toLowerCase().includes('power')) &&
    !/isolated|power off/i.test(normalized)
  ) {
    concerns.push('Electrical power isolation status unconfirmed.');
  }
  if (/still needed|pending|spreading|trapped|अडकला|फंसा|फैल/i.test(normalized)) {
    concerns.push('Reporter indicated escalating or unresolved field condition.');
  }

  const typeLabelMap: Record<IncidentType, string> = {
    fire: 'Fire / Thermal Alert',
    chemical: 'Chemical / Gas Release',
    electrical: 'Electrical Hazard',
    mechanical: 'Mechanical Emergency',
    medical: 'Medical / Injury Alert',
    spill: 'Hazardous Spill',
    other: 'Operational Safety Alert',
  };

  const summary = `${typeLabelMap[incidentType]} at ${locationLabel} (${severity.toUpperCase()})`;

  return {
    incidentType,
    severity,
    locationLabel,
    machineId: loc.machineId,
    zoneId,
    agency,
    reportedHazards,
    affectedZoneIds,
    actionTaken,
    assistanceRequired,
    concerns,
    summary,
    parserNotes: `Deterministic local rule-based extraction (${matchedLanguageHint}). Not external AI — verify details on scene.`,
    matchedLanguageHint,
  };
}

export function parseConfirmationUtterance(text: string): VocalConfirmIntent {
  const lower = text.trim().toLowerCase();
  if (!lower) return 'unknown';

  if (
    /\b(yes|yeah|yep|submit|confirm|send|go ahead|ok|okay|affirmative|do it)\b/i.test(lower) ||
    /(हाँ|हां|जी|भेजो|सबमिट|हो|पाठवा|नक्की)/i.test(lower)
  ) {
    return 'confirm';
  }

  if (
    /\b(no|nope|cancel|abort|stop|discard|don't|dont)\b/i.test(lower) ||
    /(नहीं|नको|रुको|रद्द|नाही|थांबा)/i.test(lower)
  ) {
    return 'cancel';
  }

  if (/\b(edit|change|correct|modify|fix|wait)\b/i.test(lower) || /(बदलो|सुधारो|बदला|दुरुस्त)/i.test(lower)) {
    return 'edit';
  }

  return 'unknown';
}

export function findMatchingActiveIncident(
  extracted: ExtractedIncidentFields,
  rawText: string,
  incidents: Incident[]
): { incident: Incident; reason: string; autoMerge: boolean } | null {
  const active = incidents.filter((inc) => inc.status !== 'closed');
  if (active.length === 0) return null;

  const lower = rawText.toLowerCase();

  // Explicit incident code mention (e.g. INC-2041)
  for (const inc of active) {
    if (lower.includes(inc.code.toLowerCase())) {
      return { incident: inc, reason: `Explicit reference to ${inc.code}`, autoMerge: true };
    }
  }

  // Exact machine match on active incident
  if (extracted.machineId) {
    const machineMatch = active.find((inc) => inc.machineId === extracted.machineId);
    if (machineMatch) {
      return {
        incident: machineMatch,
        reason: `Matches active incident ${machineMatch.code} on same equipment (${machineMatch.locationLabel})`,
        autoMerge: true,
      };
    }
  }

  // Same zone + same incident type OR explicit "update" language in same zone
  const isExplicitUpdate = /\b(update|status|now|clearing|contained|still|isolated|follow[- ]?up)\b/i.test(lower);
  const zoneAndTypeMatch = active.find(
    (inc) =>
      inc.primaryZoneId === extracted.zoneId &&
      (inc.type === extracted.incidentType || isExplicitUpdate)
  );
  if (zoneAndTypeMatch) {
    const differentExplicitMachine = Boolean(
      extracted.machineId &&
      zoneAndTypeMatch.machineId &&
      extracted.machineId !== zoneAndTypeMatch.machineId
    );
    return {
      incident: zoneAndTypeMatch,
      reason: differentExplicitMachine
        ? `Related ${zoneAndTypeMatch.type} incident ${zoneAndTypeMatch.code} is active in ${zoneAndTypeMatch.primaryZoneId.toUpperCase()} (${zoneAndTypeMatch.locationLabel}) — confirm whether this is separate or the same incident.`
        : `Same zone (${zoneAndTypeMatch.primaryZoneId.toUpperCase()}) and matching/follow-up condition for ${zoneAndTypeMatch.code}`,
      autoMerge: !differentExplicitMachine,
    };
  }

  return null;
}
