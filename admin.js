// Cleopatra admin panel. Static page; all power comes from server-side checks (admin + 2-step login).
const SUPABASE_URL = "https://eneluwznshigyltrrotr.supabase.co";
// Public anon key: safe to expose. Every admin function refuses anyone who is not an admin with 2-step login.
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVuZWx1d3puc2hpZ3lsdHJyb3RyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNzMyMDgsImV4cCI6MjExMjk0OTIwOH0.7_EN2c5cVzNDrFmxKYfN9mtG36WUQR2Q8FWajXJFvT8";
const sb = supabase.createClient(SUPABASE_URL, ANON, { auth: { persistSession: true, autoRefreshToken: true } });
const app = document.getElementById("app");

// ---------- tiny DOM helpers (textContent only: user data is never parsed as HTML) ----------
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function btn(label, onclick, cls) { const b = el("button", cls || "", label); b.type = "button"; b.onclick = onclick; return b; }
function field(type, ph, extra) { const i = el("input"); i.type = type; i.placeholder = ph; Object.assign(i, extra || {}); return i; }
function show(...nodes) { app.replaceChildren(...nodes); }
function fmt(iso) { return iso ? new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "never"; }
function pill(text, kind) { return el("span", "pill " + kind, text); }
function header(onOut) {
  const t = el("div", "top"); const b = el("div", "brand"); b.append(el("span", "dot"), "Cleopatra admin");
  t.append(b, btn("Sign out", onOut || signOut, "ghost small")); return t;
}
async function signOut() { try { await sb.auth.signOut(); } catch (e) {} start(); }
function ask(title, desc, fields, okLabel, danger) {
  return new Promise(res => {
    const d = el("dialog"); d.append(el("h2", null, title)); if (desc) d.append(el("p", null, desc));
    const inputs = fields.map(f => { const i = f.kind === "number" ? field("number", f.ph, { min: 1, max: 3650 }) : f.kind === "area" ? el("textarea") : field("text", f.ph); if (f.kind === "area") { i.placeholder = f.ph; i.rows = 3; } d.append(i); return i; });
    const row = el("div", "btns");
    row.append(btn("Cancel", () => { d.close(); res(null); }, "ghost"), btn(okLabel || "Confirm", () => { d.close(); res(inputs.map(i => i.value.trim())); }, danger ? "danger" : ""));
    d.append(row); d.onclose = () => d.remove(); document.body.append(d); d.showModal();
  });
}
async function rpc(name, args) { const { data, error } = await sb.rpc(name, args || {}); if (error) throw new Error(error.message); return data; }

// ---------- flow: login -> 2-step -> admin check -> dashboard ----------
async function start() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return loginView();
  return afterLogin();
}

function loginView(msg) {
  const box = el("div", "box card"); box.append(el("h1", null, "Admin sign in"), el("p", null, "Admins only. You will also need your authenticator code."));
  const email = field("email", "Email", { autocomplete: "username" }), pw = field("password", "Password", { autocomplete: "current-password" });
  const err = el("div", "err", msg || "");
  const go = btn("Continue", async () => {
    go.disabled = true; err.textContent = "";
    const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pw.value });
    if (error) { err.textContent = "Wrong email or password."; go.disabled = false; return; }
    afterLogin();
  }, "wide");
  pw.onkeydown = e => { if (e.key === "Enter") go.click(); };
  box.append(email, pw, go, err); show(box);
}

async function afterLogin() {
  const { data: aal, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) return loginView("Session problem. Sign in again.");
  if (aal.currentLevel === "aal2") return gate();
  const { data: f } = await sb.auth.mfa.listFactors();
  const verified = (f?.totp || []).find(x => x.status === "verified");
  if (verified) return codeView(verified.id);
  return enrollView(f?.all || []);
}

function codeView(factorId) {
  const box = el("div", "box card"); box.append(el("h1", null, "Enter your code"), el("p", null, "Open your authenticator app and type the 6-digit code for Cleopatra."));
  const code = field("text", "123456", { inputMode: "numeric", maxLength: 6, autocomplete: "one-time-code" }); const err = el("div", "err");
  const go = btn("Verify", async () => {
    go.disabled = true; err.textContent = "";
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: code.value.trim() });
    if (error) { err.textContent = "That code didn't work. Try the newest one."; go.disabled = false; return; }
    gate();
  }, "wide");
  code.onkeydown = e => { if (e.key === "Enter") go.click(); };
  box.append(code, go, err, btn("Sign out", signOut, "ghost small")); show(box); code.focus();
}

async function enrollView(allFactors) {
  for (const x of allFactors) if (x.status === "unverified") await sb.auth.mfa.unenroll({ factorId: x.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Cleopatra admin " + Date.now() });
  const box = el("div", "box card");
  if (error) { box.append(el("h1", null, "2-step setup unavailable"), el("p", null, error.message), btn("Sign out", signOut, "ghost small")); return show(box); }
  const img = el("img", "qr"); img.src = data.totp.qr_code; img.alt = "QR code";
  const code = field("text", "123456", { inputMode: "numeric", maxLength: 6 }); const err = el("div", "err");
  const go = btn("Turn on 2-step", async () => {
    go.disabled = true; err.textContent = "";
    const { error: e2 } = await sb.auth.mfa.challengeAndVerify({ factorId: data.id, code: code.value.trim() });
    if (e2) { err.textContent = "That code didn't work."; go.disabled = false; return; }
    gate();
  }, "wide");
  const secret = el("p"); secret.append("Can't scan? Type this key into your app: ", el("code", null, data.totp.secret));
  box.append(el("h1", null, "Set up 2-step login"), el("p", null, "Scan this with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy), then enter the 6-digit code it shows."), img, secret, code, go, err, btn("Sign out", signOut, "ghost small"));
  show(box);
}

async function gate() {
  try { await rpc("admin_web_stats"); }
  catch (e) { const box = el("div", "box card"); box.append(el("h1", null, "Not allowed"), el("p", null, "This account is not an admin."), btn("Sign out", signOut)); return show(box); }
  dashboard();
}

// ---------- dashboard ----------
let tab = "overview";
function dashboard() {
  const tabs = el("div", "tabs"); const body = el("div");
  const names = [["overview", "Overview"], ["users", "Users"], ["quests", "Quests"], ["reports", "Reports"]];
  names.forEach(([k, label]) => { const b = btn(label, () => { tab = k; dashboard(); }, "tab" + (tab === k ? " on" : "")); tabs.append(b); });
  show(header(), tabs, body);
  ({ overview, users, quests, reports }[tab])(body).catch(e => body.replaceChildren(el("p", "err", "Error: " + e.message)));
}

const TILES = [
  ["users_total", "Total users"], ["users_24h", "New users, 24 h"], ["users_7d", "New users, 7 days"], ["users_30d", "New users, 30 days"],
  ["quests_total", "Total quests"], ["quests_upcoming", "Upcoming quests"], ["quests_7d", "New quests, 7 days"],
  ["requests_total", "Join requests"], ["requests_7d", "Requests, 7 days"], ["messages_24h", "Messages, 24 h"],
  ["verified", "Verified users"], ["verif_pending", "Verifications waiting", true], ["reports_open", "Open reports", true], ["banned", "Banned users"],
];
async function overview(body) {
  body.replaceChildren(el("p", null, "Loading…"));
  const s = await rpc("admin_web_stats");
  const tiles = el("div", "tiles");
  TILES.forEach(([k, label, warn]) => { const t = el("div", "tile" + (warn && s[k] > 0 ? " warn" : "")); t.append(el("b", null, String(s[k] ?? 0)), el("span", null, label)); tiles.append(t); });

  const chartBox = el("div"); let period = "day", metric = "users";
  async function draw() {
    const rows = await rpc("admin_web_signups", { p_period: period, p_count: period === "day" ? 30 : 12 });
    const max = Math.max(1, ...rows.map(r => r[metric]));
    const chart = el("div", "chart");
    rows.forEach(r => { const b = el("div", "bar" + (r[metric] ? "" : " zero")); b.style.height = Math.max(2, (r[metric] / max) * 100) + "%"; b.title = r.bucket + ": " + r[metric]; chart.append(b); });
    const total = rows.reduce((a, r) => a + r[metric], 0);
    const axis = el("div", "axis"); axis.append(el("span", null, rows[0]?.bucket || ""), el("span", null, "peak " + max + " · total " + total), el("span", null, rows[rows.length - 1]?.bucket || ""));
    const seg = el("div", "seg");
    [["users", "New users"], ["quests", "New quests"], ["requests", "Join requests"]].forEach(([k, l]) => seg.append(btn(l, () => { metric = k; draw(); }, "small " + (metric === k ? "" : "ghost"))));
    [["day", "Last 30 days"], ["month", "Last 12 months"]].forEach(([k, l]) => seg.append(btn(l, () => { period = k; draw(); }, "small " + (period === k ? "" : "ghost"))));
    chartBox.replaceChildren(seg, chart, axis);
  }
  body.replaceChildren(el("h2", null, "Right now"), tiles, el("h2", null, "Growth"), chartBox);
  const note = el("p"); note.style.marginTop = "18px"; note.textContent = "Dates use South African time. Daily active users and crash counts live in the Firebase console (Analytics and Crashlytics).";
  body.append(note);
  await draw();
}

// ---------- users ----------
async function users(body) {
  const q = field("search", "Search name, email or user id"); const list = el("div");
  const go = btn("Search", () => load(), "small");
  q.onkeydown = e => { if (e.key === "Enter") load(); };
  const bar = el("div"); bar.style.cssText = "display:flex;gap:8px"; q.style.margin = "0"; bar.append(q, go);
  body.replaceChildren(bar, list);
  async function load() {
    list.replaceChildren(el("p", null, "Loading…"));
    const rows = await rpc("admin_web_users", { p_q: q.value, p_limit: 50 });
    if (!rows.length) return list.replaceChildren(el("p", null, "No users found."));
    list.replaceChildren(...rows.map(u => {
      const r = el("div", "row"); r.style.cursor = "pointer"; const m = el("div", "main");
      const n = el("div", "name", u.first_name || "(no name)");
      if (u.banned) n.append(pill("banned", "bad")); else if (u.suspended) n.append(pill("suspended", "warn"));
      if (u.verified) n.append(pill("verified", "ok"));
      if (u.reports_against) n.append(pill(u.reports_against + " report" + (u.reports_against > 1 ? "s" : ""), "warn"));
      m.append(n, el("div", "sub", (u.email || "") + " · joined " + fmt(u.created_at)), el("div", "sub", u.quests + " quests hosted · " + u.requests + " join requests"));
      r.append(m, btn("Open", () => userView(body, u.id), "ghost small")); r.onclick = () => userView(body, u.id); return r;
    }));
  }
  await load();
}

async function userView(body, id) {
  body.replaceChildren(el("p", null, "Loading…"));
  const u = await rpc("admin_web_user", { p_user: id });
  const back = btn("← Back to users", () => dashboard(), "ghost small");
  const kv = el("div", "kv");
  [["Name", u.first_name], ["Email", u.email], ["City", u.city], ["Joined", fmt(u.created_at)], ["Last sign-in", fmt(u.last_sign_in_at)],
   ["Verified", u.verified ? "Yes" : "No"], ["Status", u.banned ? "Banned permanently" : (u.banned_until && new Date(u.banned_until) > new Date()) ? "Suspended until " + fmt(u.banned_until) : "Active"],
   ["Bio", u.bio || "-"], ["User id", u.id]].forEach(([k, v]) => kv.append(el("div", null, k), el("div", null, v || "-")));
  const acts = el("div", "btns");
  const blocked = u.banned || (u.banned_until && new Date(u.banned_until) > new Date());
  if (u.is_admin) acts.append(el("p", null, "This account is an admin and can't be banned here."));
  else if (blocked) acts.append(btn("Lift ban / suspension", async () => {
    if (!await ask("Lift restrictions?", "They will be able to sign in again.", [], "Lift", false)) return;
    await rpc("admin_web_set_ban", { p_user: id, p_ban: false, p_reason: null, p_days: null }); userView(body, id);
  }));
  else {
    acts.append(btn("Suspend…", async () => {
      const a = await ask("Suspend user", "Temporary. They are locked out until the days pass.", [{ kind: "number", ph: "Days (1–3650)" }, { kind: "area", ph: "Reason (required)" }], "Suspend", true);
      if (!a) return; const days = parseInt(a[0], 10); if (!days || a[1].length < 3) return alert("Enter days and a reason.");
      await rpc("admin_web_set_ban", { p_user: id, p_ban: true, p_reason: a[1], p_days: days }); userView(body, id);
    }, "ghost"), btn("Ban permanently…", async () => {
      const a = await ask("Ban permanently", "They are signed out and cannot log in again.", [{ kind: "area", ph: "Reason (required)" }], "Ban", true);
      if (!a) return; if (a[0].length < 3) return alert("Enter a reason.");
      await rpc("admin_web_set_ban", { p_user: id, p_ban: true, p_reason: a[0], p_days: null }); userView(body, id);
    }, "danger"));
  }
  const sec = (title, items, render) => { const w = el("div"); w.append(el("h2", null, title)); if (!items.length) w.append(el("p", null, "None.")); items.forEach(i => w.append(render(i))); return w; };
  const line = (a, b) => { const r = el("div", "row"); const m = el("div", "main"); m.append(el("div", "name", a), el("div", "sub", b)); r.append(m); return r; };
  body.replaceChildren(back, el("h1", null, u.first_name || "User"), kv, acts,
    sec("Quests hosted", u.quests, q => line(q.title, fmt(q.starts_at) + " · " + q.status)),
    sec("Reports against this user", u.reports, r => line((r.category || r.reason) + " · " + r.status, (r.details || "") + " · " + fmt(r.created_at))),
    sec("Admin history", u.actions, a => line(a.action, (a.note || "") + " · " + fmt(a.created_at))));
}

// ---------- quests ----------
async function quests(body) {
  body.replaceChildren(el("p", null, "Loading…"));
  const rows = await rpc("admin_web_quests", { p_limit: 100 });
  body.replaceChildren(el("h2", null, rows.length + " most recent quests"), ...rows.map(q => {
    const r = el("div", "row"); const m = el("div", "main");
    m.append(el("div", "name", q.title), el("div", "sub", q.category + " · " + q.place + " · " + fmt(q.starts_at)), el("div", "sub", "Host: " + (q.host_name || "?") + " · " + q.requests + " requests · " + q.spots + " spots · " + q.status));
    r.append(m, btn("Remove", async () => {
      const a = await ask("Remove this quest?", q.title, [{ kind: "area", ph: "Reason (required)" }], "Remove", true);
      if (!a) return; if (a[0].length < 3) return alert("Enter a reason.");
      await rpc("admin_web_remove_quest", { p_quest: q.id, p_reason: a[0] }); quests(body);
    }, "ghost small")); return r;
  }));
}

// ---------- reports ----------
async function reports(body) {
  body.replaceChildren(el("p", null, "Loading…"));
  const rows = await rpc("admin_web_reports");
  if (!rows.length) return body.replaceChildren(el("h2", null, "No open reports"), el("p", null, "Nothing waiting."));
  body.replaceChildren(el("h2", null, rows.length + " open report" + (rows.length > 1 ? "s" : "")), ...rows.map(r => {
    const c = el("div", "reportcard");
    c.append(el("div", "name", (r.category || "Report") + " · " + (r.reason || "")), el("div", "sub", fmt(r.created_at) + " · from " + (r.reporter_name || "?")));
    c.append(el("p", null, r.details || "(no details)"));
    c.append(el("div", "sub", "About: " + (r.reported_name || "no user") + (r.reported_banned ? " (already banned)" : "") + (r.quest_title ? " · quest: " + r.quest_title : "")));
    const b = el("div", "btns");
    const act = async (dismiss, ban, rem) => { await rpc("admin_resolve_report", { rid: r.id, dismiss, ban_user: ban, remove_quest: rem }); reports(body); };
    b.append(btn("Dismiss", () => act(true, false, false), "ghost small"), btn("Close, no penalty", () => act(false, false, false), "ghost small"));
    if (r.reported_user_id && !r.reported_banned) b.append(btn("Ban user", async () => { if (await ask("Ban " + (r.reported_name || "user") + "?", "Permanent. Closes the report.", [], "Ban", true)) act(false, true, false); }, "danger small"));
    if (r.quest_id) b.append(btn("Remove quest", async () => { if (await ask("Remove quest?", r.quest_title, [], "Remove", true)) act(false, false, true); }, "danger small"));
    c.append(b); return c;
  }));
}

sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT") loginView(); });
start();
window.addEventListener("unhandledrejection", e => { alert("Error: " + (e.reason && e.reason.message || e.reason)); });
