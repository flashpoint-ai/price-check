// Claude with web search and web fetch. Live mode calls the Claude API with your
// key, billed to your account. Demo mode returns canned text: no key, no spend.
//
// Docs: https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool

import Anthropic from "@anthropic-ai/sdk";

export type ClaudeResult = {
  text: string;
  /** Pages the web tools really returned, so links can be checked against them. */
  seen: string[];
  searches: number;
  inputTokens: number;
  outputTokens: number;
  mode: "mock" | "live";
};

const env = (k: string, fallback = "") => process.env[k]?.trim() || fallback;

/**
 * CLAUDE_MODE wins if you set it. If you don't, a pasted key turns Claude on when the
 * app runs on your computer. A Vercel URL is public, so there you opt in with CLAUDE_MODE=live.
 */
export function getClaudeMode(): "mock" | "live" {
  const mode = env("CLAUDE_MODE");
  if (mode) return mode === "live" ? "live" : "mock";
  return env("ANTHROPIC_API_KEY") && !process.env.VERCEL ? "live" : "mock";
}

export const CLAUDE_MODEL = () => env("CLAUDE_MODEL", "claude-opus-5-6");

export async function askClaude(opts: { system: string; prompt: string; mock: () => string }): Promise<ClaudeResult> {
  if (getClaudeMode() === "mock") {
    await new Promise((r) => setTimeout(r, Number(process.env.MOCK_DELAY_MS ?? 900)));
    return { text: opts.mock(), seen: [], searches: 0, inputTokens: 0, outputTokens: 0, mode: "mock" };
  }
  if (!env("ANTHROPIC_API_KEY")) throw new Error("CLAUDE_MODE=live needs ANTHROPIC_API_KEY in .env.local or your Vercel project settings.");

  const client = new Anthropic();
  const maxUses = Number(env("MAX_WEB_SEARCHES", "8"));
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: "user", content: opts.prompt }];
  const seen = new Set<string>();
  let text = "";
  let searches = 0;
  let inputTokens = 0;
  let outputTokens = 0;

  // A long search turn can pause; send it back so the server continues it.
  for (let turn = 0; turn < 6; turn++) {
    const msg = await client.beta.messages
      .stream({
        model: CLAUDE_MODEL(),
        // If a safety classifier declines, the API retries on a fallback model in the same call.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        max_tokens: 32000,
        thinking: { type: "adaptive" },
        output_config: { effort: env("CLAUDE_EFFORT", "medium") as "low" | "medium" | "high" },
        system: opts.system,
        tools: [
          { type: "web_search_20260318", name: "web_search", max_uses: maxUses },
          { type: "web_fetch_20260318", name: "web_fetch", max_uses: maxUses },
        ],
        messages,
      })
      .finalMessage();
    inputTokens += msg.usage.input_tokens + (msg.usage.cache_read_input_tokens ?? 0) + (msg.usage.cache_creation_input_tokens ?? 0);
    outputTokens += msg.usage.output_tokens;
    searches += msg.usage.server_tool_use?.web_search_requests ?? 0;

    for (const block of msg.content) {
      if (block.type === "text") text += block.text;
      if (block.type === "web_search_tool_result" && Array.isArray(block.content)) for (const r of block.content) seen.add(r.url);
      if (block.type === "web_fetch_tool_result" && block.content.type === "web_fetch_result") seen.add(block.content.url);
    }

    if (msg.stop_reason === "refusal") throw new Error("Claude declined this request. Try rewording it.");
    if (msg.stop_reason === "max_tokens") throw new Error("Claude's reply was cut off. Try again, or lower MAX_WEB_SEARCHES.");
    if (msg.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: msg.content });
  }

  if (!text.trim()) throw new Error("Claude returned no text. Try again.");
  return { text, seen: [...seen], searches, inputTokens, outputTokens, mode: "live" };
}

const tidy = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/[?#].*$/, "").replace(/\/$/, "").toLowerCase();

/** True if the web tools returned this exact page, so the link isn't one Claude made up. */
export const wasSeen = (url: string, seen: string[]) => seen.some((s) => tidy(s) === tidy(url));

/** Only plain web links are shown as links. */
export const isWebUrl = (url: unknown): url is string => typeof url === "string" && /^https?:\/\/[^\s"'<>]+$/.test(url);

/** The last ```json block in a reply, parsed. */
export function lastJson(text: string): unknown {
  const raw = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].at(-1)?.[1];
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}
