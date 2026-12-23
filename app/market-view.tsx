import type { MarketRead } from "@/lib/market";
import { money } from "@/lib/pricing";

/** Where your prices sit among the prices rivals publish. */
export function MarketView({ m }: { m: MarketRead }) {
  const cash = (v: number) => money(v, m.currency);
  return (
    <div className="feed market">
      <div className="feed-head">
        <div>
          <span className="tag">{m.source === "demo" ? "Demo: made-up rivals" : "Published prices, found by Claude"}</span>
          <p className="summary">
            Rivals charge {cash(m.low)} to {cash(m.high)} per {m.per}. The middle is {cash(m.middle)}.
          </p>
        </div>
      </div>

      <div className="feed-section">
        <p className="eyebrow">Where your prices sit</p>
        <ul className="market-tiers">
          {m.tiers.map((t) => (
            <li key={t.id}>
              <strong>
                {t.name}, {cash(t.price)}
              </strong>
              <span>{t.note}</span>
              <span className="muted">
                {t.cheaperPlans} of {t.totalPlans} rival plans cost less. Closest: {t.nearest.rival} {t.nearest.plan}, {cash(t.nearest.price)}.
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="feed-section">
        <p className="eyebrow">What rivals charge</p>
        <div className="table-scroll">
          <table className="market-table">
            <thead>
              <tr>
                <th scope="col">Rival plan</th>
                <th scope="col">Per {m.per}</th>
                <th scope="col">Listed as</th>
                <th scope="col">Includes</th>
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
              {m.plans.map((p, i) => (
                <tr key={i}>
                  <th scope="row">
                    {p.rival} {p.plan}
                  </th>
                  <td>{cash(p.price)}</td>
                  <td>{p.listed}</td>
                  <td>{p.includes}</td>
                  <td>
                    {m.source === "demo" ? (
                      "Made up"
                    ) : (
                      <a href={p.url} target="_blank" rel="noreferrer">
                        {!p.linkSeen ? "Check this link" : p.official ? "Pricing page" : "Third-party page"}
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="feed-section why-grid">
        <div>
          <p className="eyebrow">Patterns</p>
          <ul>
            {m.patterns.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow">Only buyers can answer</p>
          <ul>
            {m.askBuyers.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
      </div>
      <p className="muted">This shows what rivals charge, not what your buyers would pay. Check a price on its page before you rely on it.</p>
    </div>
  );
}
