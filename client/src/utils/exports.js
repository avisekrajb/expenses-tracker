import { todayStr } from "./helpers";

const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const escapeHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (ch) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[ch]));

const rowsFor = (items) => items.map((e) => [
  e.date,
  e.category,
  e.amount,
  e.desc || "",
  (e.tags || []).join(" "),
  e.recurring ? "yes" : "",
]);

const downloadBlob = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { url, name };
};

export const cleanPhone = (v) => String(v || "").replace(/[^\d]/g, "");
export const waLink = (phone, text = "") => {
  const p = cleanPhone(phone);
  return p ? `https://wa.me/${p}?text=${encodeURIComponent(text)}` : "";
};

export function csvBlob(items) {
  const lines = [
    ["Date", "Category", "Amount (Rs)", "Description", "Tags", "Recurring"].map(cell).join(","),
    ...rowsFor(items).map((row) => row.map(cell).join(",")),
  ];
  return new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
}

export function downloadCsv(items, name = `kharcha-expenses-${todayStr()}.csv`) {
  if (!items.length) return;
  downloadBlob(csvBlob(items), name);
}

// Opens a print-ready report. On phones, the share sheet offers "Save as PDF".
export function printReport(items, title = "Kharcha expense report") {
  const total = items.reduce((s, e) => s + Number(e.amount || 0), 0);
  const body = rowsFor(items)
    .map((r) => `<tr><td>${escapeHtml(r[0])}</td><td>${escapeHtml(r[1])}</td><td>Rs ${escapeHtml(r[2])}</td><td>${escapeHtml(r[3])}</td></tr>`)
    .join("");
  const win = window.open("", "_blank");
  if (!win) { window.print(); return; }
  win.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      body{font:14px system-ui,-apple-system,Segoe UI,sans-serif;color:#1b1f3b;margin:32px}
      h1{font-size:22px;margin:0 0 4px}p{color:#6b708d;margin:0 0 18px}
      table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:8px;border-bottom:1px solid #e6e8f2}
      th{background:#f6f4ff;color:#4a3fb3}td:nth-child(3){text-align:right;font-weight:700}
      tfoot td{border:0;font-size:16px}
      @page{margin:16mm}
    </style></head><body>
    <h1>Kharcha · ${escapeHtml(title)}</h1>
    <p>${items.length} expense${items.length === 1 ? "" : "s"} · Generated ${escapeHtml(new Date().toLocaleString())}</p>
    <table><thead><tr><th>Date</th><th>Category</th><th>Amount</th><th>Note</th></tr></thead>
    <tbody>${body || '<tr><td colspan="4">No expenses in this period.</td></tr>'}</tbody>
    <tfoot><tr><td colspan="2"></td><td>Total</td><td>Rs ${escapeHtml(total.toFixed(2))}</td></tr></tfoot></table>
    </body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}

const receiptCards = (items) => items.map((e) => `
    <figure class="card">
      <img src="${escapeHtml(e.receipt)}" alt="Receipt for ${escapeHtml(e.category)}" />
      <figcaption>
        <b>${escapeHtml(e.category)} · Rs ${escapeHtml(e.amount)}</b>
        <span>${escapeHtml(e.date)}${e.desc ? " · " + escapeHtml(e.desc) : ""}</span>
      </figcaption>
    </figure>`).join("");

export function receiptsHtml(items, title = "Kharcha receipts") {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      body{font:14px system-ui,-apple-system,Segoe UI,sans-serif;color:#1b1f3b;margin:28px}
      h1{font-size:22px;margin:0 0 4px}p{color:#6b708d;margin:0 0 18px}
      .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
      .card{margin:0;border:1px solid #e6e8f2;border-radius:14px;overflow:hidden;break-inside:avoid;background:#fff}
      .card img{width:100%;height:260px;object-fit:contain;background:#f7f7fb;display:block}
      figcaption{padding:10px 12px;display:flex;flex-direction:column;gap:3px}
      figcaption b{font-size:13px}figcaption span{font-size:12px;color:#6b708d}
      @media print{@page{margin:12mm}body{margin:0}}
    </style></head><body>
    <h1>Kharcha · ${escapeHtml(title)}</h1>
    <p>${items.length} receipt${items.length === 1 ? "" : "s"} · Generated ${escapeHtml(new Date().toLocaleString())}</p>
    <div class="grid">${receiptCards(items)}</div>
    <script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script>
    </body></html>`;
}

// Opens a print-ready PDF view containing every receipt image for the selected expenses.
export function downloadReceiptsPdf(items, title = "Kharcha receipts") {
  const withReceipt = items.filter((e) => e.receipt);
  if (!withReceipt.length) return;
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(receiptsHtml(withReceipt, title));
  win.document.close();
  win.focus();
}

// Downloads an HTML file that contains all receipts (can be printed to PDF later / shared).
export function downloadReceiptsFile(items, name = `kharcha-receipts-${todayStr()}.html`, title = "Kharcha receipts") {
  const withReceipt = items.filter((e) => e.receipt);
  if (!withReceipt.length) return null;
  const blob = new Blob([receiptsHtml(withReceipt, title)], { type: "text/html;charset=utf-8" });
  return { ...downloadBlob(blob, name), blob, count: withReceipt.length };
}
