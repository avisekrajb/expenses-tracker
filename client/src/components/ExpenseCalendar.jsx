import React, { useMemo, useState } from "react";
import { catOf } from "../utils/categories";
import { fmt, pad, r2, todayStr } from "../utils/helpers";

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function ExpenseCalendar({ items }) {
  const now = new Date();
  const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [selected, setSelected] = useState(todayStr());

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthKey = `${year}-${pad(month + 1)}`;
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const byDate = useMemo(() => {
    const map = {};
    items.filter((e) => e.date.startsWith(monthKey)).forEach((e) => {
      (map[e.date] ||= []).push(e);
    });
    return map;
  }, [items, monthKey]);

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(`${monthKey}-${pad(d)}`);
  const selectedItems = byDate[selected] || [];
  const selectedTotal = r2(selectedItems.reduce((s, e) => s + e.amount, 0));

  return (
    <div className="ex-card ex-cal">
      <div className="ex-between ex-cal-head">
        <button className="ex-cal-nav" onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label="Previous month">‹</button>
        <b>{cursor.toLocaleString("en", { month: "long", year: "numeric" })}</b>
        <button className="ex-cal-nav" onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label="Next month">›</button>
      </div>
      <div className="ex-cal-week">{WEEK.map((d) => <small key={d}>{d}</small>)}</div>
      <div className="ex-cal-grid">
        {cells.map((date, i) => {
          if (!date) return <span key={`e-${i}`} className="ex-cal-cell empty" />;
          const dayItems = byDate[date] || [];
          const total = dayItems.reduce((s, e) => s + e.amount, 0);
          return (
            <button key={date} className={"ex-cal-cell" + (selected === date ? " on" : "") + (date === todayStr() ? " today" : "")}
              onClick={() => setSelected(date)}>
              <b>{Number(date.slice(8, 10))}</b>
              {total > 0 && <small>{Math.round(total)}</small>}
            </button>
          );
        })}
      </div>
      <div className="ex-cal-detail">
        <div className="ex-between">
          <b>{selected === todayStr() ? "Today" : new Date(selected + "T00:00").toDateString()}</b>
          <small>{selectedItems.length} item{selectedItems.length === 1 ? "" : "s"} · {fmt(selectedTotal)}</small>
        </div>
        {selectedItems.length ? selectedItems.map((e) => {
          const c = catOf(e.category);
          return (
            <div key={e.id} className="ex-cal-row">
              <span>{c.i} {e.category}</span>
              <b>{fmt(e.amount)}</b>
            </div>
          );
        }) : <small className="ex-muted">No expenses on this day.</small>}
      </div>
    </div>
  );
}
