import React, { useState } from "react";
import type { InfographicSpec } from "../../types";

const colorVar: Record<string, string> = {
  emerald: "#32E6AE",
  mint: "#74F2CE",
  teal: "#18B88A",
  gold: "#D9B66F",
  light: "#F3FFF9",
};

const PhysicsSimView: React.FC<{ spec: InfographicSpec }> = ({ spec }) => {
  const controls = spec.controls as {
    firstLabel: string;
    firstUnit: string;
    firstMin: number;
    firstMax: number;
    firstDefault: number;
    secondLabel: string;
    secondUnit: string;
    secondMin: number;
    secondMax: number;
    secondDefault: number;
  };
  const [v1, setV1] = useState(controls.firstDefault);
  const [v2, setV2] = useState(controls.secondDefault);
  const simKind = String(spec.simulationKind || "ohm_circuit");

  const resultLabel =
    simKind === "ohm_circuit"
      ? `Үлгі ток күші I = ${(v1 / Math.max(0.1, v2)).toFixed(2).replace(".", ",")} А`
      : simKind === "density_float"
      ? `Үлгі тығыздық ρ = ${Math.round((v1 / Math.max(0.0005, v2 * 0.001)))} кг/м³ (${v1 / (v2 * 0.001) > 1000 ? "суға батады" : "су бетінде қалқиды"})`
      : `Үлгі қашықтық s = ${(v1 * v2).toFixed(1)} м`;

  const currentFlowPct = Math.min(100, Math.max(8, (v1 / Math.max(0.1, v2)) * 22));

  return (
    <div className="info-card">
      <div className="info-head">
        <h4>{spec.title}</h4>
        <span className="info-badge">Интерактивті модель</span>
      </div>
      {Boolean(spec.caption) && <p className="info-caption">{String(spec.caption)}</p>}

      {simKind === "ohm_circuit" && (
        <svg viewBox="0 0 360 120" className="info-svg" role="img" aria-label="Электр тізбегі моделі">
          <rect x="30" y="20" width="300" height="80" rx="14" fill="none" stroke="#18B88A" strokeWidth="3" strokeDasharray={currentFlowPct > 45 ? "12 6" : "6 10"} />
          <rect x="135" y="8" width="90" height="24" rx="6" fill="#103D35" stroke="#D9B66F" strokeWidth="2" />
          <text x="180" y="24" textAnchor="middle" fill="#F3FFF9" fontSize="12" fontWeight="700">R = {v2} Ом</text>
          <rect x="135" y="88" width="90" height="24" rx="6" fill="#103D35" stroke="#32E6AE" strokeWidth="2" />
          <text x="180" y="104" textAnchor="middle" fill="#F3FFF9" fontSize="12" fontWeight="700">U = {v1} В</text>
          <circle cx="48" cy="60" r="14" fill="#082B25" stroke="#32E6AE" strokeWidth="2" />
          <text x="48" y="64" textAnchor="middle" fill="#32E6AE" fontSize="12" fontWeight="800">A</text>
          <circle cx="312" cy="60" r="14" fill="#082B25" stroke="#D9B66F" strokeWidth="2" opacity={Math.min(1, 0.35 + currentFlowPct / 100)} />
          <text x="312" y="64" textAnchor="middle" fill="#D9B66F" fontSize="11" fontWeight="800">Шам</text>
        </svg>
      )}

      <div className="sim-controls">
        <label>
          <span>{controls.firstLabel}: <strong>{v1} {controls.firstUnit}</strong></span>
          <input
            type="range"
            min={controls.firstMin}
            max={controls.firstMax}
            step={1}
            value={v1}
            onChange={(e) => setV1(Number(e.target.value))}
          />
        </label>
        <label>
          <span>{controls.secondLabel}: <strong>{v2} {controls.secondUnit}</strong></span>
          <input
            type="range"
            min={controls.secondMin}
            max={controls.secondMax}
            step={1}
            value={v2}
            onChange={(e) => setV2(Number(e.target.value))}
          />
        </label>
      </div>
      <div className="sim-output">{resultLabel}</div>
      {Boolean(spec.exampleOnlyNote) && <p className="info-note">{String(spec.exampleOnlyNote)}</p>}
    </div>
  );
};

const FractionView: React.FC<{ spec: InfographicSpec }> = ({ spec }) => {
  const num = Math.max(0, Math.min(24, Number(spec.numerator ?? 1)));
  const den = Math.max(1, Math.min(24, Number(spec.denominator ?? 4)));
  const [picked, setPicked] = useState(num);
  return (
    <div className="info-card">
      <h4>{spec.title}</h4>
      <div className="fraction-grid" style={{ gridTemplateColumns: `repeat(${Math.min(den, 8)}, 1fr)` }}>
        {Array.from({ length: den }).map((_, i) => (
          <button
            key={i}
            type="button"
            className={`fraction-cell ${i < picked ? "filled" : ""}`}
            onClick={() => setPicked(i + 1)}
            aria-label={`${i + 1}-бөлік`}
          />
        ))}
      </div>
      <p className="info-caption">
        Боялған үлес: <strong>{picked}/{den}</strong> {spec.caption ? `— ${String(spec.caption)}` : ""}
      </p>
    </div>
  );
};

export const InfographicRenderer: React.FC<{ spec: InfographicSpec }> = ({ spec }) => {
  switch (spec.type) {
    case "FormulaCard": {
      const vars = (spec.variables as Array<{ symbol: string; meaning: string; unit?: string }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <div className="formula-box">{String(spec.formula)}</div>
          <div className="formula-vars">
            {vars.map((v, i) => (
              <div key={i} className="formula-var-row">
                <span className="formula-sym">{v.symbol}</span>
                <span>{v.meaning}</span>
                {v.unit && <span className="formula-unit">{v.unit}</span>}
              </div>
            ))}
          </div>
          {Boolean(spec.note) && <p className="info-note">{String(spec.note)}</p>}
        </div>
      );
    }

    case "StepByStepGuide": {
      const steps = (spec.steps as Array<{ number: number; label: string; detail: string; status?: string }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <ol className="info-steps">
            {steps.map((s) => (
              <li key={s.number} className={s.status === "student_turn" ? "step-turn" : ""}>
                <span className="step-num">{s.number}</span>
                <div>
                  <strong>{s.label}</strong>
                  <p>{s.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      );
    }

    case "PhysicsSimulation":
      return <PhysicsSimView spec={spec} />;

    case "InteractiveDiagram": {
      const subtype = String(spec.subtype || "electric_field");
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <svg viewBox="0 0 340 130" className="info-svg" role="img" aria-label={spec.title}>
            {subtype === "electric_field" && (
              <>
                <circle cx="80" cy="65" r="22" fill="#103D35" stroke="#32E6AE" strokeWidth="2.5" />
                <text x="80" y="72" textAnchor="middle" fill="#32E6AE" fontSize="22" fontWeight="800">+</text>
                <circle cx="260" cy="65" r="22" fill="#103D35" stroke="#D9B66F" strokeWidth="2.5" />
                <text x="260" y="72" textAnchor="middle" fill="#D9B66F" fontSize="22" fontWeight="800">−</text>
                <path d="M106 65 H232 M102 48 Q170 20 238 48 M102 82 Q170 110 238 82" fill="none" stroke="#32E6AE" strokeWidth="2" markerEnd="url(#arrEm)" />
                <defs>
                  <marker id="arrEm" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                    <path d="M0 0 L8 4 L0 8 z" fill="#32E6AE" />
                  </marker>
                </defs>
              </>
            )}
            {subtype === "momentum" && (
              <>
                <rect x="48" y="45" width="76" height="44" rx="10" fill="#103D35" stroke="#32E6AE" strokeWidth="2.2" />
                <text x="86" y="72" textAnchor="middle" fill="#F3FFF9" fontSize="15" fontWeight="700">m</text>
                <line x1="130" y1="67" x2="265" y2="67" stroke="#D9B66F" strokeWidth="3.5" />
                <polygon points="265,58 286,67 265,76" fill="#D9B66F" />
                <text x="200" y="54" textAnchor="middle" fill="#D9B66F" fontSize="14" fontWeight="700">v →   p = m · v</text>
              </>
            )}
            {subtype === "archimedes" && (
              <>
                <rect x="60" y="45" width="220" height="72" rx="10" fill="rgba(24,184,138,0.18)" stroke="#18B88A" strokeWidth="1.5" />
                <rect x="138" y="56" width="64" height="40" rx="8" fill="#103D35" stroke="#D9B66F" strokeWidth="2" />
                <line x1="170" y1="54" x2="170" y2="18" stroke="#32E6AE" strokeWidth="3" />
                <polygon points="163,24 170,10 177,24" fill="#32E6AE" />
                <text x="190" y="28" fill="#32E6AE" fontSize="12" fontWeight="700">Fₐ (жоғары)</text>
                <line x1="170" y1="98" x2="170" y2="122" stroke="#D9B66F" strokeWidth="2.5" />
                <text x="190" y="114" fill="#D9B66F" fontSize="12" fontWeight="700">mg (төмен)</text>
              </>
            )}
            {subtype === "pressure" && (
              <>
                <rect x="70" y="76" width="200" height="32" rx="8" fill="#103D35" stroke="#18B88A" strokeWidth="2" />
                <line x1="170" y1="14" x2="170" y2="68" stroke="#D9B66F" strokeWidth="3.5" />
                <polygon points="162,62 170,75 178,62" fill="#D9B66F" />
                <text x="190" y="42" fill="#D9B66F" fontSize="13" fontWeight="700">F (күш)</text>
                <text x="170" y="97" textAnchor="middle" fill="#F3FFF9" fontSize="13" fontWeight="700">S (аудан)   p = F / S</text>
              </>
            )}
            {subtype === "refraction" && (
              <>
                <rect x="20" y="65" width="300" height="55" fill="rgba(24,184,138,0.16)" />
                <line x1="20" y1="65" x2="320" y2="65" stroke="#32E6AE" strokeWidth="2" />
                <line x1="170" y1="10" x2="170" y2="120" stroke="#A6C6BC" strokeWidth="1" strokeDasharray="4 4" />
                <line x1="80" y1="15" x2="170" y2="65" stroke="#D9B66F" strokeWidth="3" />
                <line x1="170" y1="65" x2="225" y2="115" stroke="#32E6AE" strokeWidth="3" />
                <text x="45" y="34" fill="#A6C6BC" fontSize="12">Ауа</text>
                <text x="45" y="96" fill="#32E6AE" fontSize="12">Су / шыны</text>
              </>
            )}
            {!["electric_field", "momentum", "archimedes", "pressure", "refraction"].includes(subtype) && (
              <>
                <circle cx="170" cy="65" r="40" fill="none" stroke="#32E6AE" strokeWidth="2.5" strokeDasharray="8 5" />
                <text x="170" y="70" textAnchor="middle" fill="#F3FFF9" fontSize="13" fontWeight="700">{spec.title.slice(0, 20)}</text>
              </>
            )}
          </svg>
          {Boolean(spec.caption) && <p className="info-caption">{String(spec.caption)}</p>}
        </div>
      );
    }

    case "MathGraph": {
      const kind = String(spec.graphKind || "balance_equation");
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          {kind === "balance_equation" ? (
            <svg viewBox="0 0 340 120" className="info-svg" role="img" aria-label="Теңдеу таразысы">
              <polygon points="170,74 150,110 190,110" fill="#103D35" stroke="#D9B66F" strokeWidth="2" />
              <line x1="55" y1="68" x2="285" y2="68" stroke="#32E6AE" strokeWidth="4" strokeLinecap="round" />
              <rect x="44" y="32" width="102" height="32" rx="8" fill="#103D35" stroke="#32E6AE" strokeWidth="2" />
              <text x="95" y="52" textAnchor="middle" fill="#F3FFF9" fontSize="12" fontWeight="700">{String(spec.leftLabel || "x мүшелері")}</text>
              <rect x="194" y="32" width="102" height="32" rx="8" fill="#103D35" stroke="#D9B66F" strokeWidth="2" />
              <text x="245" y="52" textAnchor="middle" fill="#F3FFF9" fontSize="12" fontWeight="700">{String(spec.rightLabel || "Сандар")}</text>
            </svg>
          ) : (
            <svg viewBox="0 0 320 140" className="info-svg" role="img" aria-label="Координаталық жазықтық">
              <line x1="20" y1="70" x2="300" y2="70" stroke="#A6C6BC" strokeWidth="1.5" />
              <line x1="160" y1="12" x2="160" y2="128" stroke="#A6C6BC" strokeWidth="1.5" />
              {kind === "quadratic" ? (
                <path d="M80 20 Q160 135 240 20" fill="none" stroke="#32E6AE" strokeWidth="3" />
              ) : (
                <line x1="65" y1="115" x2="255" y2="25" stroke="#32E6AE" strokeWidth="3" />
              )}
              <text x="292" y="64" fill="#A6C6BC" fontSize="12">x</text>
              <text x="166" y="22" fill="#A6C6BC" fontSize="12">y</text>
            </svg>
          )}
          {Boolean(spec.caption) && <p className="info-caption">{String(spec.caption)}</p>}
        </div>
      );
    }

    case "GeometryDiagram": {
      const shape = String(spec.shape || "rectangle");
      const labels = (spec.labels as Array<{ position: string; text: string }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <svg viewBox="0 0 320 130" className="info-svg" role="img" aria-label={spec.title}>
            {shape === "rectangle" && (
              <>
                <rect x="70" y="30" width="180" height="72" rx="4" fill="rgba(50,230,174,0.12)" stroke="#32E6AE" strokeWidth="2.5" />
                <text x="160" y="22" textAnchor="middle" fill="#D9B66F" fontSize="12" fontWeight="700">
                  {labels.find((l) => l.position === "top")?.text || "a"}
                </text>
                <text x="262" y="70" fill="#F3FFF9" fontSize="12" fontWeight="700">
                  {labels.find((l) => l.position === "right")?.text || "b"}
                </text>
                <text x="160" y="72" textAnchor="middle" fill="#32E6AE" fontSize="14" fontWeight="700">
                  {labels.find((l) => l.position === "center")?.text || "S = a × b"}
                </text>
              </>
            )}
            {shape !== "rectangle" && (
              <>
                <polygon points="80,104 240,104 160,24" fill="rgba(50,230,174,0.12)" stroke="#32E6AE" strokeWidth="2.5" />
                <text x="160" y="84" textAnchor="middle" fill="#F3FFF9" fontSize="13" fontWeight="700">
                  {labels[0]?.text || ""}
                </text>
              </>
            )}
          </svg>
          {Boolean(spec.highlightHint) && <p className="info-caption">{String(spec.highlightHint)}</p>}
        </div>
      );
    }

    case "FractionVisualizer":
      return <FractionView spec={spec} />;

    case "PercentageVisualizer": {
      const mode = String(spec.mode || "composition_bars");
      if (mode === "composition_bars") {
        const items = (spec.items as Array<{ label: string; percent: number; displayValue?: string; note?: string; color?: string }>) || [];
        return (
          <div className="info-card">
            <h4>{spec.title}</h4>
            <div className="pct-bars">
              {items.map((it, idx) => {
                const width = it.percent > 0 ? Math.max(2.5, it.percent) : 0;
                return (
                  <div key={idx} className="pct-bar-row">
                    <div className="pct-bar-meta">
                      <span className="pct-bar-label">{it.label}</span>
                      <strong className="pct-bar-val">{it.displayValue || `${it.percent}%`}</strong>
                    </div>
                    <div className="pct-bar-track">
                      <div
                        className="pct-bar-fill"
                        style={{
                          width: `${Math.min(100, width)}%`,
                          background: colorVar[it.color || "emerald"] || "#32E6AE",
                        }}
                      />
                    </div>
                    {it.note && <span className="pct-bar-note">{it.note}</span>}
                  </div>
                );
              })}
            </div>
            {Boolean(spec.source) && <p className="info-source">{String(spec.source)}</p>}
          </div>
        );
      }

      const pct = Math.min(100, Math.max(0, Math.round(Number(spec.percent ?? 20))));
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <div className="pct-grid-100" aria-label={`100 тордың ${pct}-і боялған`}>
            {Array.from({ length: 100 }).map((_, i) => (
              <span key={i} className={`pct-dot ${i < pct ? "on" : ""}`} />
            ))}
          </div>
          {Boolean(spec.caption) && <p className="info-caption">{String(spec.caption)}</p>}
        </div>
      );
    }

    case "Timeline": {
      const events = (spec.events as Array<{ year: string; label: string; detail?: string }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <div className="info-timeline">
            {events.map((ev, i) => (
              <div key={i} className="timeline-item">
                <span className="timeline-year">{ev.year}</span>
                <div>
                  <strong>{ev.label}</strong>
                  {ev.detail && <p>{ev.detail}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "MindMap": {
      const branches = (spec.branches as Array<{ label: string; items: string[] }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <div className="mindmap-center">{String(spec.center)}</div>
          <div className="mindmap-grid">
            {branches.map((b, i) => (
              <div key={i} className="mindmap-branch">
                <strong>{b.label}</strong>
                <ul>
                  {b.items.map((x, j) => (
                    <li key={j}>{x}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "ComparisonTable": {
      const headers = (spec.headers as [string, string]) || ["A", "B"];
      const rows = (spec.rows as Array<{ feature: string; left: string; right: string }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <div className="info-table-scroll">
            <table className="info-table">
              <thead>
                <tr>
                  <th>Белгі</th>
                  <th>{headers[0]}</th>
                  <th>{headers[1]}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td><strong>{r.feature}</strong></td>
                    <td>{r.left}</td>
                    <td>{r.right}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    case "ProcessFlow": {
      const steps = (spec.steps as Array<{ label: string; detail?: string }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <ol className="info-steps">
            {steps.map((s, i) => (
              <li key={i}>
                <span className="step-num">{i + 1}</span>
                <div>
                  <strong>{s.label}</strong>
                  {s.detail && <p>{s.detail}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      );
    }

    case "BiologyDiagram": {
      const kind = String(spec.kind || "cell");
      const parts = (spec.parts as Array<{ name: string; role: string }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          {kind === "water_cycle" ? (
            <svg viewBox="0 0 360 190" className="info-svg" role="img" aria-label="Табиғаттағы су айналымы">
              <circle cx="58" cy="40" r="20" fill="#D9B66F" opacity="0.9" />
              <text x="58" y="72" textAnchor="middle" fill="#D9B66F" fontSize="11" fontWeight="700">Күн</text>
              <path d="M180 56 C168 38 196 28 214 38 C228 24 260 30 264 48 C278 52 276 70 258 70 H188 C172 70 168 62 180 56 Z" fill="rgba(243,255,249,0.28)" stroke="#F3FFF9" strokeWidth="1.5" />
              <text x="224" y="56" textAnchor="middle" fill="#F3FFF9" fontSize="11" fontWeight="700">Бұлт</text>
              <polygon points="240,145 292,78 342,145" fill="#103D35" stroke="#18B88A" strokeWidth="2" />
              <text x="292" y="136" textAnchor="middle" fill="#A6C6BC" fontSize="11" fontWeight="700">Тау</text>
              <rect x="20" y="145" width="320" height="32" rx="10" fill="rgba(50,230,174,0.24)" stroke="#32E6AE" strokeWidth="1.6" />
              <text x="108" y="165" textAnchor="middle" fill="#F3FFF9" fontSize="12" fontWeight="700">Теңіз / көл</text>
              <path d="M98 140 Q105 90 168 58" fill="none" stroke="#32E6AE" strokeWidth="2.4" markerEnd="url(#wcArrow)" />
              <text x="108" y="92" fill="#32E6AE" fontSize="10" fontWeight="700">Булану</text>
              <path d="M250 74 L268 106" fill="none" stroke="#74F2CE" strokeWidth="2.2" strokeDasharray="4 4" markerEnd="url(#wcArrow)" />
              <text x="235" y="102" fill="#74F2CE" fontSize="10" fontWeight="700">Жауын</text>
              <path d="M266 138 Q220 144 176 148" fill="none" stroke="#D9B66F" strokeWidth="2.4" markerEnd="url(#wcArrow)" />
              <text x="218" y="133" fill="#D9B66F" fontSize="10" fontWeight="700">Өзен</text>
              <defs>
                <marker id="wcArrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                  <path d="M0 0 L8 4 L0 8 z" fill="#32E6AE" />
                </marker>
              </defs>
            </svg>
          ) : (
            <div className="bio-parts">
              {parts.map((p, i) => (
                <div key={i} className="bio-part">
                  <strong>{p.name}</strong>
                  <span>{p.role}</span>
                </div>
              ))}
            </div>
          )}
          {Boolean(spec.caption) && <p className="info-caption">{String(spec.caption)}</p>}
        </div>
      );
    }

    case "ChemistryMolecule": {
      const atoms = (spec.atoms as Array<{ id: string; element: string; x: number; y: number; color: string }>) || [];
      const bonds = (spec.bonds as Array<{ from: string; to: string; order?: number }>) || [];
      const byId = new Map(atoms.map((a) => [a.id, a]));
      return (
        <div className="info-card">
          <h4>{spec.title} ({String(spec.formula)})</h4>
          <svg viewBox="0 0 100 100" className="info-svg molecule-svg" role="img" aria-label={spec.title}>
            {bonds.map((b, i) => {
              const a1 = byId.get(b.from);
              const a2 = byId.get(b.to);
              if (!a1 || !a2) return null;
              return <line key={i} x1={a1.x} y1={a1.y} x2={a2.x} y2={a2.y} stroke="#A6C6BC" strokeWidth="2.5" />;
            })}
            {atoms.map((a) => (
              <g key={a.id}>
                <circle cx={a.x} cy={a.y} r="10" fill="#103D35" stroke={colorVar[a.color] || "#32E6AE"} strokeWidth="2.5" />
                <text x={a.x} y={a.y + 3.8} textAnchor="middle" fill="#F3FFF9" fontSize="8" fontWeight="800">{a.element}</text>
              </g>
            ))}
          </svg>
          {Boolean(spec.caption) && <p className="info-caption">{String(spec.caption)}</p>}
        </div>
      );
    }

    case "GrammarTree": {
      const tokens = (spec.tokens as Array<{ text: string; role: string; tone: string }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <div className="grammar-row">
            {tokens.map((t, i) => (
              <div key={i} className={`grammar-chip tone-${t.tone}`}>
                <strong>{t.text}</strong>
                <span>{t.role}</span>
              </div>
            ))}
          </div>
          {Boolean(spec.exampleNote) && <p className="info-note">{String(spec.exampleNote)}</p>}
        </div>
      );
    }

    case "EssayStructure": {
      const sections = (spec.sections as Array<{ stage: string; goal: string; tip?: string }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <div className="essay-stages">
            {sections.map((s, i) => (
              <div key={i} className="essay-stage">
                <span className="essay-stage-num">{i + 1}</span>
                <div>
                  <strong>{s.stage}</strong>
                  <p>{s.goal}</p>
                  {s.tip && <span className="info-note">{s.tip}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "LearningMap": {
      const nodes = (spec.nodes as Array<{ topic: string; mastery: number; status: string }>) || [];
      return (
        <div className="info-card">
          <h4>{spec.title}</h4>
          <div className="pct-bars">
            {nodes.map((n, i) => (
              <div key={i} className="pct-bar-row">
                <div className="pct-bar-meta">
                  <span className="pct-bar-label">{n.topic}</span>
                  <strong>{n.mastery}%</strong>
                </div>
                <div className="pct-bar-track">
                  <div
                    className="pct-bar-fill"
                    style={{
                      width: `${Math.min(100, Math.max(4, n.mastery))}%`,
                      background: n.status === "mastered" ? "#32E6AE" : n.status === "needs_review" ? "#D9B66F" : "#18B88A",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    default:
      return null;
  }
};
