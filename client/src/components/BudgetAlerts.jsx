import React, { useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { CATS } from "../utils/categories";
import { fmt, load, r2, save, todayStr } from "../utils/helpers";

const LEVELS = [70, 80, 90, 100];

export default function BudgetAlerts({ items, budget, goBudget }) {
  const { user } = useAuth();
  const key = `kharcha_alert_level_${user?.id || "guest"}`;
  const [level, setLevel] = useState(() => {
    const saved = Number(load(key, 80));
    return LEVELS.includes(saved) ? saved : 80;
  });

  const month = todayStr().slice(0, 7);
  const info = useMemo(() => {
    const limit = Number(budget?.overall) || 0;
    const monthItems = items.filter((e) => e.date.startsWith(month));
    const spent = r2(monthItems.reduce((s, e) => s + e.amount, 0));
    const used = limit > 0 ? Math.round((spent / limit) * 100) : 0;
    const now = new Date();
    const day = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const projected = day > 0 ? r2((spent / day) * daysInMonth) : 0;
    const categories = CATS.map((c) => ({
      ...c,
      limit: Number(budget?.categories?.[c.n]) || 0,
      spent: r2(monthItems.filter((e) => e.category === c.n).reduce((s, e) => s + e.amount, 0)),
    })).filter((c) => c.limit > 0 && (c.spent / c.limit) * 100 >= level);
    return { limit, spent, used, projected, categories, remaining: r2(limit - spent) };
  }, [items, budget, month, level]);

  const changeLevel = (next) => { setLevel(next); save(key, next); };

  if (!info.limit) {
    return (
      <div className="ex-alert-summary">
        <div className="ex-between"><b>🔔 Budget alerts</b><small>Off</small></div>
        <p>Set a monthly budget and Kharcha will warn you before you run out.</p>
        <button className="ex-btn plain" onClick={goBudget}>Set a budget ›</button>
      </div>
    );
  }

  const over = info.spent > info.limit;
  const near = !over && info.used >= level;

  return (
    <div className="ex-alert-summary">
      <div className="ex-between">
        <b>🔔 Budget alerts</b>
        <small>Alert at {level}%</small>
      </div>
      <div className="ex-alert-levels" role="group" aria-label="Budget alert threshold">
        {LEVELS.map((n) => (
          <button key={n} className={level === n ? "on" : ""} onClick={() => changeLevel(n)}>{n}%</button>
        ))}
      </div>
      {over ? (
        <div className="ex-alert">🚨 Over budget by {fmt(info.spent - info.limit)}. Stop spending or raise your limit.</div>
      ) : near ? (
        <div className="ex-alert warn">⚠️ You have used {info.used}% of this month's budget. {fmt(info.remaining)} left.</div>
      ) : (
        <div className="ex-alert ok">✅ On track — {info.used}% used, {fmt(info.remaining)} left this month.</div>
      )}
      {info.projected > info.limit && (
        <div className="ex-alert warn">📈 At this pace you will spend {fmt(info.projected)} by month end.</div>
      )}
      {info.categories.length > 0 && (
        <div className="ex-alert warn">
          Categories near their limit: {info.categories.map((c) => `${c.i} ${c.n}`).join(", ")}.
        </div>
      )}
    </div>
  );
}
