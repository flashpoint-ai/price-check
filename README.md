# Price Check

**Know where your price stands before you put it on the page.**

**[Try the live demo](https://price-check-gold.vercel.app)** (made-up data, no keys, no spend)

## The problem

You have to put a number on the pricing page, and it's mostly a guess. You look at two competitors, pick something in between, and ship it. Too high and people leave without telling you why. Too low and you never find out, because nobody complains about a price that's too good.

## A better way

You know what your rivals charge, with a link to each price. You know which of your tiers looks cheap and which looks expensive next to them. And before launch, the people you want to sell to have told you what they'd pay and why.

## How Price Check gets you there

1. **See what rivals charge.** Claude reads their pricing pages and links every price. The range, the middle and where your tiers sit are plain math, not Claude's opinion.
2. **Get a price survey, written for you.** It asks the four standard price questions (Van Westendorp), which tier people would pick, and why.
3. **Ask buyers.** AI personas take the survey first, as a dry run. Then you get a quote to ask real people. You approve it before anything is spent on them.

## Example output

**Rivals' prices, from a real run.** On December 22, 2026 we ran the first step on "Tally", a made-up budgeting app with tiers at $8, $12 and $15 a month. The rivals and their prices are real. Four of the monthly prices it found:

| Rival plan | Per month | Source |
| --- | --- | --- |
| PocketGuard Plus | $12.99 | [Pricing page](https://pocketguard.com/pricing/) |
| YNAB | $14.99 | [Pricing page](https://www.ynab.com/pricing) |
| Rocket Money Premium+ | $15.00 | [Help page](https://help.rocketmoney.com/en/articles/2217739-how-much-does-rocket-money-cost) |
| EveryDollar Premium | $17.99 | [Pricing page](https://www.ramseysolutions.com/money/everydollar/premium) |

It also spotted that four rivals include bank connections in the cheapest plan it listed, while Tally holds them back until the $12 tier. Prices change, so check the page before you rely on one.

**The price scorecard, with made-up answers.** This is the demo. No real buyers were asked.

![Demo scorecard for a made-up app: the range people accept and where each tier lands](docs/screenshot.png)

## Next steps

### What works now, and what needs a key

| | What you get | What you need |
| --- | --- | --- |
| **Now** | A demo with a made-up app, start to finish | Nothing |
| **Paste one key** | Your rivals' published prices with links, where each of your tiers sits, and a price survey ready to run | A [Claude API key](https://platform.claude.com) |
| **Ask people** | The price range people accept, the tier they pick, and why | A [Flashpoint](https://docs.flashpoint.ai) wallet with a little USDC, and `FLASHPOINT_MODE=live`. About 2.15 USDC a run. Real buyers cost extra, at a price you approve first |

Copy `.env.example` to `.env.local`, paste your key after `ANTHROPIC_API_KEY=`, run `npm run dev` and click **Check my prices**. A pasted key works on your own computer. On a public URL like Vercel you turn it on yourself, because anyone with the link could use it.

### Run it on your computer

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

### Ask real people

The full check costs about 2.15 USDC in Flashpoint calls. Real buyers cost extra, at a price you approve first.

<!-- tagline:start (edit docs/tagline.md in flashpoint-ai/mcp-examples) -->
**[Flashpoint MCP](https://docs.flashpoint.ai):** Survey real people from any AI agent, and pay per call in USDC.

```bash
claude mcp add --transport http flashpoint https://api.flashpoint.ai/mcp
```
<!-- tagline:end -->

### Deploy in one click

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fflashpoint-ai%2Fprice-check&project-name=price-check&repository-name=price-check)

1. Click **Deploy with Vercel**.
2. Pick a name and click **Deploy**. You don't need to set any variables.
3. Open your new URL and click **Run the whole demo**.

---

## What you get

| Question | What you get |
| --- | --- |
| What price range will people accept? | The range where few people call it too cheap or too expensive, the optimal price, and the "normal" price in people's heads, on one chart. |
| Which tier would they pick? | First choice % and would-buy % for each tier, side by side. |
| Does it change by group? | The best price for each group, for example couples vs people who manage money alone. |
| Why would they pay, or not? | Open-ended answers grouped into themes for and against, each with a quote. |
| What should change on the page? | 2 to 4 concrete edits to the pricing page. |
| Can other tools use it? | The scorecard as JSON at `GET /api/feed`. |

Synthetic results are a fast early read. Confirm the price with real buyers before launch (step 6 gets you a quote).

## How each step works

| Step | What happens | Tool | Live cost (USDC) |
| --- | --- | --- | --- |
| 1. See what rivals charge | Claude reads rivals' pricing pages and links each price. The range, the middle and where your tiers sit are plain math in `lib/market.ts`, not Claude's opinion. | Claude with web search | None. Billed to your Claude account |
| 2. Size up the buyers | Who the target buyers are and roughly how many | `demographics` | 0.05 |
| 3. Draft the price survey | The four standard price questions (Van Westendorp), a pick-a-tier question, would-buy per tier and an open "why". Draft only. | `tool_survey` | 0.50 |
| 4. Early read | AI personas matching your audience take the survey in minutes | `panel` | up to 0.60 |
| 5. Price scorecard | Range, tiers, groups, reasons and page tips as JSON | `tool_survey` | 0.50 |
| 6. Confirm with real buyers | Quote to field the same survey with real people. Quote only. | `tool_survey` | 0.50 |

About **2.15 USDC** for a full live run, before any real-panel spend. Prices are the public per-call prices for wallet agents in [llms.txt](https://flashpoint.ai/llms.txt). Every brief the app sends is shown under **Agent reply > Brief sent to Flashpoint**, so you can copy the prompts into your own agent.

The app works out the price range from the curves itself (`lib/pricing.ts`), so the chart and the numbers always agree, even if the agent's own summary is a little off.

## Environment variables

None are needed for demo mode. See `.env.example` for the full list.

| Variable | What it does |
| --- | --- |
| `ANTHROPIC_API_KEY` | Your Claude key. Pasting it is enough on your own computer. |
| `CLAUDE_MODE` | Leave it empty on your computer. `live` turns Claude on for a Vercel deployment. `mock` keeps the demo even with a key. |
| `MAX_WEB_SEARCHES` | Cap on web searches, and on page reads, for each run. Default 8. |
| `CLAUDE_MODEL`, `CLAUDE_EFFORT` | Defaults `claude-opus-5-6` and `medium`. |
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
