// Runs the whole flow in mock mode and checks the price scorecard. No network, no spend.
//   npm test
process.env.FLASHPOINT_MODE = "mock";
process.env.CLAUDE_MODE = "mock";
process.env.MOCK_DELAY_MS = "0";

import { runStep, PRICE_STEPS, buildBrief, type StudyInput } from "../lib/study";
import { rangeFromCurves, extractPriceScorecard } from "../lib/pricing";
import { getClaudeMode } from "../lib/claude";
import { middleOf, readMarket } from "../lib/market";
import { SAMPLE } from "../data/sample";
import { checkPanelArgs } from "../lib/mock";

let failures = 0;
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) failures++;
};

const input: StudyInput = { ...SAMPLE, syntheticSize: 150 };
let scorecard;

for (const step of PRICE_STEPS) {
  const r = await runStep(step, input);
  check(r.mode === "mock" && r.costUsdc === 0, `${step}: mock, no spend (${r.tool})`);
  input.conversationId = r.conversationId;
  input.surveyId = r.surveyId;
  input.audienceNote = r.audienceNote;
  if (r.market) input.market = r.market;
  if (r.scorecard) scorecard = r.scorecard;
}

const s = scorecard;
check(!!s, "results step returned a price scorecard");
check(!!s && s.tiers.length === 3, "scorecard has 3 tiers");
check(!!s && s.tiers.some((t) => t.id === s.recommendation.tierId), "recommended tier is one of the tiers");
check(!!s && s.range.low < s.range.optimal && s.range.optimal < s.range.high, "range is low < optimal < high");
check(!!s && s.range.low >= 7 && s.range.high <= 16, `range looks sane ($${s?.range.low} to $${s?.range.high})`);
check(!!s && s.tiers.every((t) => t.fit === "inside"), "all demo tiers sit inside the range");
check(!!s && s.curves.every((p) => [p.tooCheap, p.cheap, p.expensive, p.tooExpensive].every((v) => v >= 0 && v <= 100)), "curve values are 0 to 100");
check((s?.reasons.length ?? 0) > 0 && (s?.segments.length ?? 0) > 0 && (s?.pageTips.length ?? 0) > 0, "reasons, segments and page tips present");
check(/audience: About 38 million|About this audience: About 38 million/.test(buildBrief("design", input)), "survey design uses the audience step");
check(/DRAFT/.test(buildBrief("design", input)), "design step stays a draft");
check(/QUOTE ONLY/.test(buildBrief("real", input)) && /Do NOT confirm/.test(buildBrief("real", input)), "real-buyer step is quote only");

// The range is always recomputed from the curves, so a wrong number from the agent can't disagree with the chart.
const fake = "```json\n" + JSON.stringify({ ...s, range: { low: 1, high: 99, optimal: 50, indifference: 50 } }) + "\n```";
const re = extractPriceScorecard(fake, { product: "x", audience: "y" });
check(!!re && !!s && re.range.optimal === rangeFromCurves(s.curves)?.optimal, "range is recomputed from the curves");
check(extractPriceScorecard("no json here", { product: "x", audience: "y" }) === undefined, "reply without JSON gives no scorecard");

let threw = false;
try {
  await runStep("synthetic", { ...SAMPLE });
} catch {
  threw = true;
}
check(threw, "synthetic step needs the design step first");

threw = false;
try {
  await runStep("design", { ...SAMPLE, tiers: [{ id: "x", name: "Free", price: 0, includes: "" }] });
} catch {
  threw = true;
}
check(threw, "every tier needs a price above 0");


// Panel actions were renamed (create_and_run -> synth_create_and_run, Dec 2026).
let oldNameRejected = false;
try { checkPanelArgs({ action: "create_and_run", name: "x", num_respondents: 10, research_objective: "x" }); } catch { oldNameRejected = true; }
check(oldNameRejected, "panel rejects the old create_and_run action name");
let newNameOk = true;
try { checkPanelArgs({ action: "synth_create_and_run", name: "x", num_respondents: 10, research_objective: "x", survey_id: "s" }); } catch { newNameOk = false; }
check(newNameOk, "panel accepts synth_create_and_run");

// A pasted key turns Claude on locally, but not on a public Vercel URL.
const saved = { ...process.env };
const mode = (e: Record<string, string>) => {
  for (const k of ["CLAUDE_MODE", "ANTHROPIC_API_KEY", "VERCEL"]) delete process.env[k];
  Object.assign(process.env, e);
  return getClaudeMode();
};
check(mode({}) === "mock", "no key: demo");
check(mode({ ANTHROPIC_API_KEY: "k" }) === "live", "a pasted key is enough on your computer");
check(mode({ ANTHROPIC_API_KEY: "k", VERCEL: "1" }) === "mock", "on Vercel a key alone stays in demo");
check(mode({ ANTHROPIC_API_KEY: "k", VERCEL: "1", CLAUDE_MODE: "live" }) === "live", "on Vercel CLAUDE_MODE=live opts in");
check(mode({ ANTHROPIC_API_KEY: "k", CLAUDE_MODE: "mock" }) === "mock", "CLAUDE_MODE=mock keeps the demo");

// With Claude on and no Flashpoint wallet, every survey step hands back the prompt, never demo buyers.
mode({ ANTHROPIC_API_KEY: "k" });
for (const step of PRICE_STEPS.filter((x) => x !== "market")) {
  const h = await runStep(step, { ...input });
  check(!!h.handoff && !h.scorecard && h.handoff.includes(SAMPLE.pitch), `${step}: survey prompt instead of made-up buyers`);
}
const feed = await runStep("results", { ...input, demo: true });
check(!!feed.scorecard, "the demo feed still works with a Claude key");
Object.assign(process.env, saved);
for (const k of ["CLAUDE_MODE", "ANTHROPIC_API_KEY", "VERCEL"]) if (!(k in saved)) delete process.env[k];

// The market math is ours, and links the web tools never returned are flagged.
const reply = (plans: unknown[]) => "```json\n" + JSON.stringify({ plans, patterns: [], askBuyers: [] }) + "\n```";
const plan = (rival: string, price: unknown, url: string) => ({ rival, plan: "P", price, listed: "", includes: "", url });
const m = readMarket(
  reply([plan("B", 20, "https://b.test/pricing"), plan("A", 10, "https://www.a.test/pricing/?ref=x"), plan("C", 13, "https://c.test/made-up"), plan("D", "9", "https://d.test"), plan("E", 5, "javascript:alert(1)"), plan("F", -1, "https://f.test")]),
  SAMPLE,
  ["https://a.test/pricing", "https://b.test/pricing", "https://c.test/pricing"],
  "web",
);
check(m?.plans.map((x) => x.rival).join("") === "ACB", "keeps only plans with a real price and a web link, cheapest first");
check(m?.low === 10 && m.middle === 13 && m.high === 20, "low, middle and high prices");
check(m?.plans.map((x) => x.linkSeen).join() === "true,false,true", "flags a link the web tools never returned");
const own = readMarket(reply([{ ...plan("A", 10, "https://a.test"), official: true }, plan("B", 12, "https://guide.test/a")]), SAMPLE, [], "web");
check(own?.plans.map((x) => x.official).join() === "true,false", "marks a price that isn't from the rival's own site");
check(/List each plan once/.test(buildBrief("market", input)) && /regular price/.test(buildBrief("market", input)), "asks for one billing period and regular prices");
check(middleOf([1, 2, 3, 4]) === 2.5, "middle of an even list");
const at = (price: number) => readMarket(reply([plan("A", 10, "https://a.test"), plan("B", 14, "https://b.test"), plan("C", 20, "https://c.test")]), { ...SAMPLE, tiers: [{ id: "x", name: "X", price, includes: "" }] }, [], "web")!.tiers[0];
check(/Below every/.test(at(5).note) && /Above every/.test(at(25).note) && /middle price$/.test(at(14).note), "says where a tier sits");
check(at(18).cheaperPlans === 2 && at(18).nearest.rival === "C", "counts cheaper plans and finds the closest one");
check(readMarket(reply([plan("A", 10, "https://a.test")]), SAMPLE, [], "web") === undefined && readMarket("sorry", SAMPLE, [], "web") === undefined, "one price or no JSON is not a market read");

console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
