import React, { useEffect, useState } from "react";
import * as goalApi from "../services/goals";
import { fmt, r2, todayStr } from "../utils/helpers";

const empty = { name: "", target: "", saved: "", deadline: "", note: "" };

export default function SavingsGoals({ open, onClose, showToast }) {
  const [goals, setGoals] = useState([]);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(empty);
  const [edit, setEdit] = useState(null);

  useEffect(() => {
    if (!open) return;
    goalApi.list().then(setGoals).catch((e) => showToast?.(e.message));
  }, [open, showToast]);

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        name: form.name.trim(),
        target: Number(form.target),
        saved: Number(form.saved || 0),
        deadline: form.deadline || null,
        note: form.note.trim(),
      };
      if (edit) {
        const row = await goalApi.update(edit.id, body);
        setGoals((p) => p.map((g) => (g.id === row.id ? row : g)));
        showToast?.("Goal updated");
      } else {
        const row = await goalApi.create(body);
        setGoals((p) => [row, ...p]);
        showToast?.("Goal saved");
      }
      setForm(empty); setEdit(null);
    } catch (err) { showToast?.(err.message); }
    setBusy(false);
  };

  const startEdit = (g) => {
    setEdit(g);
    setForm({ name: g.name, target: g.target, saved: g.saved, deadline: g.deadline || "", note: g.note || "" });
  };

  const addMoney = async (g) => {
    const raw = window.prompt(`Add money to ${g.name}`, "500");
    if (raw === null) return;
    const amount = Number(raw);
    if (!(amount > 0)) return showToast?.("Enter a valid amount.");
    try {
      const row = await goalApi.update(g.id, { ...g, saved: r2(Number(g.saved) + amount) });
      setGoals((p) => p.map((x) => (x.id === row.id ? row : x)));
      showToast?.(`Added Rs ${amount} to ${g.name}`);
    } catch (err) { showToast?.(err.message); }
  };

  const del = async (id) => {
    try { await goalApi.remove(id); setGoals((p) => p.filter((g) => g.id !== id)); }
    catch (err) { showToast?.(err.message); }
  };

  const progress = (g) => {
    const target = Number(g.target) || 0;
    const saved = Number(g.saved) || 0;
    return { pct: target > 0 ? Math.min(100, (saved / target) * 100) : 0, left: r2(target - saved) };
  };

  return (
    <div className={"ex-goals" + (open ? " open" : "")} aria-hidden={!open}>
      <button className="ex-goals-scrim" onClick={onClose} aria-label="Close savings goals" />
      <aside className="ex-goals-panel" aria-label="Savings goals">
        <div className="ex-goals-head">
          <div><small>SAVINGS</small><h3>Goals</h3></div>
          <button onClick={onClose} aria-label="Close">×</button>
        </div>

        <form className="ex-card ex-goals-form" onSubmit={submit}>
          <input placeholder="Goal name, e.g. New phone" value={form.name} onChange={set("name")} required maxLength={60} />
          <div className="ex-filter-row">
            <label><small>Target</small><input inputMode="decimal" placeholder="5000" value={form.target} onChange={set("target")} required /></label>
            <label><small>Saved now</small><input inputMode="decimal" placeholder="0" value={form.saved} onChange={set("saved")} /></label>
          </div>
          <label><small>Deadline (optional)</small><input type="date" min={todayStr()} value={form.deadline} onChange={set("deadline")} /></label>
          <input placeholder="Note (optional)" value={form.note} onChange={set("note")} maxLength={160} />
          <div className="ex-row">
            <button className="ex-btn" type="submit" disabled={busy}>{busy ? "Saving…" : edit ? "Update goal" : "Add goal"}</button>
            {edit && <button type="button" className="ex-btn plain" onClick={() => { setEdit(null); setForm(empty); }}>Cancel</button>}
          </div>
        </form>

        {!goals.length ? (
          <div className="ex-empty">No savings goals yet. Add one and track your progress.</div>
        ) : goals.map((g) => {
          const p = progress(g);
          return (
            <article className="ex-card ex-goal-card" key={g.id}>
              <div className="ex-between"><b>{g.name}</b><small>{fmt(g.saved)} / {fmt(g.target)}</small></div>
              <div className={"ex-progress" + (p.left <= 0 ? " done" : "")}><i style={{ width: p.pct + "%" }} /></div>
              <div className="ex-between">
                <small>{p.left <= 0 ? "Goal reached 🎉" : `${fmt(p.left)} left`}</small>
                {g.deadline && <small>by {g.deadline}</small>}
              </div>
              <div className="ex-item-actions">
                <button onClick={() => addMoney(g)}>+ Add money</button>
                <button onClick={() => startEdit(g)}>Edit</button>
                <button className="danger" onClick={() => del(g.id)}>Delete</button>
              </div>
            </article>
          );
        })}
      </aside>
    </div>
  );
}
