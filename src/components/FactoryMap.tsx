import React from 'react';
import { Info, MapPin } from 'lucide-react';
import { FACTORY_EQUIPMENT, FACTORY_ZONES } from '../data/factoryLayout';
import { Incident } from '../types/incident';

interface FactoryMapProps {
  incidents: Incident[];
  selectedIncidentId: string | null;
  selectedZoneFilter: string | null;
  onSelectZone: (zoneId: string | null) => void;
  onSelectIncident: (incidentId: string) => void;
}

export const FactoryMap: React.FC<FactoryMapProps> = ({
  incidents,
  selectedIncidentId,
  selectedZoneFilter,
  onSelectZone,
  onSelectIncident,
}) => {
  const activeIncidents = incidents.filter((inc) => inc.status !== 'closed');
  const selectedIncident = incidents.find((inc) => inc.id === selectedIncidentId) ?? null;

  const getZoneHighlight = (zoneId: string) => {
    const primaryMatches = activeIncidents.filter((inc) => inc.primaryZoneId === zoneId);
    const affectedMatches = activeIncidents.filter(
      (inc) => inc.primaryZoneId !== zoneId && inc.affectedZoneIds.includes(zoneId)
    );

    if (primaryMatches.length > 0) {
      const hasCritical = primaryMatches.some((i) => i.severity === 'critical');
      const allVerified = primaryMatches.every((i) => i.verification === 'responder_verified');
      return {
        kind: 'primary' as const,
        verified: allVerified,
        critical: hasCritical,
        incidents: primaryMatches,
      };
    }

    if (affectedMatches.length > 0) {
      const allVerified = affectedMatches.every((i) => i.verification === 'responder_verified');
      return {
        kind: 'affected' as const,
        verified: allVerified,
        critical: false,
        incidents: affectedMatches,
      };
    }

    return null;
  };

  return (
    <section className="panel" aria-label="Interactive Simulated Factory Map">
      <div className="panel-header">
        <div className="panel-title">
          <MapPin size={16} color="var(--sev-high)" />
          <span>Simulated Factory Floor Map (Zones &amp; Equipment)</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {selectedZoneFilter && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onSelectZone(null)}
            >
              Clear Zone Filter ({selectedZoneFilter.toUpperCase()})
            </button>
          )}
          <span className="badge badge-unverified" style={{ fontSize: 10 }}>
            Reported Areas Only — Not Confirmed Predictions
          </span>
        </div>
      </div>

      <div className="panel-body">
        <div className="map-container">
          <svg
            className="map-svg"
            viewBox="0 0 860 446"
            role="img"
            aria-label="Factory floorplan showing Zones A through F and industrial equipment"
          >
            <defs>
              <pattern
                id="hatch-unverified"
                width="10"
                height="10"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="10" stroke="rgba(245, 166, 35, 0.25)" strokeWidth="3" />
              </pattern>
              <pattern
                id="hatch-potential"
                width="12"
                height="12"
                patternTransform="rotate(-45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="12" stroke="rgba(247, 107, 21, 0.18)" strokeWidth="2" />
              </pattern>
            </defs>

            {/* Floor grid backdrop */}
            <rect x="0" y="0" width="860" height="446" rx="8" fill="#0d1016" />

            {/* Central Walkway Corridor */}
            <rect x="24" y="216" width="812" height="14" fill="#171b24" />
            <text
              x="430"
              y="226"
              textAnchor="middle"
              fill="#5d6677"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="2"
            >
              MAIN EAST–WEST EVACUATION CORRIDOR
            </text>

            {/* Factory Zones */}
            {FACTORY_ZONES.map((zone) => {
              const highlight = getZoneHighlight(zone.id);
              const isFiltered = selectedZoneFilter === zone.id;
              const isSelectedIncZone =
                selectedIncident?.primaryZoneId === zone.id ||
                selectedIncident?.affectedZoneIds.includes(zone.id);

              let fill = '#151922';
              let stroke = '#2b3242';
              let strokeDasharray: string | undefined = undefined;
              let strokeWidth = 1.5;

              if (highlight?.kind === 'primary') {
                fill = highlight.critical
                  ? 'rgba(229, 72, 77, 0.16)'
                  : 'rgba(247, 107, 21, 0.15)';
                stroke = highlight.critical ? '#e5484d' : '#f76b15';
                strokeDasharray = highlight.verified ? undefined : '6 4';
                strokeWidth = 2.5;
              } else if (highlight?.kind === 'affected') {
                fill = 'url(#hatch-potential)';
                stroke = '#f5a623';
                strokeDasharray = '5 4';
                strokeWidth = 2;
              }

              if (isFiltered || isSelectedIncZone) {
                strokeWidth = Math.max(strokeWidth, 2.5);
              }

              return (
                <g
                  key={zone.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    onSelectZone(isFiltered ? null : zone.id);
                    if (highlight && highlight.incidents.length > 0) {
                      onSelectIncident(highlight.incidents[0].id);
                    }
                  }}
                >
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.width}
                    height={zone.height}
                    rx="8"
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                  />

                  {/* Optional unverified hatch overlay for primary unverified report */}
                  {highlight?.kind === 'primary' && !highlight.verified && (
                    <rect
                      x={zone.x}
                      y={zone.y}
                      width={zone.width}
                      height={zone.height}
                      rx="8"
                      fill="url(#hatch-unverified)"
                      pointerEvents="none"
                    />
                  )}

                  {/* Zone Header */}
                  <text
                    x={zone.x + 12}
                    y={zone.y + 22}
                    fill="#f1f3f5"
                    fontSize="12"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {zone.code}
                  </text>
                  <text
                    x={zone.x + 70}
                    y={zone.y + 22}
                    fill="#a7b0be"
                    fontSize="11"
                    fontWeight="500"
                  >
                    {zone.shortName}
                  </text>

                  {/* Zone Status Pill */}
                  {highlight && (
                    <g transform={`translate(${zone.x + 12}, ${zone.y + 32})`}>
                      <rect
                        width={highlight.kind === 'primary' ? 164 : 178}
                        height="18"
                        rx="4"
                        fill={
                          highlight.kind === 'primary'
                            ? highlight.critical
                              ? 'rgba(229, 72, 77, 0.9)'
                              : 'rgba(247, 107, 21, 0.88)'
                            : 'rgba(245, 166, 35, 0.22)'
                        }
                        stroke={highlight.kind === 'affected' ? '#f5a623' : 'none'}
                      />
                      <text
                        x="7"
                        y="12.5"
                        fill={highlight.kind === 'primary' ? '#ffffff' : '#f9c568'}
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {highlight.kind === 'primary'
                          ? highlight.verified
                            ? 'REPORTED PRIMARY (VERIFIED)'
                            : 'REPORTED PRIMARY (UNVERIFIED)'
                          : 'POTENTIALLY AFFECTED (REPORTED)'}
                      </text>
                    </g>
                  )}

                  {/* Emergency Exits */}
                  {zone.exits.map((ex) => (
                    <g key={ex.label} transform={`translate(${ex.x}, ${ex.y})`}>
                      <rect
                        x="0"
                        y="0"
                        width="54"
                        height="14"
                        rx="3"
                        fill="rgba(48, 164, 108, 0.16)"
                        stroke="rgba(48, 164, 108, 0.55)"
                      />
                      <text
                        x="27"
                        y="10"
                        textAnchor="middle"
                        fill="#67d39b"
                        fontSize="8.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {ex.label}
                      </text>
                    </g>
                  ))}
                </g>
              );
            })}

            {/* Equipment Nodes */}
            {FACTORY_EQUIPMENT.map((eq) => {
              const incAtMachine = activeIncidents.find((i) => i.machineId === eq.id);
              const isSelectedMachine = selectedIncident?.machineId === eq.id;

              const nodeColor = incAtMachine
                ? incAtMachine.severity === 'critical'
                  ? '#e5484d'
                  : '#f76b15'
                : '#374051';

              return (
                <g
                  key={eq.id}
                  transform={`translate(${eq.x}, ${eq.y})`}
                  style={{ cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (incAtMachine) {
                      onSelectIncident(incAtMachine.id);
                    } else {
                      onSelectZone(eq.zoneId);
                    }
                  }}
                >
                  {incAtMachine && (
                    <circle
                      cx="0"
                      cy="0"
                      r="22"
                      fill="none"
                      stroke={nodeColor}
                      strokeWidth="2"
                      strokeDasharray={
                        incAtMachine.verification === 'responder_verified' ? undefined : '4 3'
                      }
                      opacity="0.85"
                    />
                  )}

                  <rect
                    x="-28"
                    y="-14"
                    width="56"
                    height="28"
                    rx="6"
                    fill={incAtMachine ? 'rgba(229, 72, 77, 0.22)' : '#1d222c'}
                    stroke={isSelectedMachine ? '#ffffff' : nodeColor}
                    strokeWidth={isSelectedMachine ? 2 : 1.5}
                  />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill={incAtMachine ? '#ffd2d3' : '#d6dce6'}
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {eq.code}
                  </text>
                  <text
                    x="0"
                    y="33"
                    textAnchor="middle"
                    fill="#95a0b2"
                    fontSize="9"
                  >
                    {eq.name.split('—')[0].trim()}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="map-disclaimer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Info size={15} />
            <span>
              <strong>Reported Spatial View:</strong> Highlighted zones reflect caller reports and
              adjacent-bay heuristics, <em>not</em> verified sensor telemetry or confirmed hazard
              spread predictions.
            </span>
          </div>
          <div className="map-legend">
            <span className="legend-item">
              <span
                className="legend-swatch"
                style={{
                  background: 'rgba(229, 72, 77, 0.35)',
                  border: '1px dashed #e5484d',
                }}
              />
              Reported Primary (Unverified)
            </span>
            <span className="legend-item">
              <span
                className="legend-swatch"
                style={{
                  background: 'rgba(247, 107, 21, 0.35)',
                  border: '1px solid #f76b15',
                }}
              />
              Responder Verified Zone
            </span>
            <span className="legend-item">
              <span
                className="legend-swatch"
                style={{
                  background: 'rgba(245, 166, 35, 0.18)',
                  border: '1px dashed #f5a623',
                }}
              />
              Potentially Affected (Reported)
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
