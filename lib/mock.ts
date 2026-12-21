// Canned answers shaped like Flashpoint's agent replies, used when
// FLASHPOINT_MODE=mock. No wallet, no network, no spend.
// Every name and number here is made up.

import { rangeFromCurves, type CurvePoint } from "./pricing";

type MockResult = { text: string; data?: Record<string, unknown>; conversationId?: string; surveyId?: string };

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const fakeId = (prefix: string) => `${prefix}_demo_${Math.random().toString(36).slice(2, 10)}`;

// Current panel actions (flashpoint.ai/llms.txt, Dec 2026). The old names
// create, run and create_and_run were renamed, so demo mode rejects them too.
export const PANEL_ACTIONS = ["synth_create", "synth_run", "synth_create_and_run", "recruit"];

export function checkPanelArgs(args: Record<string, unknown>) {
  const action = String(args.action ?? "");
  if (!PANEL_ACTIONS.includes(action)) {
    throw new Error(`panel: unknown action "${action}". Use one of ${PANEL_ACTIONS.join(", ")}.`);
  }
  if (action.startsWith("synth_create")) {
    for (const key of ["name", "num_respondents", "research_objective"]) {
      if (args[key] === undefined || args[key] === "") throw new Error(`panel ${action}: missing ${key}`);
    }
  }
}

export async function mockCallTool(name: string, args: Record<string, unknown>): Promise<MockResult> {
  if (name === "panel") checkPanelArgs(args);
  await delay(Number(process.env.MOCK_DELAY_MS ?? 900));
  const brief = String(args.brief ?? args.research_objective ?? "");

  if (name === "demographics") {
    return {
      text: "About 38 million US adults are 22 to 40 and track spending monthly; about 1 in 4 have paid for a budgeting app. Median household income near $78K, 46% share finances with a partner. (demo figures)",
    };
  }
  if (name === "panel") {
    const size = Number(args.size ?? args.num_respondents ?? 150);
    return {
      text: `Synthetic panel created (panel_id: syn_demo_01): ${size} personas matching the audience, 27% already pay for a similar app, 44% share finances with a partner. Fit score vs target population: 0.84.\nRan ${size} personas through survey ${String(args.survey_id ?? "srv_demo")}. ${size} completes, tagged source=synthetic. No real people were contacted.`,
    };
  }
  if (name !== "tool_survey") return { text: `(mock) ${name} called.` };

  const conversationId = (args.conversation_id as string) || fakeId("conv");
  const surveyId = (args.survey_id as string) || fakeId("srv");
  if (brief.startsWith("Product:")) return { conversationId, surveyId, text: DESIGN };
  if (brief.startsWith("Analyze the price test")) return { conversationId, surveyId, text: results() };
  if (brief.startsWith("Before we set the price")) return { conversationId, surveyId, text: REAL };
  return { conversationId, surveyId, text: "(mock) Done." };
}

const DESIGN = `Draft ready: "Tally price test" (11 questions, about 4 minutes). Nothing has been sent.

1. Screener: age, how often you track spending, budgeting apps tried
2. Product description card
3. At what price per month would Tally be so cheap you'd doubt the quality?
4. At what price would it be a bargain?
5. At what price would it start to feel expensive?
6. At what price would it be too expensive to consider?
7. Which plan would you pick? (Basic $8, Plus $12, Premium $15, none of these)
8. How likely are you to buy each plan at its price? (5-point, one row per plan)
9. What would make this worth it to you, or not? (open end)
10. Do you manage money alone or with a partner?
11. Do you pay for a budgeting or finance app today?

surveycheck: passed. Publish readiness: ready (draft, not published).
survey_id: srv_demo_tally`;

const REAL = `Quote for 100 real respondents matching the audience, same survey:

- Panel: Prolific (good fit for 22 to 40, finance-app users)
- Feasibility: high. Estimated field time: 1 to 2 days
- Estimated cost: $310 (incentives plus panel fee)

This is a quote only. Nothing has been confirmed or charged. Reply "confirm" in the Flashpoint app when you're ready to field.`;

// Smooth made-up curves: people's price thresholds spread around a center price.
const logistic = (x: number, center: number, slope: number) => 100 / (1 + Math.exp(-slope * (x - center)));

export function demoCurves(): CurvePoint[] {
  const pts: CurvePoint[] = [];
  for (let price = 2; price <= 24; price += 1) {
    pts.push({
      price,
      tooCheap: Math.round(100 - logistic(price, 6, 0.55)),
      cheap: Math.round(100 - logistic(price, 10, 0.5)),
      expensive: Math.round(logistic(price, 13, 0.5)),
      tooExpensive: Math.round(logistic(price, 17, 0.55)),
    });
  }
  return pts;
}

function results(): string {
  const curves = demoCurves();
  const range = rangeFromCurves(curves)!;
  const json = {
    source: "synthetic",
    n: 150,
    currency: "USD",
    per: "month",
    range,
    curves,
    tiers: [
      { id: "basic", name: "Basic", price: 8, firstChoice: 34, wouldBuy: 52 },
      { id: "plus", name: "Plus", price: 12, firstChoice: 41, wouldBuy: 47 },
      { id: "premium", name: "Premium", price: 15, firstChoice: 13, wouldBuy: 24 },
    ],
    recommendation: {
      tierId: "plus",
      price: 12,
      why: "Plus at $12 sits right at the optimal price, is the top pick (41%), and keeps nearly as many likely buyers as Basic (47% vs 52%) at 1.5x the price.",
    },
    segments: [
      { segment: "Share finances with a partner", n: 66, bestPrice: 12, note: "Shared budget is the main reason to pick Plus. 55% pick it." },
      { segment: "Manage money alone", n: 84, bestPrice: 8, note: "Most would start on Basic. Bank sync alone doesn't justify $12 for them." },
      { segment: "Already pay for a similar app", n: 40, bestPrice: 15, note: "Least price sensitive. 31% would pick Premium for the coach." },
    ],
    reasons: [
      { theme: "Bill alerts save real money", mentions: 38, tone: "for", quote: "One missed late fee costs more than a month of this." },
      { theme: "Shared budget for couples", mentions: 29, tone: "for", quote: "My partner and I fight about money less when we see the same numbers." },
      { theme: "Free apps do most of this", mentions: 33, tone: "against", quote: "My bank already sorts my spending. Why pay $12?" },
      { theme: "Subscription fatigue", mentions: 24, tone: "against", quote: "Another monthly charge to keep track of, ironically." },
      { theme: "Coach feels like a different product", mentions: 17, tone: "against", quote: "I'd want to try the coach once before paying $15 every month." },
    ],
    pageTips: [
      "Lead with Plus and mark it \"Most popular\". Keep Basic visible as the way in.",
      "Show the yearly price as \"$10 a month, billed yearly\". It lands inside the range and below the indifference price.",
      "Put the late-fee saving next to the price: \"One missed bill costs more than a month of Tally.\"",
      "Offer the money coach as a one-time $10 add-on to test interest before keeping a $15 tier.",
    ],
    caveats: [
      "Synthetic personas are an early read. Confirm the price with real buyers before launch.",
      "The 'already pay' segment has 40 responses. Treat its Premium result as directional.",
    ],
  };
  return `Price test results for Tally (150 synthetic respondents).

Acceptable range is about $${range.low.toFixed(2)} to $${range.high.toFixed(2)} a month, with the optimal price near $${range.optimal.toFixed(2)}. All three tiers sit inside it, but Premium at $15 is at the top edge.

Recommendation: lead with Plus at $12. It is the top pick and sits at the optimal price. Basic at $8 is the entry point for people who manage money alone. Premium has a small, loyal group among people who already pay for a similar app.

Main reason to pay: bill alerts that prevent late fees. Main reason not to: free bank tools already sort spending.

\`\`\`json
${JSON.stringify(json, null, 2)}
\`\`\``;
}
