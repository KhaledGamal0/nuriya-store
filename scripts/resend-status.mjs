// Read-only (Nov 29 2026): what Resend did with the last e-mails (sent, delivered, bounced...).
// Prints time, status and subject only (subjects hold order number, total and area — no names or phones).
const key = process.env.RESEND_API_KEY?.trim();
if (!key) { console.log("::warning::RESEND_API_KEY missing"); process.exit(0); }
const r = await fetch("https://api.resend.com/emails?limit=40", { headers: { authorization: `Bearer ${key}` } });
if (!r.ok) { console.log(`Resend list: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); process.exit(0); }
const { data = [] } = await r.json();
console.log("=== Last Resend e-mails (Cairo time · status · subject) ===");
for (const e of data) {
  const t = new Date(e.created_at).toLocaleString("en-GB", { timeZone: "Africa/Cairo", dateStyle: "short", timeStyle: "short" });
  console.log(`${t} · ${String(e.last_event ?? "?").padEnd(10)} · ${String(e.subject ?? "").replace(/\d{7,}/g, "#######").slice(0, 110)}`);
}
