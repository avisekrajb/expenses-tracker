import React, { useState } from "react";
import { useSite } from "../context/SiteContext";

// Inline lock for the export buttons. Keeps them visible but requestable when
// the admin switches CSV/PDF export off.
export default function ExportRequest({ className = "" }) {
  const { request, requests } = useSite();
  const [busy, setBusy] = useState(false);
  const pending = requests.some((r) => r.feature === "exports" && r.status === "pending");

  const ask = async () => {
    if (busy || pending) return;
    setBusy(true);
    try { await request("exports", "Please enable CSV & PDF export."); }
    catch { /* the request state refresh will show the result */ }
    setBusy(false);
  };

  return (
    <button type="button" className={className} onClick={ask} disabled={busy || pending}
      title="CSV & PDF export is off">
      {pending ? "⏳ Export requested" : busy ? "Sending…" : "🔒 Request export"}
    </button>
  );
}
