/** Flashpoint replies can wrap the answer in a JSON envelope and add receipt links inside values. Strip both before parsing. */
export function cleanReply(text: string): string {
  let t = text;
  try {
    const env = JSON.parse(text) as { final_text?: unknown; result?: { final_text?: unknown } };
    const inner = env?.result?.final_text ?? env?.final_text;
    if (typeof inner === "string") t = inner;
  } catch {
    /* not an envelope */
  }
  return t
    .replace(/\[([^[\]]*)\]\(#fp-receipt[^)]*\)/g, "$1") // [59%](#fp-receipt:...) -> 59%
    .replace(/(":\s*)(-?\d+(?:\.\d+)?)\s*%/g, "$1$2"); // "share": 59% -> 59
}
