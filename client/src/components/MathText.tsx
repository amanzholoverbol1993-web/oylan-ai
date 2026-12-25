import React from "react";

/**
 * Pure-React textbook math & formatting renderer (NO dangerouslySetInnerHTML).
 * Renders Kazakh school textbook layout:
 * - Vertical "Берілгені / Табу керек" block with classic divider
 * - Centered display formulas [[formula: ...]] with stacked horizontal fractions (\frac{a}{b})
 * - Safe inline superscripts/subscripts, proper multiplication dot (·), bold (**...**)
 * - Preserved single line breaks and comfortable step cards
 */

const SUP_MAP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "-": "⁻",
  "+": "⁺",
  "=": "⁼",
  "(": "⁽",
  ")": "⁾",
  n: "ⁿ",
};

const SUB_MAP: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
  "-": "₋",
  "+": "₊",
};

function toPrettyMathTokens(raw: string): string {
  return raw
    .replace(/\\(?:text|mathrm|textbf|mathit|operatorname|unit|units)\{([^{}]*)\}/g, "$1")
    .replace(/\\(?:text|mathrm|textbf|mathit|operatorname|unit|units)\{([^{}]*)\}/g, "$1")
    .replace(/\{,\}/g, ",")
    .replace(/\{\.\}/g, ".")
    .replace(/\\[,;:!]|\\q?quad|\\ /g, " ")
    .replace(/\\cdot/g, " · ")
    .replace(/\\times/g, " × ")
    .replace(/\\div/g, " ÷ ")
    .replace(/\\approx/g, " ≈ ")
    .replace(/\\neq/g, " ≠ ")
    .replace(/\\leq/g, " ≤ ")
    .replace(/\\geq/g, " ≥ ")
    .replace(/\\pi/g, "π")
    .replace(/\\lambda/g, "λ")
    .replace(/\\rho/g, "ρ")
    .replace(/\\Delta/g, "Δ")
    .replace(/\\alpha/g, "α")
    .replace(/\\beta/g, "β")
    .replace(/\\Omega/g, "Ω")
    .replace(/\\left|\\right/g, "")
    .replace(/\s*\*\s*/g, " · ")
    .replace(/\^\{([^}]+)\}/g, (_m, exp: string) =>
      exp
        .split("")
        .map((c) => SUP_MAP[c] ?? c)
        .join("")
    )
    .replace(/\^(-?\d+)/g, (_m, exp: string) =>
      exp
        .split("")
        .map((c) => SUP_MAP[c] ?? c)
        .join("")
    )
    .replace(/_\{([^}]+)\}/g, (_m, sub: string) =>
      sub
        .split("")
        .map((c) => SUB_MAP[c] ?? c)
        .join("")
    )
    .replace(/_(\d+)/g, (_m, sub: string) =>
      sub
        .split("")
        .map((c) => SUB_MAP[c] ?? c)
        .join("")
    )
    .replace(/м\/с2\b/g, "м/с²")
    .replace(/см2\b/g, "см²")
    .replace(/м2\b/g, "м²")
    .replace(/см3\b/g, "см³")
    .replace(/м3\b/g, "м³")
    .replace(/Кл2\b/g, "Кл²")
    .replace(/\{\s*\}/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function readBraced(src: string, startIdx: number): { content: string; nextIdx: number } | null {
  if (src[startIdx] !== "{") return null;
  let depth = 0;
  for (let i = startIdx; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") {
      depth--;
      if (depth === 0) {
        return { content: src.slice(startIdx + 1, i), nextIdx: i + 1 };
      }
    }
  }
  return null;
}

function renderMathExpr(expr: string, keyPrefix = "m"): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let buf = "";

  const flush = () => {
    if (buf) {
      nodes.push(<React.Fragment key={`${keyPrefix}-t-${i}`}>{toPrettyMathTokens(buf)}</React.Fragment>);
      buf = "";
    }
  };

  while (i < expr.length) {
    if (expr.startsWith("\\frac", i)) {
      let cursor = i + 5;
      while (expr[cursor] === " ") cursor++;
      const num = readBraced(expr, cursor);
      if (num) {
        cursor = num.nextIdx;
        while (expr[cursor] === " ") cursor++;
        const den = readBraced(expr, cursor);
        if (den) {
          flush();
          nodes.push(
            <span key={`${keyPrefix}-f-${i}`} className="math-frac">
              <span className="math-num">{renderMathExpr(num.content, `${keyPrefix}-n-${i}`)}</span>
              <span className="math-den">{renderMathExpr(den.content, `${keyPrefix}-d-${i}`)}</span>
            </span>
          );
          i = den.nextIdx;
          continue;
        }
      }
    }

    if (expr.startsWith("\\sqrt", i)) {
      let cursor = i + 5;
      while (expr[cursor] === " ") cursor++;
      const inner = readBraced(expr, cursor);
      if (inner) {
        flush();
        nodes.push(
          <span key={`${keyPrefix}-s-${i}`} className="math-sqrt">
            <span className="math-sqrt-sign">√</span>
            <span className="math-sqrt-body">{renderMathExpr(inner.content, `${keyPrefix}-sb-${i}`)}</span>
          </span>
        );
        i = inner.nextIdx;
        continue;
      }
    }

    buf += expr[i];
    i++;
  }
  flush();
  return nodes;
}

/**
 * Fallback converter: if a standalone formula line looks like `F = (A) / (B)` or `I = U / R`
 * without `\frac`, render it as a stacked textbook fraction cleanly.
 */
function normalizeStandaloneFormula(line: string): string {
  const clean = line.trim().replace(/^`+|`+$/g, "");
  if (clean.includes("\\frac")) return clean;

  // Match simple `LHS = (num) / (den)` or `LHS = num / den` when short & clearly algebraic/numeric
  const eqMatch = clean.match(/^([^=]+?)\s*=\s*(.+)$/);
  if (!eqMatch) return clean;
  const lhs = eqMatch[1].trim();
  const rhs = eqMatch[2].trim();

  // Handle `k * (num) / den`
  const prefixFrac = rhs.match(/^([a-zA-Z0-9·×\s]+?)\s*[*·×]\s*\(([^()]+)\)\s*\/\s*([a-zA-Z0-9²³.,\s()^_-]+)$/);
  if (prefixFrac && !prefixFrac[3].includes("Кл") && !prefixFrac[3].includes("с")) {
    return `${lhs} = ${prefixFrac[1].trim()} · \\frac{${prefixFrac[2].trim()}}{${prefixFrac[3].trim()}}`;
  }

  // Handle `(num) / (den)` or `(num) / den`
  const parensFrac = rhs.match(/^\(([^()]+)\)\s*\/\s*\(([^()]+)\)$/);
  if (parensFrac) {
    return `${lhs} = \\frac{${parensFrac[1].trim()}}{${parensFrac[2].trim()}}`;
  }
  const parensNumFrac = rhs.match(/^\(([^()]+)\)\s*\/\s*([a-zA-Z0-9²³.,\s^_-]+)$/);
  if (parensNumFrac) {
    return `${lhs} = \\frac{${parensNumFrac[1].trim()}}{${parensNumFrac[2].trim()}}`;
  }

  // Handle simple `U / R`, `F / m`, `20 / 10` (avoid units like `м / с` or `Н · м² / Кл²`)
  const simpleFrac = rhs.match(/^([a-zA-Zа-яА-Я0-9₁₂₃₄.,·×\s|]+)\s*\/\s*([a-zA-Zа-яА-Я0-9₁₂₃₄²³.,()^_-]+)$/);
  if (simpleFrac) {
    const denRaw = simpleFrac[2].trim();
    if (!/^(с|сағ|кг|м|см|Кл²?|л|г|мин)$/i.test(denRaw)) {
      return `${lhs} = \\frac{${simpleFrac[1].trim()}}{${denRaw}}`;
    }
  }
  return clean;
}

function renderInlineRich(text: string, keyPrefix: string): React.ReactNode[] {
  // Split **bold**, `code/math`, and inline [[formula: ...]]
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[\[formula:[^\]]+\]\]|\\\(.*?\\\))/g);
  return tokens.map((seg, j) => {
    if (!seg) return null;
    if (seg.startsWith("**") && seg.endsWith("**")) {
      return <strong key={`${keyPrefix}-b-${j}`}>{renderInlineRich(seg.slice(2, -2), `${keyPrefix}-bi-${j}`)}</strong>;
    }
    if (seg.startsWith("[[formula:") && seg.endsWith("]]")) {
      const inner = seg.slice(10, -2).trim();
      return (
        <span key={`${keyPrefix}-if-${j}`} className="math-inline">
          {renderMathExpr(normalizeStandaloneFormula(inner), `${keyPrefix}-ifm-${j}`)}
        </span>
      );
    }
    if (seg.startsWith("\\(") && seg.endsWith("\\)")) {
      const inner = seg.slice(2, -2).trim();
      return (
        <span key={`${keyPrefix}-im-${j}`} className="math-inline">
          {renderMathExpr(inner, `${keyPrefix}-imm-${j}`)}
        </span>
      );
    }
    if (seg.startsWith("`") && seg.endsWith("`")) {
      const inner = seg.slice(1, -1).trim();
      return (
        <span key={`${keyPrefix}-c-${j}`} className="math-inline">
          {renderMathExpr(inner, `${keyPrefix}-cm-${j}`)}
        </span>
      );
    }
    // Beautify basic typography inside plain text without harming normal punctuation
    const pretty = seg
      .replace(/\\(?:text|mathrm|textbf|mathit|unit|units)\{([^{}]*)\}/g, "$1")
      .replace(/\{,\}/g, ",")
      .replace(/\\Delta/g, "Δ")
      .replace(/\\cdot/g, " · ")
      .replace(/м\/с2\b/g, "м/с²")
      .replace(/см2\b/g, "см²")
      .replace(/м2\b/g, "м²")
      .replace(/Кл2\b/g, "Кл²")
      .replace(/(\d|\)|q₁|q₂|m|k|U|I|R|a|F)\s*\*\s*(\d|\(|q₁|q₂|m|a|F|U|I|R|10)/g, "$1 · $2");
    return <React.Fragment key={`${keyPrefix}-p-${j}`}>{pretty}</React.Fragment>;
  });
}

function splitInlineGivenItems(text: string): string[] {
  // If AI squished `q₁ = 2 · 10⁻⁶ Кл q₂ = 4 · 10⁻⁶ Кл r = 0,5 м` onto one line, split neatly!
  const cleaned = text.trim();
  if (!cleaned) return [];
  const matches = cleaned.split(/\s+(?=[a-zA-ZρΔ₁₂₃₄αβλ]\w*[₁₂₃₄]?\s*=\s*[-+]?[\d(])/);
  if (matches.length >= 2) {
    return matches.map((s) => s.trim()).filter(Boolean);
  }
  return [cleaned];
}

interface GivenBlock {
  givenLines: string[];
  findLines: string[];
}

function parseGivenBlock(lines: string[]): GivenBlock | null {
  if (!lines.length) return null;
  const first = lines[0].replace(/\*\*/g, "").trim();
  // Match ONLY an actual "Берілгені:" / "Дано:" header (not prose like "Берілгені мен Табу керек:")
  const headerMatch = first.match(/^(?:(?:\d+[.)]\s*)?(?:Берілгені|Дано)\s*)(?::\s*(.*)|$)/i);
  if (!headerMatch) return null;

  const givenLines: string[] = [];
  const findLines: string[] = [];
  let inFind = false;

  const firstRest = (headerMatch[1] || "").trim();
  if (firstRest) {
    if (/^(?:мен|пен|және|Табу|бойынша)/i.test(firstRest)) return null;
    givenLines.push(...splitInlineGivenItems(firstRest));
  }

  for (let i = 1; i < lines.length; i++) {
    const clean = lines[i].replace(/\*\*/g, "").replace(/^[-•]\s*/, "").trim();
    if (!clean) continue;
    if (/^(?:Табу керек|Ізделетін|Найти|Табу)\s*:?/i.test(clean)) {
      inFind = true;
      const rest = clean.replace(/^(?:Табу керек|Ізделетін|Найти|Табу)\s*:?/i, "").trim();
      if (rest) findLines.push(rest);
      continue;
    }
    if (inFind) {
      findLines.push(clean);
    } else {
      givenLines.push(...splitInlineGivenItems(clean));
    }
  }

  // Must contain real given data (e.g., an '=' sign or a digit), never bare prose!
  const hasRealData = givenLines.some((l) => /[=≈\d]/.test(l));
  if (givenLines.length === 0 || !hasRealData) return null;
  return { givenLines, findLines };
}

function isStandaloneFormulaLine(line: string): boolean {
  const t = line.trim();
  if (t.startsWith("[[formula:") && t.endsWith("]]")) return true;
  if ((t.startsWith("$$") && t.endsWith("$$")) || (t.startsWith("\\[") && t.endsWith("\\]"))) return true;
  // Detect pure textbook equation lines like `F = k · (q₁ · q₂) / r²` or `I = 20 / 10`
  if (t.length <= 96 && /^[A-Za-zΑ-Ωα-ωρΔ₁₂₃₄]+\s*=\s*[\dA-Za-zа-яА-Яәғқңөұүһі₁₂₃₄⁰¹²³⁴⁵⁶⁷⁸⁹⁻·×*÷/()+|\-.,\s\\{}^_]+$/.test(t)) {
    const words = t.match(/[а-яәғқңөұүһі]{4,}/gi) || [];
    if (words.length === 0 && /[*/]|\\frac/.test(t)) return true;
  }
  return false;
}

function extractFormulaBody(line: string): string {
  const t = line.trim();
  if (t.startsWith("[[formula:") && t.endsWith("]]")) return t.slice(10, -2).trim();
  if (t.startsWith("$$") && t.endsWith("$$")) return t.slice(2, -2).trim();
  if (t.startsWith("\\[") && t.endsWith("\\]")) return t.slice(2, -2).trim();
  return normalizeStandaloneFormula(t);
}

export const MathText: React.FC<{ text: string }> = ({ text }) => {
  // First: clean stray [[formula: ...]] wrappers inside "Берілгені:" / "Табу керек:" lines
  // so they stay inside ONE compact textbook card instead of splitting into giant boxes!
  const rawLines = text.replace(/\r\n/g, "\n").split("\n");
  let insideGivenOrFind = false;
  const cleanedLines = rawLines.map((line) => {
    const t = line.trim();
    if (/^(?:(?:\d+[.)]\s*)?(?:\*\*)?(?:Берілгені|Дано|Табу керек|Ізделетін|Найти)\s*:?)/i.test(t)) {
      insideGivenOrFind = true;
      return line.replace(/\[\[formula:\s*([^\]]+?)\s*\]\]/g, (_m, inner: string) => toPrettyMathTokens(inner));
    }
    if (!t) return line;
    if (/^(?:\*\*\d+[.)]|\d+[.)]\s+\*\*|---|###)/.test(t)) {
      insideGivenOrFind = false;
      return line;
    }
    if (insideGivenOrFind) {
      // If a line inside Берілгені has [[formula: ...]] without a fraction, unwrap it cleanly
      if (t.includes("[[formula:") && !t.includes("\\frac")) {
        return line.replace(/\[\[formula:\s*([^\]]+?)\s*\]\]/g, (_m, inner: string) => toPrettyMathTokens(inner));
      }
      if (/^[—–-]\s*\?$/.test(t)) return line;
      if (!/[=≈\d]/.test(t) && t.length > 36) {
        insideGivenOrFind = false;
      }
    }
    return line;
  });

  // Only split block formulas onto separate lines when they contain display math (\frac / \sqrt)
  // or are NOT followed on the same line by short inline punctuation like "— ?"
  const normalized = cleanedLines
    .join("\n")
    .replace(/([^\n])(\s*\[\[formula:[^\]]*(?:\\frac|\\sqrt)[^\]]*\]\])/g, "$1\n\n$2")
    .replace(/(\[\[formula:[^\]]*(?:\\frac|\\sqrt)[^\]]*\]\])(\s*[^\n])/g, "$1\n\n$2")
    // Re-attach orphaned "— ?" lines to previous line (e.g. "F\n— ?")
    .replace(/\n+(—\s*\?|-\s*\?)/g, " $1");

  const rawBlocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  // Merge consecutive "Берілгені:" lines & "Табу керек:" block even if AI put blank lines between them
  const blocks: string[] = [];
  for (let i = 0; i < rawBlocks.length; i++) {
    const cur = rawBlocks[i];
    const prev = blocks[blocks.length - 1];
    const prevIsGivenHeader =
      prev && /^(?:(?:\d+[.)]\s*)?(?:\*\*)?(?:Берілгені|Дано)\s*:?)/i.test(prev);
    const curIsGivenRow =
      prevIsGivenHeader &&
      cur.split("\n").every((l) => !l.trim() || /^[A-Za-zΑ-Ωα-ωρΔ₁₂₃₄\s]+(?:=|\u2248)/.test(l.replace(/\*\*/g, "").trim()));
    const curIsFind = /^(?:\*\*)?(?:Табу керек|Ізделетін|Найти)\s*:?/i.test(cur);
    if (prevIsGivenHeader && !/Табу керек|Ізделетін|Найти/i.test(prev) && (curIsGivenRow || curIsFind)) {
      blocks[blocks.length - 1] = `${prev}\n${cur}`;
    } else {
      blocks.push(cur);
    }
  }

  return (
    <div className="msg-text textbook-body">
      {blocks.map((block, bIdx) => {
        if (/^[-—–]{3,}$/.test(block)) {
          return <hr key={bIdx} className="tb-hr" />;
        }
        const lines = block.split("\n").map((l) => l.trimEnd());

        // 1) Textbook "Берілгені / Табу керек" block
        const given = parseGivenBlock(lines);
        if (given) {
          return (
            <div key={bIdx} className="tb-given-card">
              <div className="tb-given-title">Берілгені:</div>
              <div className="tb-given-rows">
                {given.givenLines.map((gl, idx) => (
                  <div key={idx} className="tb-given-row">
                    {renderInlineRich(gl, `g-${bIdx}-${idx}`)}
                  </div>
                ))}
              </div>
              {given.findLines.length > 0 && (
                <>
                  <div className="tb-given-divider" />
                  <div className="tb-given-find">
                    <span className="tb-find-label">Табу керек:</span>{" "}
                    {given.findLines.map((fl, idx) => (
                      <span key={idx} className="tb-find-val">
                        {renderInlineRich(fl, `f-${bIdx}-${idx}`)}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        }

        // 2) Single standalone formula block (centered with stacked horizontal fraction!)
        if (lines.length === 1 && isStandaloneFormulaLine(lines[0])) {
          return (
            <div key={bIdx} className="tb-formula-box">
              <span className="math-display">{renderMathExpr(extractFormulaBody(lines[0]), `fd-${bIdx}`)}</span>
            </div>
          );
        }

        // 3) Mixed block containing prose lines + standalone formula lines or bullet rows
        const hasMultipleLines = lines.length > 1;
        if (hasMultipleLines) {
          return (
            <div key={bIdx} className="tb-block">
              {lines.map((line, lIdx) => {
                const trim = line.trim();
                if (!trim) return null;
                if (isStandaloneFormulaLine(trim)) {
                  return (
                    <div key={lIdx} className="tb-formula-box">
                      <span className="math-display">{renderMathExpr(extractFormulaBody(trim), `fl-${bIdx}-${lIdx}`)}</span>
                    </div>
                  );
                }
                if (/^[-•]\s+/.test(trim)) {
                  return (
                    <div key={lIdx} className="tb-bullet-row">
                      <span className="tb-bullet-dot" aria-hidden="true">•</span>
                      <span>{renderInlineRich(trim.replace(/^[-•]\s+/, ""), `bl-${bIdx}-${lIdx}`)}</span>
                    </div>
                  );
                }
                if (/^\*\*\d+[.)]\s/.test(trim) || /^\d+[.)]\s+\*\*/.test(trim)) {
                  return (
                    <div key={lIdx} className="tb-step-heading">
                      {renderInlineRich(trim, `sh-${bIdx}-${lIdx}`)}
                    </div>
                  );
                }
                return (
                  <p key={lIdx} className="tb-line">
                    {renderInlineRich(trim, `ln-${bIdx}-${lIdx}`)}
                  </p>
                );
              })}
            </div>
          );
        }

        // 4) Single paragraph (check step heading vs normal prose)
        const single = lines[0].trim();
        if (/^\*\*\d+[.)]\s/.test(single) || /^\d+[.)]\s+\*\*/.test(single)) {
          return (
            <p key={bIdx} className="tb-step-heading">
              {renderInlineRich(single, `sp-${bIdx}`)}
            </p>
          );
        }
        return <p key={bIdx}>{renderInlineRich(single, `p-${bIdx}`)}</p>;
      })}
    </div>
  );
};
