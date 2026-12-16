import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useSite } from "../context/SiteContext";
import { useSEO } from "../utils/seo";
import { admin } from "../services/site";
import ZoomControl from "./ZoomControl";

const FEATURE_LABELS = {
  expenses: "Expenses", budgets: "Budgets", loans: "Give & Take", reports: "Reports",
  receipts: "Receipt photos", tags: "Tags & search", splitBills: "Split bills",
  recurring: "Recurring", donations: "Donations",
  notifications: "Device notifications", install: "Installable app",
  budgetAlerts: "Budget alerts", savingsGoals: "Savings goals",
  expenseCalendar: "Expense calendar", exports: "CSV & PDF export",
  streak: "7-day spending streak",
};
const DONATION_FIELDS = [
  ["esewaId", "eSewa ID"], ["esewaName", "eSewa account name"],
  ["upiId", "UPI ID"], ["phone", "Payment contact number"],
  ["bankName", "Bank name"], ["bankAccount", "Bank account"],
  ["bankBranch", "Bank branch"], ["bankSwift", "SWIFT / IFSC"],
  ["qrUrl", "QR image URL"], ["note", "Public note"],
];
const TABS = ["Overview", "Content", "Features", "Requests", "Notifications", "Donations", "Messages"];
const TAB_ICONS = {
  Overview: "⌂", Content: "✎", Features: "⚡",
  Requests: "📨", Notifications: "🔔", Donations: "💛", Messages: "✉️",
};

function Row({ label, children }) {
  return <label className="ad-field"><span>{label}</span>{children}</label>;
}

export default function AdminApp() {
  const { user, logout } = useAuth();
  const { refreshConfig, refreshFeatures } = useSite();
  useSEO("/admin");
  const [tab, setTab] = useState("Overview");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [settings, setSettings] = useState(null);
  const [requests, setRequests] = useState([]);
  const [overrides, setOverrides] = useState([]);
  const [donations, setDonations] = useState(null);
  const [messages, setMessages] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [notice, setNotice] = useState({ title: "Kharcha update", message: "" });
  const [noticeImage, setNoticeImage] = useState(null);
  const [noticePreview, setNoticePreview] = useState("");
  const [wa, setWa] = useState({ state: "loading", detail: "", dailyLimit: 8, hardMaxPerDay: 10 });
  const [waQr, setWaQr] = useState("");
  const [waQrImg, setWaQrImg] = useState("");
  const lastWaState = useRef("");
  const [neon, setNeon] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setNeon(true), 10000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!noticeImage) { setNoticePreview(""); return; }
    const url = URL.createObjectURL(noticeImage);
    setNoticePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [noticeImage]);

  const goHome = () => {
    window.history.replaceState(null, "", "/");
    window.dispatchEvent(new Event("routechange"));
  };

  // Every section change starts at the top, including the mobile bottom dock.
  const switchTab = (next) => {
    setTab(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const loadWa = async () => {
    try {
      const s = await admin.waStatus();
      setWa(s);
      if (s?.state === "connected" && lastWaState.current !== "connected") {
        setMsg("WhatsApp device linked successfully.");
      }
      lastWaState.current = s?.state || "";
      if (s?.qrImage || s?.qr) {
        setWaQr(s.qr || "");
        setWaQrImg(s.qrImage || 'https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=' + encodeURIComponent(s.qr));
      } else {
        const q = await admin.waQr().catch(() => null);
        if (q?.qrImage || q?.qr) { setWaQr(q.qr || ""); setWaQrImg(q.qrImage || 'https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=' + encodeURIComponent(q.qr)); }
        else if (s?.state === 'connected') { setWaQr(''); setWaQrImg(''); }
      }
    } catch (e) { /* ignore */ }
  };

  // When a QR is showing, poll until the device is linked so we can show a toast.
  useEffect(() => {
    if (wa.state !== "qr") return;
    const t = setInterval(async () => {
      const s = await admin.waStatus().catch(() => null);
      if (!s) return;
      setWa(s);
      if (s.state === "connected") {
        setWaQr(""); setWaQrImg("");
        if (lastWaState.current !== "connected") {
          setMsg("WhatsApp device linked successfully.");
          lastWaState.current = "connected";
        }
      } else if (s.qrImage || s.qr) {
        setWaQr(s.qr || "");
        setWaQrImg(s.qrImage || ("https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=" + encodeURIComponent(s.qr)));
        lastWaState.current = s.state || "qr";
      }
    }, 3000);
    return () => clearInterval(t);
  }, [wa.state]);

  const load = async () => {
    if (!user?.isAdmin) return;
    try {
      const [s, r, o, d, m, a] = await Promise.all([
        admin.settings(), admin.requests(), admin.overrides(), admin.donations(), admin.messages(), admin.announcements(),
      ]);
      setSettings(s); setRequests(r); setOverrides(o); setDonations(d); setMessages(m); setAnnouncements(a);
      loadWa();
    } catch (e) { setMsg(e.message); }
  };

  useEffect(() => { load(); }, [user?.isAdmin]);

  const run = async (fn, success = "Saved.") => {
    setBusy(true); setMsg("");
    try {
      const result = await fn();
      setMsg(typeof result === "string" && result ? result : success);
      await load();
      refreshConfig();
      refreshFeatures();
      window.dispatchEvent(new Event("features:changed"));
      window.dispatchEvent(new Event("announcements:changed"));
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  };

  const saveSetting = (patch) => run(() => admin.saveSettings(patch).then(setSettings), "Settings saved.");
  const notificationsOn = settings?.features?.notifications !== false;

  const sendNotice = async (e) => {
    e.preventDefault();
    if (!notice.message.trim() && !noticeImage) return setMsg("Add a message, a photo, or both.");
    setBusy(true); setMsg("");
    try {
      const form = new FormData();
      form.append("title", notice.title.trim() || "Kharcha update");
      form.append("message", notice.message.trim());
      if (noticeImage) form.append("image", noticeImage);
      const result = await admin.sendAnnouncement(form);
      setMsg(result.disabled
        ? `Saved for the notification page. Push is not configured (${result.sent} device(s) reached).`
        : `Sent to ${result.sent} device(s).`);
      setNotice({ title: "Kharcha update", message: "" });
      setNoticeImage(null);
      await load();
      window.dispatchEvent(new Event("announcements:changed"));
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  };

  if (!user) {
    return (
      <div className="ad-shell">
        <div className="ad-card">
          <h1>Admin console</h1>
          <p>Please log in with an admin account first.</p>
          <button className="pub-btn" onClick={() => {
            window.history.pushState(null, "", "/login");
            window.dispatchEvent(new Event("routechange"));
          }}>Go to login</button>
        </div>
      </div>
    );
  }
  if (!user.isAdmin) {
    return (
      <div className="ad-shell">
        <div className="ad-card">
          <h1>🔒 Admin only</h1>
          <p>This area is restricted to accounts listed in ADMIN_EMAILS.</p>
          <button className="pub-btn" onClick={goHome}>Back to site</button>
        </div>
      </div>
    );
  }

  return (
    <div className="ad-shell">
      <header className={"ad-top" + (neon ? " neon" : "")}>
        <div className="ad-brand"><span>₨</span><b>Kharcha Admin</b></div>
        <div className="ad-top-right">
          <small>{user.email}</small>
          <ZoomControl className="ad-zoom" />
          <button className="pub-btn tiny ghost" onClick={goHome}>View site</button>
          <button className="pub-btn tiny ghost" onClick={() => { logout(); goHome(); }}>Log out</button>
        </div>
      </header>

      <div className="ad-wrap">
        <section className="ad-mobile-hero" aria-label="Admin overview">
          <div className="ad-mobile-hero-top">
            <div>
              <small>Control center</small>
              <h1>Good to see you 👋</h1>
              <p>Tap a card to jump straight to what needs attention.</p>
            </div>
            <span className="ad-mobile-live"><i />Live</span>
          </div>
          <div className="ad-mobile-stats">
            <button onClick={() => switchTab("Requests")}>
              <b>{requests.filter((r) => r.status === "pending").length}</b><small>Requests</small>
            </button>
            <button onClick={() => switchTab("Features")}>
              <b>{overrides.length}</b><small>User grants</small>
            </button>
            <button onClick={() => switchTab("Donations")}>
              <b>{donations?.pendingCount ?? 0}</b><small>To verify</small>
            </button>
            <button onClick={() => switchTab("Messages")}>
              <b>{messages.filter((m) => m.status === "new").length}</b><small>Messages</small>
            </button>
            <button onClick={() => switchTab("Notifications")}>
              <b>{announcements.length}</b><small>Notices</small>
            </button>
          </div>
        </section>

        <nav className="ad-tabs" aria-label="Admin sections">
          {TABS.map((t) => (
            <button key={t} className={tab === t ? "on" : ""} onClick={() => switchTab(t)}>{t}</button>
          ))}
        </nav>
        <nav className={"ad-mobile-tabs" + (neon ? " neon" : "")} aria-label="Admin sections">
          {TABS.map((t) => (
            <button key={t} className={tab === t ? "on" : ""} onClick={() => switchTab(t)}>
              <span>{TAB_ICONS[t]}</span><small>{t}</small>
            </button>
          ))}
        </nav>
        {msg && <div className="ad-msg">{msg}</div>}

        {tab === "Overview" && (
          <section className="ad-card">
            <h2>Overview</h2>
            <p className="ad-muted">Signed in as {user.email}. Changes here apply to the live site immediately.</p>
            <div className="ad-stats">
              <div><b>{requests.filter((r) => r.status === "pending").length}</b><small>feature requests</small></div>
              <div><b>{overrides.length}</b><small>user grants</small></div>
              <div><b>{donations?.pendingCount ?? 0}</b><small>donations to review</small></div>
              <div><b>{messages.filter((m) => m.status === "new").length}</b><small>new messages</small></div>
              <div><b>{announcements.length}</b><small>notifications sent</small></div>
            </div>

            <h3 style={{marginTop:16}}>WhatsApp (Baileys)</h3>
            <p className="ad-muted">Connect WhatsApp by scanning QR once. Session stays active for {wa.sessionDays || 15} days with no auto-disconnect (auto-reconnect on drops). Used for login/signup alerts and direct receipt sending. Max {wa.hardMaxPerDay || 10} messages per user per day (default {wa.dailyLimit || 8}).</p>
            <div className="ad-list-row" style={{alignItems:'flex-start', gap:16, flexWrap:'wrap'}}>
              <div style={{minWidth:220}}>
                <div><b>Status:</b> {wa.state || 'unknown'}</div>
                <small>{wa.detail || ''}</small>
                {wa.me && <div><small>Connected number: {wa.me}</small></div>}
                {wa.linkedAt && <div><small>Linked: {new Date(wa.linkedAt).toLocaleString()}</small></div>}
                {wa.expiresAt && <div><small>Session active until: {new Date(wa.expiresAt).toLocaleString()} ({wa.sessionDays || 15} days, no auto-disconnect)</small></div>}
                <div style={{display:'flex', gap:8, flexWrap:'wrap', marginTop:10}}>
                  <button type="button" className="pub-btn tiny" disabled={busy} onClick={() => run(async () => { await admin.waConnect(false); for (let i = 0; i < 12; i++) { const s = await admin.waStatus().catch(() => null); if (s) { setWa(s); if (s.qrImage || s.qr) { setWaQr(s.qr || ""); setWaQrImg(s.qrImage || 'https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=' + encodeURIComponent(s.qr)); break; } if (s.state === 'connected') { setWaQr(''); setWaQrImg(''); break; } } await new Promise((r) => setTimeout(r, 1500)); } await loadWa(); }, 'WhatsApp connect started.')}>Connect / Show QR</button>
                  <button type="button" className="pub-btn tiny ghost" disabled={busy} onClick={() => run(async () => { await admin.waConnect(true); for (let i = 0; i < 12; i++) { const s = await admin.waStatus().catch(() => null); if (s) { setWa(s); if (s.qrImage || s.qr) { setWaQr(s.qr || ""); setWaQrImg(s.qrImage || 'https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=' + encodeURIComponent(s.qr)); break; } } await new Promise((r) => setTimeout(r, 1500)); } await loadWa(); }, 'New QR requested.')}>New QR</button>
                  <button type="button" className="pub-btn tiny ghost" disabled={busy} onClick={() => run(async () => { await admin.waDisconnect(false); await loadWa(); }, 'Disconnected.')}>Disconnect</button>
                  <button type="button" className="pub-btn tiny ghost" disabled={busy} onClick={() => run(async () => { await admin.waDisconnect(true); setWaQr(''); setWaQrImg(''); await loadWa(); }, 'Logged out.')}>Logout</button>
                  <button type="button" className="pub-btn tiny ghost" disabled={busy} onClick={() => run(async () => { await loadWa(); }, 'Status refreshed.')}>Refresh</button>
                  <button type="button" className="pub-btn tiny" disabled={busy || wa.state !== 'connected'} onClick={() => run(async () => { const to = settings?.contact?.whatsapp || '9779824380896'; const r = await admin.waTest({ to, text: 'Kharcha test: WhatsApp connection works ✅' }); setMsg('Test sent to ' + r.to + '. Remaining today: ' + r.remaining); }, 'Test sent.')}>Send test</button>
                </div>
              </div>
              <div style={{minWidth:260}}>
                {waQrImg ? (
                  <div style={{background:'#fff',padding:10,borderRadius:12,display:'inline-block'}}>
                    <img src={waQrImg} alt="WhatsApp QR" width="260" height="260" style={{display:'block'}} />
                    <small style={{display:'block',color:'#333',marginTop:8,maxWidth:260}}>Scan: WhatsApp → Linked devices → Link a device.</small>
                  </div>
                ) : (
                  <div className="ad-muted" style={{padding:'16px 0'}}>{wa.state === 'connected' ? 'Connected. No QR needed.' : 'No QR yet. Click “Connect / Show QR”.'}</div>
                )}
              </div>
            </div>
          </section>
        )}

        {tab === "Content" && settings && (
          <section className="ad-card">
            <h2>Site content</h2>
            <h3>Logo</h3>
            <div className="ad-logo-row">
              {settings.logoUrl ? <img src={settings.logoUrl} alt="Current logo" /> : <span>₨</span>}
              <input type="file" accept="image/*" disabled={busy} onChange={(e) => {
                const f = e.target.files?.[0]; e.target.value = "";
                if (f) run(() => admin.saveLogo(f).then(setSettings), "Logo uploaded.");
              }} />
              <Row label="Or image URL">
                <input type="url" defaultValue={settings.logoUrl} placeholder="https://…"
                  onBlur={(e) => { if (e.target.value !== settings.logoUrl) saveSetting({ logoUrl: e.target.value }); }} />
              </Row>
            </div>

            <h3>Contact details</h3>
            <div className="ad-grid">
              {["email", "phone", "whatsapp", "address", "responseTime"].map((key) => (
                <Row key={key} label={key === "whatsapp" ? "WhatsApp number (with country code)" : key}>
                  <input defaultValue={settings.contact[key]} placeholder={key === "whatsapp" ? "9779824380896" : ""} onBlur={(e) =>
                    saveSetting({ contact: { [key]: e.target.value } })} />
                </Row>
              ))}
            </div>

            <h3>Footer</h3>
            <div className="ad-grid">
              <Row label="Tagline"><input defaultValue={settings.footer.tagline} onBlur={(e) => saveSetting({ footer: { tagline: e.target.value } })} /></Row>
              <Row label="Copyright"><input defaultValue={settings.footer.copyright} onBlur={(e) => saveSetting({ footer: { copyright: e.target.value } })} /></Row>
            </div>
            <div className="ad-socials">
              {settings.footer.socialLinks.map((link, i) => (
                <div key={i} className="ad-social-row">
                  <input defaultValue={link.label} placeholder="Label" onBlur={(e) => {
                    const socialLinks = settings.footer.socialLinks.map((l, j) => j === i ? { ...l, label: e.target.value } : l);
                    saveSetting({ footer: { socialLinks } });
                  }} />
                  <input defaultValue={link.url} placeholder="https://…" onBlur={(e) => {
                    const socialLinks = settings.footer.socialLinks.map((l, j) => j === i ? { ...l, url: e.target.value } : l);
                    saveSetting({ footer: { socialLinks } });
                  }} />
                  <button type="button" onClick={() => saveSetting({
                    footer: { socialLinks: settings.footer.socialLinks.filter((_, j) => j !== i) },
                  })}>Remove</button>
                </div>
              ))}
              <button type="button" className="pub-btn tiny ghost" onClick={() => saveSetting({
                footer: { socialLinks: [...settings.footer.socialLinks, { label: "New link", url: "https://" }] },
              })}>+ Add social link</button>
            </div>

            <h3>Donation details</h3>
            <div className="ad-grid">
              {DONATION_FIELDS.map(([key, label]) => (
                <Row key={key} label={label}>
                  <input defaultValue={settings.donations[key]} onBlur={(e) =>
                    saveSetting({ donations: { [key]: e.target.value } })} />
                </Row>
              ))}
            </div>
            <div className="ad-qr-row">
              <div className="ad-qr-preview">
                {settings.donations.qrUrl ? <img src={settings.donations.qrUrl} alt="Donation QR code" /> : <span>QR</span>}
              </div>
              <div>
                <b>Scan & pay QR</b>
                <small>Upload a QR image or paste its URL above. It appears on the public Donate page.</small>
                <input type="file" accept="image/*" disabled={busy} onChange={(e) => {
                  const f = e.target.files?.[0]; e.target.value = "";
                  if (f) run(() => admin.saveDonationQr(f).then(setSettings), "QR uploaded.");
                }} />
              </div>
            </div>
          </section>
        )}

        {tab === "Features" && settings && (
          <section className="ad-card">
            <h2>Feature switches</h2>
            <p className="ad-muted">Turning one off blurs it for everyone but keeps all saved data. Users can request access and you can approve it in Requests.</p>
            <div className="ad-switch-grid">
              {Object.keys(FEATURE_LABELS).map((key) => (
                <label key={key} className="ad-switch">
                  <input type="checkbox" checked={settings.features[key] !== false} disabled={busy}
                    onChange={(e) => saveSetting({ features: { [key]: e.target.checked } })} />
                  <span>{FEATURE_LABELS[key]}</span>
                  <small>{settings.features[key] === false ? "Off" : "On"}</small>
                </label>
              ))}
            </div>
            <h3>Approved user access</h3>
            {overrides.length === 0 ? <p className="ad-muted">No individual grants yet.</p> : (
              <div className="ad-list">
                {overrides.map((o) => (
                  <div key={o.id} className="ad-list-row">
                    <span><b>{o.userId?.name || o.userId?.email}</b> · {FEATURE_LABELS[o.feature] || o.feature}</span>
                    <button type="button" disabled={busy} onClick={() => run(() => admin.revokeOverride(o.id), "Access revoked.")}>Revoke</button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "Requests" && (
          <section className="ad-card">
            <h2>Feature requests</h2>
            {requests.length === 0 ? <p className="ad-muted">No requests yet.</p> : (
              <div className="ad-list">
                {requests.map((r) => (
                  <div key={r.id} className="ad-list-row">
                    <div>
                      <b>{FEATURE_LABELS[r.feature] || r.feature}</b>
                      <small>{r.userId?.name || "User"} · {r.userId?.email} · {r.status}</small>
                      {r.note && <p>{r.note}</p>}
                    </div>
                    {r.status === "pending" && (
                      <div className="ad-actions">
                        <button type="button" className="pub-btn tiny" disabled={busy}
                          onClick={() => run(() => admin.reviewRequest(r.id, "approved"), "Request approved.")}>Approve</button>
                        <button type="button" className="pub-btn tiny ghost" disabled={busy}
                          onClick={() => run(() => admin.reviewRequest(r.id, "rejected"), "Request rejected.")}>Reject</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "Notifications" && (
          <section className="ad-card">
            <h2>Push notifications</h2>
            <p className="ad-muted">Send text, a photo, or both. Every signed-in user sees it on the notification page; subscribed devices also get a push. Tapping the push opens that page.</p>
            {!notificationsOn && <div className="ad-alert">Device notifications are switched off in Features. Turn them on before publishing.</div>}
            <form className="ad-notice-form" onSubmit={sendNotice}>
              <div className="ad-grid">
                <Row label="Title">
                  <input value={notice.title} maxLength={120} onChange={(e) => setNotice({ ...notice, title: e.target.value })} />
                </Row>
                <Row label="Photo (optional)">
                  <input type="file" accept="image/*" onChange={(e) => { setNoticeImage(e.target.files?.[0] || null); e.target.value = ""; }} />
                </Row>
              </div>
              {noticePreview && (
                <div className="ad-notice-preview">
                  <img src={noticePreview} alt="Notification preview" />
                  <button type="button" className="pub-btn tiny ghost" onClick={() => setNoticeImage(null)}>Remove photo</button>
                </div>
              )}
              <Row label="Message (optional when a photo is attached)">
                <textarea rows={3} maxLength={2000} value={notice.message} placeholder="Write a short update for your users…"
                  onChange={(e) => setNotice({ ...notice, message: e.target.value })} />
              </Row>
              <button className="pub-btn" type="submit" disabled={busy || !notificationsOn}>
                {busy ? "Sending…" : "Send notification"}
              </button>
            </form>

            <h3>Sent notifications</h3>
            {announcements.length === 0 ? <p className="ad-muted">Nothing sent yet.</p> : (
              <div className="ad-notice-list">
                {announcements.map((n) => (
                  <div key={n.id} className="ad-notice-row">
                    {n.image?.url && <img src={n.image.url} alt="" />}
                    <div>
                      <b>{n.title}</b>
                      <small>{new Date(n.createdAt).toLocaleString()} · {n.readCount || 0} read · {n.createdBy?.email || "Admin"}</small>
                      <p>{n.message || "Photo notification"}</p>
                    </div>
                    <button type="button" disabled={busy || !notificationsOn}
                      onClick={() => run(() => admin.deleteAnnouncement(n.id), "Notification deleted.")}>Delete</button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "Donations" && (
          <section className="ad-card">
            <h2>Donations</h2>
            <p className="ad-muted">{donations?.pendingCount || 0} awaiting review · Rs {Number(donations?.approvedTotal || 0).toLocaleString("en-NP")} approved</p>
            {(donations?.rows || []).length === 0 ? <p className="ad-muted">No pledges yet.</p> : (
              <div className="ad-list">
                {donations.rows.map((d) => (
                  <div key={d.id} className="ad-list-row">
                    <div>
                      <b>Rs {Number(d.amount).toLocaleString("en-NP")} · {d.method}</b>
                      <small>{d.userId?.name || "User"} · {d.userId?.email} · {d.status} · {new Date(d.createdAt).toLocaleDateString()}</small>
                      {d.note && <p>{d.note}</p>}
                      {d.screenshot?.url && <a href={d.screenshot.url} target="_blank" rel="noreferrer">View payment screenshot ↗</a>}
                    </div>
                    {d.status === "pending" && (
                      <div className="ad-actions">
                        <button type="button" className="pub-btn tiny" disabled={busy}
                          onClick={() => run(() => admin.reviewDonation(d.id, "approved"), "Donation approved.")}>Approve</button>
                        <button type="button" className="pub-btn tiny ghost" disabled={busy}
                          onClick={() => run(() => admin.reviewDonation(d.id, "rejected"), "Donation rejected.")}>Reject</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "Messages" && (
          <section className="ad-card">
            <h2>Contact messages</h2>
            {messages.length === 0 ? <p className="ad-muted">No messages yet.</p> : (
              <div className="ad-list">
                {messages.map((m) => (
                  <div key={m.id} className="ad-list-row">
                    <div>
                      <b>{m.name} · {m.status}</b>
                      <small><a href={`mailto:${m.email}`}>{m.email}</a> · {new Date(m.createdAt).toLocaleDateString()}</small>
                      <p>{m.message}</p>
                    </div>
                    <div className="ad-actions">
                      {m.status !== "read" && <button type="button" disabled={busy} onClick={() => run(() => admin.reviewMessage(m.id, "read"), "Marked read.")}>Mark read</button>}
                      {m.status !== "archived" && <button type="button" disabled={busy} onClick={() => run(() => admin.reviewMessage(m.id, "archived"), "Archived.")}>Archive</button>}
                      <button type="button" disabled={busy} onClick={() => run(() => admin.deleteMessage(m.id), "Message deleted.")}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

