const FACE = "[UDLRFB]";

/**
 * Pull the first coaching move out of tutor text.
 * Notation such as R' must win over the bare face letter, because an apostrophe
 * is not a word character and a word-boundary pattern would otherwise return R.
 * Phase names such as F2L, words such as U-turn and contractions such as I'd are not moves,
 * while a hyphenated sequence such as R-U-R' still yields its first move.
 * @param {string} text
 * @returns {string | null}
 */
export function parseMoveFromTutorText(text) {
  if (!text || typeof text !== "string") {
    return null;
  }

  // Keep a closing quotation mark from being read as a prime suffix.
  const move = FACE + "(?:2|')?";
  const sequence = move + "(?:(?:-|[ \\t]+)" + move + ")*";
  const quotedMoves = new RegExp(
    `(?<![\\p{L}\\p{N}_])(?:'\\s*(${sequence})\\s*'|‘\\s*(${sequence})\\s*’)(?![\\p{L}\\p{N}_])`,
    "giu"
  );
  const notation = text.replace(quotedMoves, (_, straight, curly) => `"${straight ?? curly}"`);

  const pattern = new RegExp(
    `(?<!['’])\\b(${FACE})(?:\\s*(2|'|’|prime|counter[- ]?clockwise|double|twice|clockwise))?(?![A-Za-z0-9]|-[A-Za-z]{2})`,
    "i"
  );
  const match = notation.match(pattern);
  if (!match) {
    return null;
  }

  const face = match[1].toUpperCase();
  const modifier = String(match[2] || "").toLowerCase();

  if (
    modifier === "'" ||
    modifier === "’" ||
    modifier === "prime" ||
    modifier.replace(/\s+/g, "").startsWith("counter")
  ) {
    return `${face}'`;
  }

  if (modifier === "2" || modifier === "double" || modifier === "twice") {
    return `${face}2`;
  }

  return face;
}
