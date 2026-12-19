// Cleopatra admin panel. Static page; all power comes from server-side checks (admin + 2-step login).
const SUPABASE_URL = "https://eneluwznshigyltrrotr.supabase.co";
// Public anon key: safe to expose. Every admin function refuses anyone who is not an admin with 2-step login.
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVuZWx1d3puc2hpZ3lsdHJyb3RyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNzMyMDgsImV4cCI6MjExMjk0OTIwOH0.7_EN2c5cVzNDrFmxKYfN9mtG36WUQR2Q8FWajXJFvT8";
const sb = supabase.createClient(SUPABASE_URL, ANON, { auth: { persistSession: true, autoRefreshToken: true } });
const app = document.getElementById("app");


// ---------- tiny DOM helpers (textContent only: user data is never parsed as HTML) ----------
const NS = "http://www.w3.org/2000/svg";
const ICONS = {
  home: "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  compass: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36z",
  scan: "M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01",
  flag: "M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7",
  out: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  up: "M7 17L17 7M7 7h10v10", down: "M7 7l10 10M17 7v10H7", x: "M18 6L6 18M6 6l12 12", check: "M20 6L9 17l-5-5",
  msg: "M7.9 20A9 9 0 1 0 4 16.1L2 22z", shield: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
  ban: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM4.9 4.9l14.2 14.2", search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  pin: "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6",
};
function ic(name) { const s = document.createElementNS(NS, "svg"); s.setAttribute("class", "i"); s.setAttribute("viewBox", "0 0 24 24"); const p = document.createElementNS(NS, "path"); p.setAttribute("d", ICONS[name] || ""); s.append(p); return s; }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function btn(label, onclick, cls, icon) { const b = el("button", "b " + (cls || "")); b.type = "button"; if (icon) b.append(ic(icon)); b.append(label); b.onclick = onclick; return b; }
function field(type, ph, extra) { const i = el("input"); i.type = type; i.placeholder = ph; Object.assign(i, extra || {}); return i; }
function show(...nodes) { app.replaceChildren(...nodes); }
function fmt(iso) { return iso ? new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "never"; }
function fmtD(iso) { return iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "-"; }
function pill(text, kind) { return el("span", "pill " + (kind || ""), text); }
function httpsOnly(u) { return typeof u === "string" && /^https:\/\//.test(u) ? u : ""; }
function avatar(u, big) {
  const a = el("div", "av"); const src = httpsOnly(u.avatar_url);
  if (src) { const i = el("img"); i.src = src; i.alt = ""; i.onerror = () => { i.remove(); a.textContent = (u.first_name || "?")[0].toUpperCase(); }; a.append(i); } else a.textContent = (u.first_name || "?")[0].toUpperCase();
  return a;
}
function toast(msg, bad) { const t = el("div", "toast" + (bad ? " bad" : ""), msg); document.getElementById("toasts").append(t); setTimeout(() => t.remove(), 3200); }
function skeleton(n, h) { const w = el("div"); for (let i = 0; i < (n || 3); i++) { const s = el("div", "sk"); s.style.height = (h || 70) + "px"; s.style.marginBottom = "12px"; w.append(s); } return w; }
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
function authBox(...nodes) { const lg = el("img", "lg"); lg.src = "img/logo-192.png"; lg.alt = ""; const b = el("div", "authbox"); b.append(lg, ...nodes); const w = el("div", "auth"); w.append(b); show(w); return b; }

// ---------- flow: login -> 2-step -> admin check -> dashboard ----------
async function start() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return loginView();
  return afterLogin();
}

function loginView(msg) {
  const email = field("email", "Email", { autocomplete: "username" }), pw = field("password", "Password", { autocomplete: "current-password" });
  const err = el("div", "err", msg || "");
  const go = btn("Continue", async () => {
    go.disabled = true; err.textContent = "";
    const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pw.value });
    if (error) { err.textContent = "Wrong email or password."; go.disabled = false; return; }
    afterLogin();
  }, "wide");
  pw.onkeydown = e => { if (e.key === "Enter") go.click(); };
  authBox(el("h1", null, "Admin sign in"), el("p", null, "Admins only. You will also need your authenticator code."), email, pw, go, err);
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
  const code = field("text", "123456", { inputMode: "numeric", maxLength: 6, autocomplete: "one-time-code" }); const err = el("div", "err");
  const go = btn("Verify", async () => {
    go.disabled = true; err.textContent = "";
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: code.value.trim() });
    if (error) { err.textContent = "That code didn't work. Try the newest one."; go.disabled = false; return; }
    gate();
  }, "wide");
  code.onkeydown = e => { if (e.key === "Enter") go.click(); };
  authBox(el("h1", null, "Enter your code"), el("p", null, "Open your authenticator app and type the 6-digit code for Cleopatra."), code, go, err, btn("Sign out", signOut, "ghost sm")); code.focus();
}

async function enrollView(allFactors) {
  for (const x of allFactors) if (x.status === "unverified") await sb.auth.mfa.unenroll({ factorId: x.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Cleopatra admin " + Date.now() });
  if (error) return authBox(el("h1", null, "2-step setup unavailable"), el("p", null, error.message), btn("Sign out", signOut, "ghost sm"));
  const img = el("img", "qr"); img.src = data.totp.qr_code; img.alt = "QR code";
  const code = field("text", "123456", { inputMode: "numeric", maxLength: 6 }); const err = el("div", "err");
  const go = btn("Turn on 2-step", async () => {
    go.disabled = true; err.textContent = "";
    const { error: e2 } = await sb.auth.mfa.challengeAndVerify({ factorId: data.id, code: code.value.trim() });
    if (e2) { err.textContent = "That code didn't work."; go.disabled = false; return; }
    gate();
  }, "wide");
  const secret = el("p"); secret.append("Can't scan? Type this key into your app: ", el("code", null, data.totp.secret));
  authBox(el("h1", null, "Set up 2-step login"), el("p", null, "Scan this with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy), then enter the 6-digit code it shows."), img, secret, code, go, err, btn("Sign out", signOut, "ghost sm"));
}

let adminEmail = "";
async function gate() {
  try { await rpc("admin_web_stats"); }
  catch (e) { return authBox(el("h1", null, "Not allowed"), el("p", null, "This account is not an admin."), btn("Sign out", signOut)); }
  try { const { data } = await sb.auth.getUser(); adminEmail = data?.user?.email || ""; } catch (e) {}
  shell();
}

// ---------- shell ----------
let tab = "overview", badges = {};
const NAV = [["overview", "Overview", "home"], ["users", "Users", "users"], ["quests", "Quests", "compass"], ["verify", "Verify", "scan"], ["reports", "Reports", "flag"]];
let content;
function shell() {
  const side = el("aside", "side"); const brand = el("div", "brand"); const lg = el("img"); lg.src = "img/logo-64.png"; lg.alt = "";
  const bt = el("div"); bt.append("Cleopatra", el("small", null, "Admin")); brand.append(lg, bt); side.append(brand);
  NAV.forEach(([k, label, icon]) => {
    const b = el("button", "nav" + (tab === k ? " on" : "")); b.dataset.k = k; b.append(ic(icon), label);
    const n = el("span", "n"); n.hidden = true; b.append(n); b.onclick = () => go(k); side.append(b);
  });
  side.append(el("div", "sp")); const who = el("div", "who", adminEmail); side.append(who);
  const out = el("button", "nav out"); out.append(ic("out"), "Sign out"); out.onclick = signOut; side.append(out);
  content = el("main", "main");
  const mtop = el("div", "mtop"); const mb = el("div", "brand"); const l2 = el("img"); l2.src = "img/logo-64.png"; l2.style.width = "32px"; l2.style.height = "32px"; l2.style.borderRadius = "10px"; l2.alt = ""; mb.append(l2, "Cleopatra Admin");
  mtop.append(mb, btn("Sign out", signOut, "ghost sm")); content.append(mtop);
  const view = el("div", "view"); view.id = "view"; content.append(view);
  const sh = el("div", "shell"); sh.append(side, content); show(sh);
  go(tab); refreshBadges();
}
function go(k) {
  tab = k; document.querySelectorAll(".nav[data-k]").forEach(b => b.classList.toggle("on", b.dataset.k === k));
  const v = document.getElementById("view"); const nv = el("div", "view"); nv.id = "view"; v.replaceWith(nv); window.scrollTo(0, 0);
  nv.append(skeleton(3, 90));
  ({ overview, users, quests, verify, reports }[k])(nv).catch(e => nv.replaceChildren(el("p", "err", "Error: " + e.message)));
}
async function refreshBadges() {
  try { const s = await rpc("admin_web_stats"); badges = { verify: s.verif_pending, reports: s.reports_open }; } catch (e) { return; }
  document.querySelectorAll(".nav[data-k]").forEach(b => { const n = b.querySelector(".n"); const c = badges[b.dataset.k] || 0; if (n) { n.textContent = c; n.hidden = !c; } });
}
function pageHead(title, sub, right) { const h = el("div", "ph"); const l = el("div"); l.append(el("h1", null, title)); if (sub) l.append(el("p", null, sub)); h.append(l); if (right) h.append(right); return h; }
function segment(opts, cur, on) { const s = el("div", "seg"); opts.forEach(([k, l]) => { const b = el("button", k === cur ? "on" : "", l); b.type = "button"; b.onclick = () => { s.querySelectorAll("button").forEach(x => x.classList.remove("on")); b.classList.add("on"); on(k); }; s.append(b); }); return s; }

// ---------- overview ----------
function delta(series) {
  const a = series.slice(-7).reduce((x, y) => x + y, 0), b = series.slice(-14, -7).reduce((x, y) => x + y, 0);
  const d = el("span", "delta"); if (b === 0 && a === 0) { d.className = "delta eq"; d.textContent = "no change"; return d; }
  if (b === 0) { d.className = "delta up"; d.append(ic("up"), "new"); return d; }
  const pc = Math.round((a - b) / b * 100); d.className = "delta " + (pc > 0 ? "up" : pc < 0 ? "dn" : "eq"); d.append(ic(pc >= 0 ? "up" : "down"), Math.abs(pc) + "% vs last week"); return d;
}
function areaChart(rows, key) {
  const w = 800, h = 240, pl = 34, pb = 26, pt = 10, pr = 8; const vals = rows.map(r => r[key] || 0); const max = Math.max(4, ...vals);
  const wrap = el("div", "chartw"); const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("preserveAspectRatio", "none");
  const mk = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); svg.append(e); return e; };
  const x = i => pl + (rows.length <= 1 ? 0 : i / (rows.length - 1)) * (w - pl - pr), y = v => pt + (1 - v / max) * (h - pt - pb);
  for (let g = 0; g <= 4; g++) { const v = Math.round(max * g / 4), yy = y(max * g / 4); mk("line", { x1: pl, x2: w - pr, y1: yy, y2: yy, stroke: "currentColor", "stroke-opacity": ".1" }); const t = mk("text", { x: pl - 6, y: yy + 4, "text-anchor": "end", "font-size": 11, fill: "currentColor", "fill-opacity": ".55" }); t.textContent = v; }
  const pts = vals.map((v, i) => [x(i), y(v)]);
  if (pts.length) { const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    mk("path", { d: line + ` L${pts[pts.length - 1][0]} ${h - pb} L${pts[0][0]} ${h - pb}Z`, fill: "#2340C8", "fill-opacity": ".13" });
    mk("path", { d: line, fill: "none", stroke: "#2340C8", "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round", "vector-effect": "non-scaling-stroke" }); }
  const step = Math.max(1, Math.ceil(rows.length / 6));
  rows.forEach((r, i) => { if (i % step === 0 || i === rows.length - 1) { const t = mk("text", { x: x(i), y: h - 6, "text-anchor": i === 0 ? "start" : i === rows.length - 1 ? "end" : "middle", "font-size": 11, fill: "currentColor", "fill-opacity": ".55" }); t.textContent = r.bucket; } });
  const dotEl = mk("circle", { r: 5, fill: "#2340C8", stroke: "#fff", "stroke-width": 2, opacity: 0 });
  const tip = el("div", "tip"); wrap.append(svg, tip);
  svg.addEventListener("pointermove", e => {
    if (!rows.length) return; const r = svg.getBoundingClientRect(); const rel = (e.clientX - r.left) / r.width * w; let i = Math.round((rel - pl) / (w - pl - pr) * (rows.length - 1)); i = Math.max(0, Math.min(rows.length - 1, i));
    dotEl.setAttribute("cx", x(i)); dotEl.setAttribute("cy", y(vals[i])); dotEl.setAttribute("opacity", 1);
    tip.textContent = rows[i].bucket + ": " + vals[i]; tip.style.left = (x(i) / w * r.width) + "px"; tip.style.top = (y(vals[i]) / h * r.height) + "px"; tip.style.opacity = 1;
  });
  svg.addEventListener("pointerleave", () => { dotEl.setAttribute("opacity", 0); tip.style.opacity = 0; });
  return wrap;
}
async function overview(body) {
  const [s, series] = await Promise.all([rpc("admin_web_stats"), rpc("admin_web_signups", { p_period: "day", p_count: 30 })]);
  const col = k => series.map(r => r[k] || 0);
  const kpis = el("div", "kpis");
  const kpi = (label, value, icon, d, warn) => { const c = el("div", "card kpi" + (warn && value > 0 ? " warn" : "")); const l = el("div", "l"); l.append(ic(icon), label); c.append(l, el("b", null, String(value ?? 0))); if (d) c.append(d); return c; };
  kpis.append(kpi("Total users", s.users_total, "users", delta(col("users"))), kpi("Total quests", s.quests_total, "compass", delta(col("quests"))), kpi("Join requests", s.requests_total, "msg", delta(col("requests"))), kpi("Verified users", s.verified, "shield"));
  const q2 = el("div", "kpis");
  const act = (label, v, icon, k) => { const c = kpi(label, v, icon, null, true); c.style.cursor = "pointer"; c.onclick = () => go(k); return c; };
  q2.append(act("Verifications waiting", s.verif_pending, "scan", "verify"), act("Open reports", s.reports_open, "flag", "reports"), kpi("Upcoming quests", s.quests_upcoming, "pin"), kpi("Banned users", s.banned, "ban"));
  const chartCard = el("div", "card"); const chartBox = el("div"); let metric = "users", range = "30d";
  const head = el("div", "chead"); head.append(el("h2", null, "Growth"));
  const ctl = el("div"); ctl.style.cssText = "display:flex;gap:10px;flex-wrap:wrap";
  async function draw() {
    chartBox.replaceChildren(skeleton(1, 240));
    const rows = range === "12m" ? await rpc("admin_web_signups", { p_period: "month", p_count: 12 }) : await rpc("admin_web_signups", { p_period: "day", p_count: { "7d": 7, "30d": 30, "90d": 90 }[range] });
    const total = rows.reduce((a, r) => a + (r[metric] || 0), 0);
    chartBox.replaceChildren(el("p", "sub", total + " in this period · dates use South African time"), areaChart(rows, metric));
  }
  ctl.append(segment([["users", "Users"], ["quests", "Quests"], ["requests", "Requests"]], metric, k => { metric = k; draw(); }), segment([["7d", "7d"], ["30d", "30d"], ["90d", "90d"], ["12m", "12m"]], range, k => { range = k; draw(); }));
  head.append(ctl); chartCard.append(head, chartBox);
  const mini = el("div", "mini"); [["New users, 24 h", s.users_24h], ["New users, 7 d", s.users_7d], ["New users, 30 d", s.users_30d], ["New quests, 7 d", s.quests_7d], ["Requests, 7 d", s.requests_7d], ["Messages, 24 h", s.messages_24h]].forEach(([l, v]) => { const d = el("div"); d.append(el("b", null, String(v ?? 0)), el("span", null, l)); mini.append(d); });
  chartCard.append(mini);
  const note = el("p", "sub"); note.style.marginTop = "14px"; note.textContent = "Daily active users and crash counts live in the Firebase console (Analytics and Crashlytics).";
  body.replaceChildren(pageHead("Overview", "How Cleopatra is doing"), kpis, q2, chartCard, note); badges = { verify: s.verif_pending, reports: s.reports_open }; refreshBadges();
  await draw();
}

// ---------- users ----------
async function users(body) {
  let rows = [], filter = "all", term = "";
  const q = field("search", "Search name, email or user id"); const chips = el("div", "chips"); const tools = el("div", "tools"); const card = el("div", "card tw");
  q.onkeydown = e => { if (e.key === "Enter") load(); };
  [["all", "All"], ["verified", "Verified"], ["banned", "Banned"], ["reported", "Reported"]].forEach(([k, l]) => { const c = el("button", "chip" + (k === filter ? " on" : ""), l); c.type = "button"; c.onclick = () => { filter = k; chips.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === c)); paint(); }; chips.append(c); });
  tools.append(q, chips);
  body.replaceChildren(pageHead("Users", "Search, review and manage members"), tools, card);
  function paint() {
    const list = rows.filter(u => filter === "all" || (filter === "verified" && u.verified) || (filter === "banned" && (u.banned || u.suspended)) || (filter === "reported" && u.reports_against > 0));
    if (!list.length) return card.replaceChildren(el("p", null, "No users match."));
    const t = el("table", "tbl"); const th = el("tr"); ["Member", "Status", "Joined", "Quests", "Requests"].forEach((h, i) => { const c = el("th", i > 1 ? "hm" : "", h); th.append(c); }); t.append(th);
    list.forEach(u => {
      const r = el("tr", "r"); const c1 = el("td"); const w = el("div", "who2"); const nm = el("div"); nm.append(el("b", null, u.first_name || "(no name)"), el("span", "sub", u.email || "")); w.append(avatar(u), nm); c1.append(w);
      const c2 = el("td"); if (u.banned) c2.append(pill("banned", "bad")); else if (u.suspended) c2.append(pill("suspended", "warn")); if (u.verified) c2.append(pill("verified", "ok")); if (u.reports_against) c2.append(pill(u.reports_against + " report" + (u.reports_against > 1 ? "s" : ""), "warn")); if (!c2.childNodes.length) c2.append(el("span", "sub", "Active"));
      r.append(c1, c2, el("td", "hm", fmtD(u.created_at)), el("td", "hm", String(u.quests)), el("td", "hm", String(u.requests))); r.onclick = () => drawer(u.id, () => load()); t.append(r);
    });
    card.replaceChildren(t);
  }
  async function load() { card.replaceChildren(skeleton(5, 56)); rows = await rpc("admin_web_users", { p_q: q.value, p_limit: 100 }); paint(); }
  await load();
}

async function drawer(id, onChange) {
  const scrim = el("div", "scrim"), dr = el("div", "drawer"); const close = () => { scrim.remove(); dr.remove(); };
  scrim.onclick = close; document.body.append(scrim, dr); dr.append(skeleton(4, 80));
  async function render() {
    let u; try { u = await rpc("admin_web_user", { p_user: id }); } catch (e) { dr.replaceChildren(el("p", "err", e.message)); return; }
    const blocked = u.banned || (u.banned_until && new Date(u.banned_until) > new Date());
    const dh = el("div", "dh"); const t = el("div"); t.append(el("h1", null, u.first_name || "User"), el("span", "sub", u.email || "")); dh.append(avatar(u), t); const x = btn("", close, "ghost sm", "x"); x.style.marginLeft = "auto"; dh.append(x);
    const pills = el("div"); pills.style.marginBottom = "14px"; if (u.verified) pills.append(pill("verified", "ok")); if (u.banned) pills.append(pill("banned", "bad")); else if (blocked) pills.append(pill("suspended", "warn")); if (u.is_admin) pills.append(pill("admin"));
    const kv = el("div", "card kv");
    [["City", u.city], ["Joined", fmt(u.created_at)], ["Last sign-in", fmt(u.last_sign_in_at)], ["Status", u.banned ? "Banned permanently" : blocked ? "Suspended until " + fmt(u.banned_until) : "Active"], ["Bio", u.bio], ["User id", u.id]].forEach(([k, v]) => kv.append(el("div", null, k), el("div", null, v || "-")));
    const acts = el("div"); acts.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;margin:14px 0";
    const done = msg => { toast(msg); onChange && onChange(); render(); refreshBadges(); };
    if (u.is_admin) acts.append(el("p", "sub", "This account is an admin and can't be banned here."));
    else if (blocked) acts.append(btn("Lift ban or suspension", async () => { if (!await ask("Lift restrictions?", "They will be able to sign in again.", [], "Lift")) return; await rpc("admin_web_set_ban", { p_user: id, p_ban: false, p_reason: null, p_days: null }); done("Restrictions lifted"); }, "ok"));
    else acts.append(btn("Suspend…", async () => {
      const a = await ask("Suspend user", "Temporary. They are locked out until the days pass.", [{ kind: "number", ph: "Days (1 to 3650)" }, { kind: "area", ph: "Reason (required)" }], "Suspend", true);
      if (!a) return; const days = parseInt(a[0], 10); if (!days || a[1].length < 3) return toast("Enter days and a reason", true);
      await rpc("admin_web_set_ban", { p_user: id, p_ban: true, p_reason: a[1], p_days: days }); done("User suspended");
    }, "ghost"), btn("Ban permanently…", async () => {
      const a = await ask("Ban permanently", "They are signed out and cannot log in again.", [{ kind: "area", ph: "Reason (required)" }], "Ban", true);
      if (!a) return; if (a[0].length < 3) return toast("Enter a reason", true);
      await rpc("admin_web_set_ban", { p_user: id, p_ban: true, p_reason: a[0], p_days: null }); done("User banned");
    }, "danger", "ban"));
    const sec = (title, items, f) => { const w = el("div"); w.style.marginTop = "18px"; w.append(el("h2", null, title)); if (!items.length) w.append(el("p", "sub", "None.")); else { const c = el("div", "card"); items.forEach(i => c.append(f(i))); w.append(c); } return w; };
    const line = (a, b) => { const r = el("div", "line"); r.append(el("b", null, a), el("span", "sub", b)); return r; };
    dr.replaceChildren(dh, pills, kv, acts,
      sec("Quests hosted", u.quests, q => line(q.title, fmt(q.starts_at) + " · " + q.status)),
      sec("Reports against this user", u.reports, r => line((r.category || r.reason) + " · " + r.status, (r.details || "") + " · " + fmt(r.created_at))),
      sec("Admin history", u.actions, a => line(a.action, (a.note || "") + " · " + fmt(a.created_at))));
  }
  await render();
}

// ---------- quests ----------
async function quests(body) {
  const rows = await rpc("admin_web_quests", { p_limit: 100 });
  const g = el("div", "qgrid");
  rows.forEach(q => {
    const c = el("div", "card qcard"); const cv = el("div", "cv"); const src = httpsOnly(q.cover_url); if (src) { const i = el("img"); i.src = src; i.alt = ""; i.loading = "lazy"; cv.append(i); } cv.append(pill(q.category || "Quest"));
    const bd = el("div", "bd"); bd.append(el("b", null, q.title), el("span", "sub", (q.place || "") + " · " + fmt(q.starts_at)), el("span", "sub", "Host: " + (q.host_name || "?") + " · " + q.requests + " requests · " + q.spots + " spots"));
    const ft = el("div", "ft"); ft.append(pill(q.status, q.status === "open" ? "ok" : ""), btn("Remove", async () => {
      const a = await ask("Remove this quest?", q.title, [{ kind: "area", ph: "Reason (required)" }], "Remove", true);
      if (!a) return; if (a[0].length < 3) return toast("Enter a reason", true);
      await rpc("admin_web_remove_quest", { p_quest: q.id, p_reason: a[0] }); toast("Quest removed"); quests(body);
    }, "ghost sm", "trash")); bd.append(ft); c.append(cv, bd); g.append(c);
  });
  body.replaceChildren(pageHead("Quests", rows.length + " most recent"), rows.length ? g : el("p", null, "No quests yet."));
}

// ---------- selfie verification ----------
let vKey = null;
async function verify(body) {
  const rows = await rpc("admin_web_verifications");
  if (vKey) { document.removeEventListener("keydown", vKey); vKey = null; }
  if (!rows.length) { const e = el("div", "card empty"); const b = el("div", "big"); b.append(ic("check")); e.append(b, el("h2", null, "All caught up"), el("p", null, "No verifications waiting.")); return body.replaceChildren(pageHead("Verify", "Compare live selfies with profile photos"), e); }
  let i = 0;
  async function render() {
    const v = rows[i]; const wrap = el("div");
    const pair = el("div", "vq"); const f1 = el("figure"), f2 = el("figure");
    const { data } = await sb.storage.from("verification").createSignedUrl(v.path, 600);
    const a = el("img"); if (data?.signedUrl) a.src = data.signedUrl; a.alt = "Live selfie"; const b = el("img"); b.src = httpsOnly(v.avatar_url); b.alt = "Profile photo";
    f1.append(a, el("figcaption", null, "Live selfie")); f2.append(b, el("figcaption", null, "Profile photo")); pair.append(f1, f2);
    const info = el("p", "sub", (v.first_name || "Member") + " · submitted " + fmt(v.created_at) + " · " + (i + 1) + " of " + rows.length);
    const act = async approve => { try { await rpc("admin_review_verification", { rid: v.id, approve }); await sb.storage.from("verification").remove([v.path]); } catch (e) { return toast(e.message, true); } toast(approve ? "Approved" : "Rejected"); verify(body); refreshBadges(); };
    const bar = el("div", "vbar"); const hint = el("span", "sub"); hint.append("Shortcuts: ", el("kbd", null, "A"), " approve · ", el("kbd", null, "R"), " reject");
    const btns = el("div", "btns"); btns.append(btn("Reject", () => act(false), "danger", "x"), btn("Approve", () => act(true), "ok", "check")); bar.append(hint, btns);
    wrap.append(info, pair, bar, el("p", "sub", "Approve only if it is clearly the same person, in a real photo (not a screen or a printout). The selfie is deleted after your decision."));
    body.replaceChildren(pageHead("Verify", rows.length + " waiting"), wrap);
    vKey = e => { if (!document.getElementById("view")?.contains(wrap) || e.target.closest("input,textarea,dialog")) return; if (e.key === "a" || e.key === "A") act(true); if (e.key === "r" || e.key === "R") act(false); };
    document.addEventListener("keydown", vKey);
  }
  await render();
}

// ---------- reports ----------
async function reports(body) {
  const rows = await rpc("admin_web_reports");
  if (!rows.length) { const e = el("div", "card empty"); const b = el("div", "big"); b.append(ic("check")); e.append(b, el("h2", null, "No open reports"), el("p", null, "Nothing waiting.")); return body.replaceChildren(pageHead("Reports", "Review what members flag"), e); }
  const list = rows.map(r => {
    const c = el("div", "card rc"); const top = el("div", "top"); const l = el("div"); l.append(el("b", null, (r.category || "Report") + (r.reason ? " · " + r.reason : "")), el("div", "sub", fmt(r.created_at) + " · from " + (r.reporter_name || "?"))); top.append(l);
    const tg = el("div"); tg.append(pill(r.reported_name || "no user", r.reported_banned ? "bad" : "")); if (r.quest_title) tg.append(pill("quest: " + r.quest_title)); top.append(tg);
    c.append(top, el("p", null, r.details || "(no details)"));
    const b = el("div", "btns"); const act = async (dismiss, ban, rem, msg) => { await rpc("admin_resolve_report", { rid: r.id, dismiss, ban_user: ban, remove_quest: rem }); toast(msg); reports(body); refreshBadges(); };
    b.append(btn("Dismiss", () => act(true, false, false, "Dismissed"), "ghost sm"), btn("Close, no penalty", () => act(false, false, false, "Closed"), "ghost sm"));
    if (r.reported_user_id && !r.reported_banned) b.append(btn("Ban user", async () => { if (await ask("Ban " + (r.reported_name || "user") + "?", "Permanent. Closes the report.", [], "Ban", true)) act(false, true, false, "User banned"); }, "danger sm", "ban"));
    if (r.quest_id) b.append(btn("Remove quest", async () => { if (await ask("Remove quest?", r.quest_title, [], "Remove", true)) act(false, false, true, "Quest removed"); }, "danger sm", "trash"));
    c.append(b); return c;
  });
  body.replaceChildren(pageHead("Reports", rows.length + " open"), ...list);
}

sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT") loginView(); });
start();
window.addEventListener("unhandledrejection", e => { toast("Error: " + (e.reason && e.reason.message || e.reason), true); });
