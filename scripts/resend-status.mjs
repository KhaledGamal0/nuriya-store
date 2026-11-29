// Read-only (Nov 29 2026): what Resend did with the last e-mails (sent, delivered, bounced...).
// Prints time, status and subject only (subjects hold order number, total and area — no names or phones).
// The key lives in Vercel (not GitHub): read it with VERCEL_TOKEN and hide it from the log at once.
async function keyFromVercel() {
  const t = process.env.VERCEL_TOKEN?.trim();
  if (!t) return "";
  const h = { authorization: `Bearer ${t}` };
  let team = "";
  let p = await fetch("https://api.vercel.com/v9/projects/nuriya-store", { headers: h });
  if (!p.ok) {
    const { teams = [] } = await (await fetch("https://api.vercel.com/v2/teams", { headers: h })).json();
    for (const x of teams) { p = await fetch(`https://api.vercel.com/v9/projects/nuriya-store?teamId=${x.id}`, { headers: h }); if (p.ok) { team = x.id; break; } }
  }
  if (!p.ok) return "";
  const { id } = await p.json();
  const q = team ? `&teamId=${team}` : "";
  const { envs = [] } = await (await fetch(`https://api.vercel.com/v10/projects/${id}/env?decrypt=true${q}`, { headers: h })).json();
  const e = envs.find((x) => x.key === "RESEND_API_KEY" && (x.target ?? []).includes("production"));
  const v = e?.value?.trim() ?? "";
  if (v) console.log(`::add-mask::${v}`);
  return v;
}
const key = process.env.RESEND_API_KEY?.trim() || (await keyFromVercel());
if (!key) { console.log("::warning::Resend key not readable"); process.exit(0); }
const r = await fetch("https://api.resend.com/emails?limit=100", { headers: { authorization: `Bearer ${key}` } });
if (!r.ok) { console.log(`Resend list: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); process.exit(0); }
const { data = [] } = await r.json();
console.log("=== Last Resend e-mails (Cairo time · status · subject) ===");
for (const e of data) {
  const t = new Date(e.created_at).toLocaleString("en-GB", { timeZone: "Africa/Cairo", dateStyle: "short", timeStyle: "short" });
  console.log(`${t} · ${String(e.last_event ?? "?").padEnd(10)} · ${String(e.subject ?? "").replace(/\d{7,}/g, "#######").slice(0, 110)}`);
}
