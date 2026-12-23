"use client";

import { useEffect, useRef, useState } from "react";
import { SAMPLE, type Tier } from "@/data/sample";
import type { StepResult, PriceStep } from "@/lib/study";
import type { PriceScorecard } from "@/lib/pricing";
import type { MarketRead } from "@/lib/market";
import { Handoff } from "./handoff";
import { MarketView } from "./market-view";
import { PriceView } from "./price-view";
import { Credits, FlashpointMark } from "./credits";

type RunState = { conversationId?: string; surveyId?: string; audienceNote?: string; market?: MarketRead };
type Config = { mode: "mock" | "live"; claudeMode: "mock" | "live"; maxPerSession: number };

const STEPS: { id: PriceStep; title: string; button: string; help: string; tool: string; safety: string }[] = [
  { id: "market", title: "See what rivals charge", button: "Find prices", tool: "claude", help: "Claude reads rivals' pricing pages and links each price. Then you see where your tiers sit. Works with just a Claude key.", safety: "No survey" },
  { id: "audience", title: "Size up the buyers", button: "Look up", tool: "demographics", help: "Who your target buyers are and roughly how many there are.", safety: "Read only" },
  { id: "design", title: "Draft the price survey", button: "Draft survey", tool: "tool_survey", help: "The four standard price questions, a pick-a-tier question and an open \"why\". Nothing is sent.", safety: "Draft only" },
  { id: "synthetic", title: "Early read from synthetic buyers", button: "Run synthetic", tool: "panel", help: "AI personas built to match your buyers answer in minutes. Good for a fast read and fixing the survey.", safety: "No real people" },
  { id: "results", title: "Get the price scorecard", button: "Get scorecard", tool: "tool_survey", help: "Acceptable range, best price, the tier people pick, and why, with quotes.", safety: "Read only" },
  { id: "real", title: "Confirm with real buyers", button: "Get quote", tool: "tool_survey", help: "Real people take the same survey so you can set the price on real answers. Quote only.", safety: "Quote only" },
];

function summarize(text: string): string {
  const lines = text.split("\n").map((l) => l.trim().replace(/^[-*\d.)\s]+(?=\S)/, "")).filter((l) => l && !/^\(demo/i.test(l));
  let line = lines[0] ?? "";
  if (line.endsWith(":") && lines[1]) line = `${line} ${lines[1]}`;
  return line.length > 170 ? `${line.slice(0, 167)}...` : line;
}

export default function Home() {
  const [config, setConfig] = useState<Config | null>(null);
  const [product, setProduct] = useState(SAMPLE.product);
  const [pitch, setPitch] = useState(SAMPLE.pitch);
  const [audience, setAudience] = useState(SAMPLE.audience);
  const [per, setPer] = useState(SAMPLE.per);
  const [pageCopy, setPageCopy] = useState(SAMPLE.pageCopy ?? "");
  const [tiers, setTiers] = useState<Tier[]>(SAMPLE.tiers);
  const [syntheticSize, setSyntheticSize] = useState(150);
  const [state, setState] = useState<RunState>({});
  const [scorecard, setScorecard] = useState<PriceScorecard>();
  const [results, setResults] = useState<Partial<Record<PriceStep, StepResult>>>({});
  const [busy, setBusy] = useState<PriceStep | null>(null);
  const [runningAll, setRunningAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scoreRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const sec0Ref = useRef<HTMLElement>(null);
  const sec1Ref = useRef<HTMLElement>(null);
  const sec2Ref = useRef<HTMLElement>(null);
  // Scroll below the sticky bar. (window.scrollTo, not scrollIntoView, so it also behaves inside an iframe.)
  const jump = (el: HTMLElement | null) => {
    if (!el) return;
    const offset = (barRef.current?.offsetHeight ?? 0) + 24;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: "auto" });
  };

  useEffect(() => {
    fetch("/api/config").then((r) => r.json()).then(setConfig).catch(() => {});
  }, []);

  useEffect(() => {
    if (scorecard) jump(scoreRef.current);
  }, [scorecard]);

  const reset = () => {
    setResults({});
    setState({});
    setScorecard(undefined);
    setError(null);
  };

  const updateTier = (i: number, patch: Partial<Tier>) => {
    setTiers((ts) => ts.map((t, j) => (j === i ? { ...t, ...patch } : t)));
    reset();
  };

  const doneIdx = STEPS.reduce((acc, s, i) => (results[s.id] ? i : acc), -1);
  const nextIdx = Math.min(doneIdx + 1, STEPS.length - 1);

  const mode = config?.mode ?? "mock";
  const claudeLive = config?.claudeMode === "live";
  const keyOnly = claudeLive && mode === "mock";

  async function run(step: PriceStep, current: RunState = state): Promise<RunState | null> {
    setBusy(step);
    setError(null);
    try {
      const res = await fetch(`/api/study/${step}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ product, pitch, audience, per, currency: "USD", pageCopy, tiers, syntheticSize, ...current }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      const r = body as StepResult;
      setResults((prev) => ({ ...prev, [step]: r }));
      if (r.scorecard) setScorecard(r.scorecard);
      const next = {
        conversationId: r.conversationId ?? current.conversationId,
        surveyId: r.surveyId ?? current.surveyId,
        audienceNote: r.audienceNote ?? current.audienceNote,
        market: r.market ?? current.market,
      };
      setState(next);
      return next;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function runAll() {
    reset();
    setRunningAll(true);
    let current: RunState = {};
    // With a Claude key and no Flashpoint wallet: rivals' prices, then the survey prompt to copy.
    for (const s of keyOnly ? STEPS.filter((x) => x.id === "market" || x.id === "design") : STEPS) {
      const next = await run(s.id, current);
      if (!next) break;
      current = next;
    }
    setRunningAll(false);
  }


  return (
    <main>
      <nav className="kit-bar" ref={barRef}>
        <div className="kit-brand">
          <FlashpointMark />
          Price Check
        </div>
        <ol className="kit-jump" aria-label="Jump to a section">
          <li>
            <button onClick={() => jump(sec0Ref.current)}>Product</button>
          </li>
          <li>
            <button onClick={() => jump(sec1Ref.current)}>Prices</button>
          </li>
          <li>
            <button onClick={() => jump(sec2Ref.current)}>Test</button>
          </li>
          <li className={scorecard ? "done" : ""}>
            <button onClick={() => jump(scoreRef.current)} disabled={!scorecard}>
              Results
            </button>
          </li>
        </ol>
        <span className={`kit-mode${mode === "live" || claudeLive ? " live" : ""}`}>
          {mode === "live" ? (
            `Live, cap ${config?.maxPerSession} USDC`
          ) : claudeLive ? (
            "Live: Claude"
          ) : (
            <>
              Demo<span className="kit-long">: made-up data</span>, no spend
            </>
          )}
        </span>
      </nav>

      <header className="card hero">
        <div>
          <h1>Price Check</h1>
          <p className="tagline">Test your prices with the people you want to sell to, before you put them on the page.</p>
        </div>
        <div className="header-actions">
          <button onClick={runAll} disabled={!!busy || !config}>
            {runningAll ? "Running..." : claudeLive ? "Check my prices" : "Run the whole demo"}
          </button>
        </div>
      </header>

      <section className="card" ref={sec0Ref}>
        <h2>The product</h2>
        {config && !claudeLive && mode === "mock" && (product !== SAMPLE.product || pitch !== SAMPLE.pitch) && (
          <p className="hint">
            The demo only knows Tally, a made-up app. To check your own product, add <code>ANTHROPIC_API_KEY</code> to <code>.env.local</code> and restart.
          </p>
        )}
        <div className="grid tight">
          <label>
            Product
            <input value={product} onChange={(e) => (setProduct(e.target.value), reset())} />
          </label>
          <label>
            Price is per
            <input value={per} placeholder="month, year, one-time" onChange={(e) => (setPer(e.target.value), reset())} />
          </label>
        </div>
        <label>
          What it does
          <textarea rows={2} value={pitch} onChange={(e) => (setPitch(e.target.value), reset())} />
        </label>
        <label>
          Who buys it?
          <textarea rows={2} value={audience} onChange={(e) => (setAudience(e.target.value), reset())} />
        </label>
        <label>
          Pricing page copy (optional)
          <input value={pageCopy} onChange={(e) => (setPageCopy(e.target.value), reset())} />
        </label>
      </section>

      <section className="card" ref={sec1Ref}>
        <div className="step-head">
          <h2>The prices</h2>
          {tiers.length < 4 && (
            <button
              className="ghost small"
              onClick={() => {
                setTiers([...tiers, { id: `tier${tiers.length + 1}`, name: `Tier ${tiers.length + 1}`, price: (tiers.at(-1)?.price ?? 10) + 5, includes: "" }]);
                reset();
              }}
            >
              Add tier
            </button>
          )}
        </div>
        <p className="hint">1 to 4 tiers, or the same product at different prices. People see them side by side.</p>
        <div className="concept-edit">
          {tiers.map((t, i) => (
            <div className="concept-card tier-card" key={t.id}>
              <div className="tier-row">
                <label>
                  Tier
                  <input value={t.name} onChange={(e) => updateTier(i, { name: e.target.value })} />
                </label>
                <label>
                  Price ($)
                  <input type="number" min={0} step={0.5} value={t.price} onChange={(e) => updateTier(i, { price: Number(e.target.value) })} />
                </label>
              </div>
              <label>
                What it includes
                <textarea rows={2} value={t.includes} placeholder="What this tier includes" onChange={(e) => updateTier(i, { includes: e.target.value })} />
              </label>
              {tiers.length > 1 && (
                <button
                  className="link-btn"
                  onClick={() => {
                    setTiers(tiers.filter((_, j) => j !== i));
                    reset();
                  }}
                >
                  Remove tier
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="card" ref={sec2Ref}>
        <div className="step-head">
          <h2>Test</h2>
          <label className="inline">
            Synthetic buyers
            <input type="number" min={20} max={200} value={syntheticSize} onChange={(e) => setSyntheticSize(Math.max(20, Math.min(200, Number(e.target.value) || 150)))} />
          </label>
        </div>
        {error && <p className="error">{error}</p>}
        <ol className="steps">
          {STEPS.map((s, i) => {
            const r = results[s.id];
            const isNext = !r && (keyOnly && s.id === "design" ? !!results.market : i === nextIdx);
            const blocked = i > 2 && !state.conversationId;
            // Without Flashpoint, the later steps would only show made-up buyers.
            if (keyOnly && s.id !== "market" && s.id !== "design") return null;
            return (
              <li key={s.id} className={r ? "done" : isNext ? "next" : ""}>
                <div className="step-head">
                  <div>
                    <div className="step-title">
                      <strong>{s.title}</strong>
                      <span className="pill pill-safe">{s.safety}</span>
                      <code className="tool">{s.tool}</code>
                    </div>
                    {r ? <p className="step-summary">{summarize(r.text)}</p> : <p className="step-help">{s.help}</p>}
                  </div>
                  <button className={isNext ? "" : "ghost"} disabled={!!busy || blocked} onClick={() => run(s.id)}>
                    {busy === s.id ? "Working..." : r ? "Run again" : s.button}
                  </button>
                </div>
                {r?.market && <MarketView m={r.market} />}
                {r?.handoff && <Handoff prompt={r.handoff} />}
                {r && !r.handoff && (
                  <details>
                    <summary>{r.usage ? "Prompt and usage" : "Agent reply"}{r.mode === "live" && r.usage ? `, ${r.usage.searches} search${r.usage.searches === 1 ? "" : "es"}, ${Math.round(r.usage.inputTokens / 1000)}K tokens in` : r.mode === "live" ? `, ${r.costUsdc.toFixed(2)} USDC` : ""}</summary>
                    <pre>{r.text}</pre>
                    <details>
                      <summary>{r.usage ? "Prompt sent to Claude" : "Brief sent to Flashpoint"}</summary>
                      <pre className="brief">{r.brief}</pre>
                    </details>
                  </details>
                )}
                {s.id === "results" && scorecard && (
                  <div ref={scoreRef}>
                    <PriceView s={scorecard} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="card closing">
      <footer>
        Built on the <a href="https://docs.flashpoint.ai">Flashpoint MCP</a>. Demo mode uses made-up data and makes no calls. Live mode never confirms a quote or recruits real
        people for you.
        <Credits repo="price-check" />
      </footer>
      </section>
    </main>
  );
}
