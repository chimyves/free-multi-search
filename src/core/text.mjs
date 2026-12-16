const NAMED = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " " };

export function decodeEntities(value) {
  return String(value == null ? "" : value).replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, code) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    const hit = NAMED[code] !== undefined ? NAMED[code] : NAMED[code.toLowerCase()];
    return hit !== undefined ? hit : match;
  });
}

export function stripHtml(value) {
  return decodeEntities(String(value == null ? "" : value).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

export function cleanText(value, max) {
  const limit = Math.max(1, Number(max) || 300);
  const s = String(value == null ? "" : value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s.length > limit ? s.slice(0, limit - 1) + "…" : s;
}

export function formatDate(value) {
  const m = String(value == null ? "" : value).match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : "";
}
