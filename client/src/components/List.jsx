import React, { useMemo, useState } from "react";
import Empty from "./Empty";
import { CATS, catOf } from "../utils/categories";
import { fmt, r2, todayStr } from "../utils/helpers";
import { useSite } from "../context/SiteContext";
import { downloadCsv, printReport, downloadReceiptsPdf, downloadReceiptsFile, csvBlob, waLink, cleanPhone } from "../utils/exports";
import ExportRequest from "./ExportRequest";

export default function List({ items, del, edit, split }) {
  const { can, config } = useSite();
  const [q, setQ] = useState("");
  const [f, setF] = useState("All");
  const [tag, setTag] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [openFilters, setOpenFilters] = useState(false);
  const [view, setView] = useState(null);
  const [waOpen, setWaOpen] = useState(false);
  const [waPhone, setWaPhone] = useState("");

  const effectiveTag = can("tags") ? tag : "";
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const lo = min === "" ? null : Number(min);
    const hi = max === "" ? null : Number(max);
    return items
      .filter((e) => f === "All" || e.category === f)
      .filter((e) => !effectiveTag || (e.tags || []).includes(effectiveTag))
      .filter((e) => !from || e.date >= from)
      .filter((e) => !to || e.date <= to)
      .filter((e) => lo === null || !Number.isFinite(lo) || e.amount >= lo)
      .filter((e) => hi === null || !Number.isFinite(hi) || e.amount <= hi)
      .filter((e) => !term || `${e.category} ${e.desc || ""} ${(e.tags || []).join(" ")}`.toLowerCase().includes(term))
      .sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));
  }, [items, q, f, effectiveTag, from, to, min, max]);

  const total = r2(shown.reduce((s, e) => s + e.amount, 0));
  const filtered = Boolean(q || f !== "All" || effectiveTag || from || to || min || max);
  const allTags = [...new Set(items.flatMap((e) => e.tags || []))].sort();

  const groups = {};
  shown.forEach((e) => (groups[e.date] = groups[e.date] || []).push(e));

  const clearAll = () => { setQ(""); setF("All"); setTag(""); setFrom(""); setTo(""); setMin(""); setMax(""); };

  const exportCsv = () => downloadCsv(shown, `kharcha-expenses-${todayStr()}.csv`);
  const exportPdf = () => printReport(shown, "Expense report");
  const exportReceipts = () => downloadReceiptsPdf(shown, "All receipts");
  const hasReceipts = shown.some((e) => e.receipt);
  const defaultWa = cleanPhone(config?.contact?.whatsapp || "9779824380896");

  const openWhatsAppSend = () => {
    setWaPhone((p) => p || defaultWa);
    setWaOpen(true);
  };

  const sendWhatsApp = async (format) => {
    const phone = cleanPhone(waPhone);
    if (!phone) return alert("Enter a WhatsApp number with country code.");
    const title = "Kharcha receipts";
    let file;
    let text = `Kharcha report (${shown.length} records)`;
    if (format === "receipts") {
      const out = downloadReceiptsFile(shown, `kharcha-receipts-${todayStr()}.html`, title);
      if (!out) return alert("No receipts found in the current view.");
      file = new File([out.blob], out.name, { type: "text/html" });
      text = `Kharcha receipts (${out.count} receipt${out.count === 1 ? "" : "s"}). PDF/print file attached.`;
    } else if (format === "csv") {
      const blob = csvBlob(shown);
      if (!shown.length) return;
      file = new File([blob], `kharcha-expenses-${todayStr()}.csv`, { type: "text/csv" });
      text = `Kharcha expenses CSV (${shown.length} records).`;
    } else {
      // PDF/report: open print view and also open WhatsApp chat.
      printReport(shown, "Expense report");
      window.open(waLink(phone, `Kharcha expense report (${shown.length} records, total ${fmt(total)}). I am sharing the PDF report.`), "_blank", "noopener");
      setWaOpen(false);
      return;
    }

    // Mobile: share actual file to WhatsApp/app chooser when supported.
    if (file && navigator.canShare?.({ files: [file] }) && navigator.share) {
      try {
        await navigator.share({ files: [file], title: "Kharcha receipts", text });
        setWaOpen(false);
        return;
      } catch {
        // user cancelled or share failed; fall back to WhatsApp link
      }
    }
    window.open(waLink(phone, text + " (file downloaded on my device)."), "_blank", "noopener");
    setWaOpen(false);
  };

  return (
    <div className="ex-page">
      <header><h2>Expenses</h2><small>{shown.length} records · {fmt(total)}</small></header>

      <div className="ex-search">
        <input placeholder="🔍 Search description or category" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="ex-tools">
        <button className={"ex-tool" + (openFilters ? " on" : "")} onClick={() => setOpenFilters((v) => !v)}>
          ⚙️ Filters{filtered ? " •" : ""}
        </button>
        {can("exports") ? (
          <>
            <button className="ex-tool" onClick={exportCsv} disabled={!shown.length}>⬇️ CSV</button>
            <button className="ex-tool" onClick={exportPdf} disabled={!shown.length}>🖨️ PDF</button>
            {can("receipts") && (
              <button className="ex-tool" onClick={exportReceipts} disabled={!hasReceipts} title="Download all receipts as PDF">
                📥 Receipts
              </button>
            )}
            {can("receipts") && (
              <button className="ex-tool" onClick={openWhatsAppSend} disabled={!shown.length} title="Send receipts/report on WhatsApp">
                🟢 WhatsApp
              </button>
            )}
          </>
        ) : <ExportRequest className="ex-tool" />}
        {filtered && <button className="ex-tool clear" onClick={clearAll}>Clear</button>}
      </div>

      {openFilters && (
        <div className="ex-card ex-filters">
          <div className="ex-filter-row">
            <label><small>From</small><input type="date" value={from} max={to || todayStr()} onChange={(e) => setFrom(e.target.value)} /></label>
            <label><small>To</small><input type="date" value={to} min={from} max={todayStr()} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
          <div className="ex-filter-row">
            <label><small>Min amount</small><input inputMode="decimal" placeholder="0" value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.]/g, ""))} /></label>
            <label><small>Max amount</small><input inputMode="decimal" placeholder="Any" value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d.]/g, ""))} /></label>
          </div>
        </div>
      )}

      <div className="ex-chips">
        {["All", ...CATS.map((c) => c.n)].map((n) => (
          <button key={n} className={f === n ? "on" : ""} onClick={() => setF(n)}>{n}</button>
        ))}
      </div>
      {can("tags") && allTags.length > 0 && (
        <div className="ex-chips ex-tag-chips">
          <button className={!tag ? "on" : ""} onClick={() => setTag("")}>All tags</button>
          {allTags.map((t) => (
            <button key={t} className={tag === t ? "on" : ""} onClick={() => setTag(t)}>#{t}</button>
          ))}
        </div>
      )}

      {!shown.length && <Empty />}
      {Object.keys(groups).map((d) => (
        <div key={d}>
          <div className="ex-between ex-day">
            <span>{d === todayStr() ? "Today" : new Date(d + "T00:00").toDateString()}</span>
            <b>{fmt(r2(groups[d].reduce((s, e) => s + e.amount, 0)))}</b>
          </div>
          {groups[d].map((e) => {
            const c = catOf(e.category);
            return (
              <div className="ex-item" key={e.id}>
                <span style={{ background: c.c + "25" }}>{c.i}</span>
                <div className="ex-item-main">
                  <b>{e.category}{can("recurring") && e.recurring && <em className="ex-rec"> ↻ monthly</em>}</b>
                  <small>{e.desc || "No description"}</small>
                  {can("tags") && (e.tags || []).length > 0 && (
                    <div className="ex-tags">{e.tags.map((t) => <em key={t}>#{t}</em>)}</div>
                  )}
                  <div className="ex-item-actions">
                    {can("splitBills") && <button onClick={() => split(e)}>✂️ Split</button>}
                    <button onClick={() => edit(e)}>✏️ Edit</button>
                    <button className="danger" onClick={() => del(e.id)}>Delete</button>
                  </div>
                </div>
                <div className="ex-amt">
                  <b>{fmt(e.amount)}</b>
                  {can("receipts") && e.receipt && (
                    <button className="ex-receipt-thumb" onClick={() => setView(e.receipt)} aria-label="View receipt">
                      <img src={e.receipt} alt="Receipt" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}

      {view && (
        <div className="ex-overlay ex-receipt-view" onClick={() => setView(null)}>
          <img src={view} alt="Receipt" onClick={(e) => e.stopPropagation()} />
          <button className="ex-btn plain" onClick={() => setView(null)}>Close</button>
        </div>
      )}

      {waOpen && (
        <div className="ex-overlay" onClick={() => setWaOpen(false)}>
          <div className="ex-card ex-wa-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ex-between">
              <b>Send on WhatsApp</b>
              <button className="ex-tool clear" onClick={() => setWaOpen(false)}>Close</button>
            </div>
            <small>Enter the WhatsApp number (with country code), then choose what to send.</small>
            <label>
              <small>WhatsApp number</small>
              <input inputMode="tel" placeholder="9779824380896" value={waPhone} onChange={(e) => setWaPhone(e.target.value)} />
            </label>
            <div className="ex-wa-actions">
              <button className="ex-btn" onClick={() => sendWhatsApp("receipts")} disabled={!hasReceipts}>Send receipts (all)</button>
              <button className="ex-btn plain" onClick={() => sendWhatsApp("pdf")} disabled={!shown.length}>Send report PDF</button>
              <button className="ex-btn plain" onClick={() => sendWhatsApp("csv")} disabled={!shown.length}>Send CSV</button>
            </div>
            <small className="ex-muted">On mobile, your share sheet can attach the file to WhatsApp. On desktop, the file downloads and WhatsApp opens with a message.</small>
          </div>
        </div>
      )}
    </div>
  );
}
