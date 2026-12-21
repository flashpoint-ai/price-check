// Runs the whole flow in mock mode and checks the price scorecard. No network, no spend.
//   npm test
process.env.FLASHPOINT_MODE = "mock";
process.env.MOCK_DELAY_MS = "0";

import { runStep, PRICE_STEPS, buildBrief, type StudyInput } from "../lib/study";
import { rangeFromCurves, extractPriceScorecard } from "../lib/pricing";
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

console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
