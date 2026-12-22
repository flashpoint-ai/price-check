// The Price Check flow. Each step is one Flashpoint MCP call.
//
//   audience  -> demographics: who the target buyers are and how many there are
//   design    -> tool_survey drafts a short price survey (nothing is sent)
//   synthetic -> panel builds AI personas that match the audience and runs them
//                through the draft. Minutes, no recruiting. An early read.
//   results   -> tool_survey returns the price scorecard as JSON
//   real      -> tool_survey QUOTE to run the same survey with real buyers.
//                Quote only. The call costs 0.50 USDC. Nobody is recruited.
//
// Live cost (public wallet prices): 0.05 + 0.50 + up to 0.60 + 0.50 + 0.50,
// about 2.15 USDC for a full run, before any real-panel spend.

import { getClient, type ToolResult } from "./flashpoint";
import { extractPriceScorecard, stripJson, PRICE_SCHEMA_EXAMPLE, money, type PriceScorecard } from "./pricing";
import type { PriceInput } from "@/data/sample";

export type PriceStep = "audience" | "design" | "synthetic" | "results" | "real";
export const PRICE_STEPS: PriceStep[] = ["audience", "design", "synthetic", "results", "real"];

export type StudyInput = PriceInput & {
  /** Synthetic personas to run, up to 200. */
  syntheticSize?: number;
  /** Real buyers to quote for the confirm step. */
  realSize?: number;
  conversationId?: string;
  surveyId?: string;
  /** What the audience step learned, fed into the survey design. */
  audienceNote?: string;
};

export type StepResult = ToolResult & {
  step: PriceStep;
  tool: string;
  brief: string;
  mode: "mock" | "live";
  scorecard?: PriceScorecard;
  audienceNote?: string;
};

const TOOL_FOR: Record<PriceStep, string> = {
  audience: "demographics",
  design: "tool_survey",
  synthetic: "panel",
  results: "tool_survey",
  real: "tool_survey",
};

const tierList = (input: PriceInput) =>
  input.tiers.map((t) => `- ${t.name}: ${money(t.price, input.currency)} per ${input.per}. ${t.includes}`).join("\n");

export function buildBrief(step: PriceStep, input: StudyInput): string {
  const syn = Math.min(200, input.syntheticSize ?? 150);
  const real = input.realSize ?? 100;
  switch (step) {
    case "audience":
      return `United States. Audience: ${input.audience}`;
    case "design":
      return [
        `Product: ${input.product}`,
        `What it does: ${input.pitch}`,
        `Audience: ${input.audience}`,
        input.audienceNote ? `About this audience: ${input.audienceNote}` : "",
        `We are choosing what to charge. Prices are in ${input.currency} per ${input.per}. The tiers we are considering:`,
        tierList(input),
        input.pageCopy ? `Pricing page copy people will see: "${input.pageCopy}"` : "",
        ``,
        `Design a price test of at most 12 questions. Keep it a DRAFT. Do not publish, recruit or send anything.`,
        `- Screen for the audience above.`,
        `- Show the product description, then the four standard price questions (Van Westendorp), as open numbers in ${input.currency} per ${input.per}: at what price is it so cheap you'd doubt the quality, a bargain, getting expensive, too expensive to consider.`,
        `- Show all tiers side by side with their prices and ask which one they'd pick, with "none of these" as an option.`,
        `- For each tier, how likely they are to buy it at that price (5-point).`,
        `- One open-ended "what would make this worth it to you, or not?"`,
        `- End with household (single or shared finances) and whether they pay for a similar app today, so we can split results.`,
        `Run surveycheck and publish readiness. Reply with the question list and the survey_id.`,
      ]
        .filter((l) => l !== "")
        .join("\n");
    case "synthetic":
      return [
        `Create a synthetic panel of ${syn} personas matching: ${input.audience}.`,
        `Include a realistic mix of people who already pay for a similar app and people who don't.`,
        `Run them through survey ${input.surveyId ?? "(the draft from this conversation)"}. Tag responses as synthetic. Do not recruit real people.`,
      ].join("\n");
    case "results":
      return [
        `Analyze the price test responses so far (synthetic, plus real if any were fielded, reported separately).`,
        `Product: ${input.product}. Prices in ${input.currency} per ${input.per}.`,
        `Tiers tested:`,
        tierList(input),
        `From the four price questions, give the % answering too cheap, cheap, expensive and too expensive at each price point from well below the lowest tier to well above the highest, and the acceptable range, optimal price and indifference price.`,
        `For each tier give first choice % and would-buy % (top 2 box).`,
        `Recommend one tier and price in one sentence with numbers. Show where the best price changes by segment.`,
        `Group the open-ended answers into themes for and against paying, with one short quote each.`,
        `List 2 to 4 concrete changes for the pricing page.`,
        `Flag anything synthetic results can't tell us, and anything with too few responses to trust.`,
        "End with one ```json code block a dashboard can chart, in exactly this shape (percentages as 0 to 100):",
        PRICE_SCHEMA_EXAMPLE,
      ].join("\n");
    case "real":
      return [
        `Before we set the price, we want to confirm it with real buyers.`,
        `Audience: ${real} real respondents matching: ${input.audience}.`,
        `Get a price QUOTE ONLY to recruit them (Prolific or Dynata, whichever fits) for this same survey, with feasibility and field time.`,
        `Do NOT confirm, check out or charge anything.`,
      ].join("\n");
  }
}

export async function runStep(step: PriceStep, input: StudyInput): Promise<StepResult> {
  if (!input.product?.trim()) throw new Error("Name the product first.");
  if ((input.tiers?.length ?? 0) < 1) throw new Error("Add at least one price.");
  if (input.tiers.length > 4) throw new Error("Test 4 prices or fewer, so each gets enough answers.");
  if (input.tiers.some((t) => !(t.price > 0))) throw new Error("Every tier needs a price above 0.");
  if (["synthetic", "results", "real"].includes(step) && !input.conversationId) throw new Error("Run the design step first.");

  const client = await getClient();
  const brief = buildBrief(step, input);
  const tool = TOOL_FOR[step];

  const args: Record<string, unknown> =
    tool === "demographics"
      ? { location: "United States", query: input.audience }
      : tool === "panel"
        ? { action: "synth_create_and_run", name: `${input.product} synthetic panel`, num_respondents: Math.min(200, input.syntheticSize ?? 150), research_objective: brief, survey_id: input.surveyId }
        : {
            brief,
            ...(input.conversationId ? { conversation_id: input.conversationId } : {}),
            ...(input.surveyId ? { survey_id: input.surveyId } : {}),
          };

  const res = await client.callTool(tool, args);
  const surveyId = (tool === "tool_survey" && res.surveyId) || input.surveyId;
  const scorecard = step === "results" ? extractPriceScorecard(res.text, { surveyId, product: input.product, audience: input.audience }) : undefined;

  return {
    ...res,
    text: scorecard ? stripJson(res.text) : res.text,
    // Only the surveys agent threads the study conversation.
    conversationId: tool === "tool_survey" ? (res.conversationId ?? input.conversationId) : input.conversationId,
    surveyId,
    step,
    tool,
    brief,
    mode: client.mode,
    scorecard,
    audienceNote: step === "audience" ? res.text.split("\n")[0] : input.audienceNote,
  };
}
