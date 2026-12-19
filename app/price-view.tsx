"use client";

import { useState, type CSSProperties } from "react";
import { money, type PriceScorecard, type CurvePoint } from "@/lib/pricing";

const SERIES: { key: keyof Omit<CurvePoint, "price">; label: string; color: string; dash?: string }[] = [
  { key: "tooCheap", label: "Too cheap", color: "#8a8a93", dash: "5 4" },
  { key: "cheap", label: "A bargain", color: "#1f7a4d" },
  { key: "expensive", label: "Getting expensive", color: "#ff5a1f" },
  { key: "tooExpensive", label: "Too expensive", color: "#b42318", dash: "5 4" },
];

/** The four price curves, with the acceptable range shaded and the tiers marked. */
function PriceChart({ s }: { s: PriceScorecard }) {
  const W = 720;
  const H = 300;
  const pad = { l: 44, r: 16, t: 16, b: 40 };
  const pts = [...s.curves].sort((a, b) => a.price - b.price);
  if (pts.length < 2) return null;
  const minP = pts[0].price;
  const maxP = pts.at(-1)!.price;
  const x = (p: number) => pad.l + ((p - minP) / (maxP - minP)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);
  const step = Math.max(1, Math.round((maxP - minP) / 8));
  const ticks: number[] = [];
  for (let p = Math.ceil(minP / step) * step; p <= maxP; p += step) ticks.push(p);

  return (
    <figure className="chart price-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Acceptable price range ${money(s.range.low)} to ${money(s.range.high)}, optimal ${money(s.range.optimal)}`}>
        <rect x={x(s.range.low)} y={pad.t} width={x(s.range.high) - x(s.range.low)} height={H - pad.t - pad.b} fill="#1f7a4d" opacity={0.08} />
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#e3e1da" />
            <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" className="axis">
              {v}%
            </text>
          </g>
        ))}
        {ticks.map((p) => (
          <text key={p} x={x(p)} y={H - pad.b + 18} textAnchor="middle" className="axis">
            {money(p, s.currency)}
          </text>
        ))}
        {SERIES.map((ser) => (
          <polyline
            key={ser.key}
            fill="none"
            stroke={ser.color}
            strokeWidth={2.5}
            strokeDasharray={ser.dash}
            points={pts.map((p) => `${x(p.price)},${y(p[ser.key])}`).join(" ")}
          />
        ))}
        <line x1={x(s.range.optimal)} x2={x(s.range.optimal)} y1={pad.t} y2={H - pad.b} stroke="#17171a" strokeWidth={1.5} />
        <text x={x(s.range.optimal) + 6} y={pad.t + 14} className="axis strong">
          Optimal {money(s.range.optimal, s.currency)}
        </text>
        {s.tiers.map((t) => (
          <g key={t.id}>
            <circle cx={x(t.price)} cy={H - pad.b} r={6} fill={t.id === s.recommendation.tierId ? "#ff5a1f" : "#fff"} stroke="#17171a" strokeWidth={1.5} />
            <text x={x(t.price)} y={H - pad.b - 12} textAnchor="middle" className="axis strong">
              {t.name}
            </text>
          </g>
        ))}
        <text x={W - pad.r} y={H - 4} textAnchor="end" className="axis">
          Price per {s.per}
        </text>
      </svg>
      <figcaption className="legend">
        {SERIES.map((ser) => (
          <span key={ser.key}>
            <svg width="22" height="8" aria-hidden>
              <line x1="0" x2="22" y1="4" y2="4" stroke={ser.color} strokeWidth="2.5" strokeDasharray={ser.dash} />
            </svg>
            {ser.label}
          </span>
        ))}
        <span>
          <span className="swatch" /> Acceptable range
        </span>
      </figcaption>
    </figure>
  );
}

/** Reasons to pay and not to pay, side by side, one level row per pair. */
function WhyBoard({ s }: { s: PriceScorecard }) {
  const yes = s.reasons.filter((r) => r.tone === "for").sort((a, b) => b.mentions - a.mentions);
  const no = s.reasons.filter((r) => r.tone === "against").sort((a, b) => b.mentions - a.mentions);
  const yesN = yes.reduce((a, r) => a + r.mentions, 0);
  const noN = no.reduce((a, r) => a + r.mentions, 0);
  const max = Math.max(...s.reasons.map((r) => r.mentions), 1);
  const yesPct = Math.round((yesN / Math.max(yesN + noN, 1)) * 100);
  const item = (r: (typeof yes)[number], side: "yes" | "no", i: number) => (
    <div className={`why-item ${side}`} key={r.theme} style={{ "--r": i + 2 } as CSSProperties}>
      <div className="why-item-head">
        <strong>{r.theme}</strong>
        <span className="why-count">{r.mentions}</span>
      </div>
      <span className="why-meter" aria-hidden>
        <span style={{ width: `${(r.mentions / max) * 100}%` }} />
      </span>
      <p className="why-quote">“{r.quote}”</p>
    </div>
  );
  return (
    <div className="feed-section">
      <p className="eyebrow">Why people say yes and no</p>
      <div className="why-board">
        <div className="why-col-head yes">
          <span className="why-big">{yesN}</span> reasons to pay
        </div>
        <div className="why-col-head no">
          <span className="why-big">{noN}</span> reasons not to
        </div>
        {yes.map((r, i) => item(r, "yes", i))}
        {no.map((r, i) => item(r, "no", i))}
      </div>
      <p className="feed-note">Numbers are how many people raised each reason. Each quote is one of them.</p>
    </div>
  );
}

export function PriceView({ s }: { s: PriceScorecard }) {
  const [copied, setCopied] = useState(false);
  const rec = s.tiers.find((t) => t.id === s.recommendation.tierId);
  const m = (v: number) => money(v, s.currency);
  const bestPick = Math.max(...s.tiers.map((t) => t.firstChoice));
  const bestBuy = Math.max(...s.tiers.map((t) => t.wouldBuy));

  return (
    <div className="feed scorecard">
      <div className="feed-head">
        <div>
          <p className="eyebrow">Price scorecard</p>
          <div className="summary">
            Charge {m(s.recommendation.price)} a {s.per}
            {rec ? ` for ${rec.name}` : ""}
          </div>
          <div className="muted">{s.recommendation.why}</div>
        </div>
        <span className={`pill ${s.source === "synthetic" ? "pill-warn" : "pill-safe"}`}>
          {s.source === "synthetic" ? `Early read: ${s.n} synthetic buyers` : `${s.n} real buyers`}
        </span>
      </div>

      <div className="kpis">
        <div>
          <div className="kpi-value">
            {m(s.range.low)} to {m(s.range.high)}
          </div>
          <div className="kpi-label">Acceptable range</div>
        </div>
        <div>
          <div className="kpi-value">{m(s.range.optimal)}</div>
          <div className="kpi-label">Optimal price</div>
        </div>
        <div>
          <div className="kpi-value">{m(s.range.indifference)}</div>
          <div className="kpi-label">The &quot;normal&quot; price in people&apos;s heads</div>
        </div>
      </div>

      <div className="feed-section">
        <p className="eyebrow">Where each price lands</p>
        <PriceChart s={s} />
        <p className="feed-note">
          Each line is the share of people who&apos;d call that price too cheap, a bargain, expensive or too expensive. The shaded band is where few people reject it either way.
        </p>
      </div>

      <div className="feed-section">
        <p className="eyebrow">The tiers</p>
        <div className="concept-cols">
          {s.tiers.map((t) => (
            <div className={`concept-col${t.id === s.recommendation.tierId ? " winner" : ""}`} key={t.id}>
              <div className="concept-col-head">
                <strong>
                  {t.name}, {m(t.price)}
                </strong>
                {t.id === s.recommendation.tierId && <span className="pill pill-done">Recommended</span>}
                {t.fit && t.fit !== "inside" && <span className="pill pill-warn">{t.fit === "above" ? "Above the range" : "Below the range"}</span>}
              </div>
              <div className={`bar-row compact${t.firstChoice === bestPick ? " top" : ""}`}>
                <span className="bar-label">Pick it first</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: `${t.firstChoice}%` }} />
                </span>
                <span className="bar-value">{t.firstChoice}%</span>
              </div>
              <div className={`bar-row compact${t.wouldBuy === bestBuy ? " top" : ""}`}>
                <span className="bar-label">Would buy at this price</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: `${t.wouldBuy}%` }} />
                </span>
                <span className="bar-value">{t.wouldBuy}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {s.segments.length > 0 && (
        <div className="feed-section">
          <p className="eyebrow">Best price by group</p>
          <div className="table-wrap">
            <table className="mini">
              <thead>
                <tr>
                  <th>Group</th>
                  <th>n</th>
                  <th>Best price</th>
                  <th>Why</th>
                </tr>
              </thead>
              <tbody>
                {s.segments.map((g) => (
                  <tr key={g.segment}>
                    <td>{g.segment}</td>
                    <td>{g.n}</td>
                    <td>
                      <strong>{m(g.bestPrice)}</strong>
                      {g.bestPrice !== s.recommendation.price && <span className="tag">differs</span>}
                    </td>
                    <td>{g.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {s.reasons.length > 0 && <WhyBoard s={s} />}

      {s.pageTips.length > 0 && (
        <div className="recap">
          <div className="step-head">
            <p className="eyebrow">Change on the pricing page</p>
            <button
              className="ghost small"
              onClick={() => {
                navigator.clipboard.writeText(JSON.stringify(s, null, 2));
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? "Copied" : "Copy JSON"}
            </button>
          </div>
          <ul className="tips">
            {s.pageTips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {s.caveats.length > 0 && (
        <p className="feed-note">
          <em>Keep in mind:</em> {s.caveats.join(" ")}
        </p>
      )}
    </div>
  );
}
