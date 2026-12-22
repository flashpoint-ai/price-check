# Price Check

**Live demo:** [price-check-gold.vercel.app](https://price-check-gold.vercel.app) (demo mode, made-up data, no spend)

<!-- tagline:start (edit docs/tagline.md in flashpoint-ai/mcp-examples) -->
**[Flashpoint MCP](https://docs.flashpoint.ai):** Survey real people from any AI agent, and pay per call in USDC.

```bash
claude mcp add --transport http flashpoint https://api.flashpoint.ai/mcp
```
<!-- tagline:end -->

**Test your prices with the people you want to sell to, before you put them on the page.** An agent drafts a short price survey, runs it with buyers who match your audience, and tells you the price range they accept, the tier they'd pick, and why, all through the [Flashpoint MCP](https://docs.flashpoint.ai).

It opens in **demo mode**: made-up data, no wallet, no network calls, no spend. You can deploy it and click through the whole flow in about a minute.

![A price scorecard for a made-up app: the range people accept and where each tier lands](docs/screenshot.png)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fflashpoint-ai%2Fprice-check&project-name=price-check&repository-name=price-check)

> Demo data uses a fictional budgeting app, "Tally", with three tiers at $8, $12 and $15 a month. None of it is a real company or product.

---

## Deploy in one click

1. Click **Deploy with Vercel** above.
2. Pick a name and click **Deploy**. You don't need to set any variables.
3. Open your new URL and click **Run the whole demo**.


## Run it on your computer

You need Node.js 20 or newer.

```bash
git clone https://github.com/flashpoint-ai/price-check.git
cd price-check
npm install
npm run dev
```

Open http://localhost:3000 and click **Run the whole demo**.

To check the whole flow from the command line (demo mode, no spend):

```bash
npm test
```

## What you get

| Question | What you get |
| --- | --- |
| What price range will people accept? | The range where few people call it too cheap or too expensive, the optimal price, and the "normal" price in people's heads, on one chart. |
| Which tier would they pick? | First choice % and would-buy % for each tier, side by side. |
| Does it change by group? | The best price for each group, for example couples vs people who manage money alone. |
| Why would they pay, or not? | Open-ended answers grouped into themes for and against, each with a quote. |
| What should change on the page? | 2 to 4 concrete edits to the pricing page. |
| Can other tools use it? | The scorecard as JSON at `GET /api/feed`. |

Synthetic results are a fast early read. Confirm the price with real buyers before launch (step 5 gets you a quote).

## How each step maps to an MCP tool

| Step | What happens | MCP tool | Live cost (USDC) |
| --- | --- | --- | --- |
| 1. Size up the buyers | Who the target buyers are and roughly how many | `demographics` | 0.05 |
| 2. Draft the price survey | The four standard price questions (Van Westendorp), a pick-a-tier question, would-buy per tier and an open "why". Draft only. | `tool_survey` | 0.50 |
| 3. Early read | AI personas matching your audience take the survey in minutes | `panel` | up to 0.60 |
| 4. Price scorecard | Range, tiers, groups, reasons and page tips as JSON | `tool_survey` | 0.50 |
| 5. Confirm with real buyers | Quote to field the same survey with real people. Quote only. | `tool_survey` | 0.50 |

About **2.15 USDC** for a full live run, before any real-panel spend. Prices are the public per-call prices for wallet agents in [llms.txt](https://flashpoint.ai/llms.txt). Every brief the app sends is shown under **Agent reply > Brief sent to Flashpoint**, so you can copy the prompts into your own agent.

The app works out the price range from the curves itself (`lib/pricing.ts`), so the chart and the numbers always agree, even if the agent's own summary is a little off.

## Environment variables

None are needed for demo mode. See `.env.example` for the full list.

| Variable | What it does |
| --- | --- |
| `FLASHPOINT_MODE` | `mock` (default) or `live` |
| `WALLET_PRIVATE_KEY` | Live mode only. A test wallet with a little USDC on Base. |
| `MAX_USDC_PER_CALL`, `MAX_USDC_PER_SESSION` | Spend caps for live mode. Defaults 1 and 5. |
| `FEED_TOKEN`, `FEED_SURVEY_ID`, `FEED_CONVERSATION_ID` | Turn on the live JSON feed. |

## Go live safely

1. Create a fresh wallet just for this app and put a small amount of USDC on Base in it.
2. In Vercel, open **Settings > Environment Variables** and add `FLASHPOINT_MODE` = `live`, `WALLET_PRIVATE_KEY` (mark it sensitive), and the two spend caps.
3. Redeploy.

The app signs in with the wallet and pays per call with [x402](https://docs.flashpoint.ai/authentication). It stops when a cap is reached. It never confirms a quote or recruits real people for you: that needs your go-ahead inside Flashpoint.

**Protect a live deployment.** Anyone who can open the URL can spend from the wallet up to your caps. Turn on Vercel's Deployment Protection, or keep live mode on your own computer.

## Make it yours

- **Your product and tiers:** change them in the app, or set new defaults in `data/sample.ts`.
- **One product, several prices:** enter the same tier name at 2 to 4 prices to test price points instead of tiers.
- **Your look:** CSS variables are at the top of `app/globals.css`.

## The JSON feed

| Endpoint | Returns |
| --- | --- |
| `GET /api/feed` | The latest price scorecard as chart-ready JSON. Shape: `lib/pricing.ts`. |
| `POST /api/study/<step>` | Runs one step (`audience`, `design`, `synthetic`, `results`, `real`). |

In live mode, call the feed with `Authorization: Bearer <FEED_TOKEN>`. Each call is a paid `tool_survey` read.

## Project layout

```
app/
  page.tsx            the one-page UI
  price-view.tsx      the scorecard and price chart
  api/study/[step]/   runs one step of the flow
  api/feed/           the scorecard as JSON
lib/
  flashpoint.ts       MCP client: mock mode, or live with wallet sign-in + x402 and spend caps
  study.ts            the prompt for each step
  pricing.ts          scorecard JSON shape, parser and price range math
  mock.ts             demo answers (made-up data)
data/sample.ts        sample product and tiers
scripts/self-test.ts  runs the full flow in demo mode (npm test)
```

## Known gaps

- The exact argument names for `demographics` (`location`, `query`) and `panel` (`action: "synth_create_and_run"`, `name`, `num_respondents`, `research_objective`, `survey_id`; the action was called `synth_create_and_run` before Dec 2026) come from the docs, not a live run yet. Check the MCP's `tools/list` before your first live run.
- Prices are in USD. Other currencies work in the prompts but the demo data is USD only.

Issues and pull requests are welcome.

## License

[MIT](LICENSE)

## More examples

This app is one of the [Flashpoint MCP examples](https://github.com/flashpoint-ai/mcp-examples). See that repo for the full list and the guide to using the Flashpoint MCP.
