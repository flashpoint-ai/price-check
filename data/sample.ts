// A made-up product for the demo. Nothing here is a real company or app.
// Swap in your own product, audience and tiers.

export type Tier = {
  id: string;
  name: string;
  price: number;
  /** What this tier includes, in one line people will read. */
  includes: string;
};

export type PriceInput = {
  product: string;
  /** What it does, in a sentence or two. */
  pitch: string;
  audience: string;
  /** What one price buys: "month", "year", "one-time"... */
  per: string;
  currency: string;
  tiers: Tier[];
  /** Optional: the pricing page copy, so people react to the real wording. */
  pageCopy?: string;
};

export const SAMPLE: PriceInput = {
  product: "Tally (a made-up budgeting app)",
  pitch: "Tally sorts your spending automatically, warns you before a bill hits, and shows how much you can safely spend today.",
  audience: "US adults 22 to 40 who track their spending at least once a month and have tried a budgeting app before",
  per: "month",
  currency: "USD",
  tiers: [
    { id: "basic", name: "Basic", price: 8, includes: "Budgets, spending categories and bill alerts" },
    { id: "plus", name: "Plus", price: 12, includes: "Everything in Basic, plus bank sync and a shared budget for two" },
    { id: "premium", name: "Premium", price: 15, includes: "Everything in Plus, plus a monthly check-in with a money coach" },
  ],
  pageCopy: "Know what you can spend today. Start free for 14 days. Cancel anytime.",
};
