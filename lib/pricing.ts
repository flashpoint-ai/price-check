import { cleanReply } from "./reply";
// The price scorecard: chart-ready JSON the agent is asked to end its results
// reply with. Any dashboard or agent can store and use it without parsing prose.
//
// The price range comes from the four standard price questions (Van Westendorp):
// at what price is it too cheap to trust, a bargain, getting expensive, too expensive.

/** One point on the price curves: % of people who gave each answer at this price. */
export type CurvePoint = {
  price: number;
  /** % who'd call it so cheap they'd doubt the quality. Falls as price rises. */
  tooCheap: number;
  /** % who'd call it a bargain. Falls as price rises. */
  cheap: number;
  /** % who'd call it getting expensive. Rises with price. */
  expensive: number;
  /** % who'd call it too expensive to consider. Rises with price. */
  tooExpensive: number;
};

export type PriceRange = {
  /** Below this, too many people doubt the quality. */
  low: number;
  /** Above this, too many people walk away. */
  high: number;
  /** Fewest people reject it as too cheap or too expensive. */
  optimal: number;
  /** As many call it cheap as call it expensive: the "normal" price in people's heads. */
  indifference: number;
};

export type TierScore = {
  id: string;
  name: string;
  price: number;
  /** % picking this tier when shown all tiers side by side. */
  firstChoice: number;
  /** % who'd definitely or probably buy this tier at this price. */
  wouldBuy: number;
  /** Where the price sits: below, inside or above the acceptable range. */
  fit?: "below" | "inside" | "above";
};

export type PriceScorecard = {
  survey_id?: string;
  updated_at: string;
  product: string;
  audience: string;
  currency: string;
  /** What one price buys, for example "month". */
  per: string;
  source: "synthetic" | "real";
  n: number;
  range: PriceRange;
  curves: CurvePoint[];
  tiers: TierScore[];
  recommendation: { tierId: string; price: number; why: string };
  /** Best price by segment, so the pricing page can speak to each group. */
  segments: { segment: string; n: number; bestPrice: number; note: string }[];
  /** Open-ended "why" answers grouped into themes, each with a quote. */
  reasons: { theme: string; mentions: number; tone: "for" | "against"; quote: string }[];
  /** Concrete changes for the pricing page. */
  pageTips: string[];
  caveats: string[];
};

export const PRICE_SCHEMA_EXAMPLE = `{
  "source": "synthetic", "n": 150, "currency": "USD", "per": "month",
  "range": { "low": 8, "high": 15, "optimal": 11.5, "indifference": 11.5 },
  "curves": [ { "price": 4, "tooCheap": 84, "cheap": 98, "expensive": 2, "tooExpensive": 0 } ],
  "tiers": [ { "id": "basic", "name": "Basic", "price": 8, "firstChoice": 38, "wouldBuy": 54 } ],
  "recommendation": { "tierId": "plus", "price": 12, "why": "One sentence with numbers." },
  "segments": [ { "segment": "Couples sharing a budget", "n": 41, "bestPrice": 12, "note": "..." } ],
  "reasons": [ { "theme": "...", "mentions": 27, "tone": "for", "quote": "..." } ],
  "pageTips": ["..."],
  "caveats": ["..."]
}`;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Where curve a crosses curve b, by straight-line steps between price points. */
function crossing(points: CurvePoint[], a: (p: CurvePoint) => number, b: (p: CurvePoint) => number): number | undefined {
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const d0 = a(p0) - b(p0);
    const d1 = a(p1) - b(p1);
    if (d0 === 0) return p0.price;
    if (Math.sign(d0) !== Math.sign(d1)) {
      const t = d0 / (d0 - d1);
      return Math.round((p0.price + t * (p1.price - p0.price)) * 100) / 100;
    }
  }
  return undefined;
}

/** The standard price range from the four curves. Undefined if the curves never cross. */
export function rangeFromCurves(curves: CurvePoint[]): PriceRange | undefined {
  const pts = [...curves].sort((x, y) => x.price - y.price);
  const low = crossing(pts, (p) => p.tooCheap, (p) => 100 - p.cheap);
  const high = crossing(pts, (p) => p.tooExpensive, (p) => 100 - p.expensive);
  const optimal = crossing(pts, (p) => p.tooCheap, (p) => p.tooExpensive);
  const indifference = crossing(pts, (p) => p.cheap, (p) => p.expensive);
  if ([low, high, optimal, indifference].some((v) => v === undefined)) return undefined;
  return { low: low!, high: high!, optimal: optimal!, indifference: indifference! };
}

export const fitOf = (price: number, r: PriceRange): TierScore["fit"] => (price < r.low ? "below" : price > r.high ? "above" : "inside");

/** Pulls the last ```json block from an agent reply and checks its shape. */
export function extractPriceScorecard(text: string, extra: { surveyId?: string; product: string; audience: string }): PriceScorecard | undefined {
  text = cleanReply(text);
  const raw = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].at(-1)?.[1];
  if (!raw) return undefined;
  try {
    const j = JSON.parse(raw) as Partial<PriceScorecard>;
    if (!Array.isArray(j.tiers) || !j.tiers.length || !j.recommendation?.tierId) return undefined;
    if (!j.tiers.every((t) => t.id && isNum(t.price) && isNum(t.firstChoice) && isNum(t.wouldBuy))) return undefined;
    const curves = Array.isArray(j.curves) ? j.curves.filter((p) => [p.price, p.tooCheap, p.cheap, p.expensive, p.tooExpensive].every(isNum)) : [];
    // Prefer the range computed from the curves, so the chart and the numbers always agree.
    const range = (curves.length >= 3 && rangeFromCurves(curves)) || j.range;
    if (!range || ![range.low, range.high, range.optimal].every(isNum)) return undefined;
    return {
      survey_id: extra.surveyId,
      updated_at: new Date().toISOString(),
      product: extra.product,
      audience: extra.audience,
      currency: j.currency ?? "USD",
      per: j.per ?? "month",
      source: j.source === "real" ? "real" : "synthetic",
      n: isNum(j.n) ? j.n : 0,
      range,
      curves,
      tiers: j.tiers.map((t) => ({ ...t, fit: fitOf(t.price, range) })),
      recommendation: j.recommendation,
      segments: j.segments ?? [],
      reasons: j.reasons ?? [],
      pageTips: j.pageTips ?? [],
      caveats: j.caveats ?? [],
    };
  } catch {
    return undefined;
  }
}

export const stripJson = (text: string) => text.replace(/```json[\s\S]*?```\s*$/, "").trim();

export const money = (v: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(v);
