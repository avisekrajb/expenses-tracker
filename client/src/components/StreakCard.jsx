import React, { useMemo } from "react";
import { r2, todayStr } from "../utils/helpers";

const ymdLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function StreakCard({ items }) {
  const info = useMemo(() => {
    const totals = new Map();
    items.forEach((e) => totals.set(e.date, r2((totals.get(e.date) || 0) + Number(e.amount || 0))));
    const dayTotal = (date) => totals.get(date) || 0;

    let streak = 0;
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    // If nothing was spent today yet, keep the streak alive from yesterday.
    if (dayTotal(ymdLocal(cursor)) === 0) cursor.setDate(cursor.getDate() - 1);
    for (let i = 0; i < 365; i++) {
      const date = ymdLocal(cursor);
      if (dayTotal(date) > 0) streak += 1;
      else break;
      cursor.setDate(cursor.getDate() - 1);
    }

    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const date = ymdLocal(d);
      last7.push({ date, spent: dayTotal(date) > 0, today: date === todayStr() });
    }
    return { streak, last7, loggedToday: dayTotal(todayStr()) > 0 };
  }, [items]);

  const target = 7;
  const pct = Math.min(100, Math.round((info.streak / target) * 100));

  return (
    <div className="ex-card ex-streak">
      <div className="ex-between">
        <div>
          <small>SPENDING STREAK</small>
          <h3>{info.streak} day{info.streak === 1 ? "" : "s"}</h3>
        </div>
        <div className="ex-streak-badge">{info.streak >= target ? "🔥 7+" : "🔥"}</div>
      </div>
      <div className="ex-streak-days" aria-label="Last 7 days spending streak">
        {info.last7.map((d) => (
          <span key={d.date} className={"ex-streak-dot" + (d.spent ? " on" : "") + (d.today ? " today" : "")}
            title={d.date}>{d.spent ? "✓" : "·"}</span>
        ))}
      </div>
      <div className="ex-progress"><i style={{ width: pct + "%" }} /></div>
      <small>
        {info.streak >= target
          ? "You’ve hit a 7-day streak. Keep logging expenses daily."
          : info.loggedToday
            ? `${target - info.streak} more day${target - info.streak === 1 ? "" : "s"} to reach a 7-day streak.`
            : "Log an expense today to keep your streak alive."}
      </small>
    </div>
  );
}
