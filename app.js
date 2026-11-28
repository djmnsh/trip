// הטיול שלנו — trip planner (Firebase: Google sign-in, Firestore realtime; Claude sends encrypted updates via inbox.json)
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut }
  from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, doc, collection, onSnapshot, setDoc, addDoc, updateDoc, deleteDoc, getDoc, writeBatch, arrayUnion }
  from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAaZntXGJ0C6AaYqywatw0w3m9GsimQXpI",
  authDomain: "levi-trip.firebaseapp.com",
  projectId: "levi-trip",
  storageBucket: "levi-trip.firebasestorage.app",
  messagingSenderId: "230680977281",
  appId: "1:230680977281:web:8332220909c652b58e9280"
};
const ALLOWED = ["menash1244@gmail.com", "gal.ayalon2@gmail.com"];
const PROJECT_URL = "https://claude.ai/project/01a1f0a6-e9e4-75eb-955e-39876722554c";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
let db;
try { db = initializeFirestore(app, { localCache: persistentLocalCache() }); }
catch { db = initializeFirestore(app, {}); }
const T = (p) => doc(db, "trip/main" + (p ? "/" + p : ""));
const C = (name) => collection(db, "trip/main/" + name);

// ---------- helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = (n) => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
const DAYS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
const dParse = (s) => { if (!s) return null; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const dNice = (s) => { const d = dParse(s); return d ? `${d.getDate()} ב${MONTHS[d.getMonth()]}` : "—"; };
const dShort = (s) => { const d = dParse(s); return d ? `${d.getDate()}.${d.getMonth() + 1}` : "—"; };
const dDay = (s) => { const d = dParse(s); return d ? `יום ${DAYS[d.getDay()]}` : ""; };
const daysBetween = (a, b) => Math.round((dParse(b) - dParse(a)) / 864e5);
const uid = () => Math.random().toString(36).slice(2, 10);
let toastT;
function toast(msg, ms = 2200) { const t = $("#toast"); t.textContent = msg; t.hidden = false; t.style.animation = "none"; t.offsetHeight; t.style.animation = ""; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms); }
function confetti() {
  const box = document.createElement("div"); box.className = "confetti";
  const cols = ["#B84A24", "#F7C548", "#2D6E7E", "#6FA9B3", "#F4B07A"];
  for (let i = 0; i < 40; i++) { const c = document.createElement("i"); c.style.left = Math.random() * 100 + "vw"; c.style.background = cols[i % 5]; c.style.animationDelay = Math.random() * .4 + "s"; box.append(c); }
  document.body.append(box); setTimeout(() => box.remove(), 2000);
}

// ---------- icons ----------
const P = {
  home: "M3 11 12 4l9 7M5 10v10h14V10", list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  plane: "M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z",
  wallet: "M3 7a2 2 0 0 1 2-2h14v14H5a2 2 0 0 1-2-2zM3 10h18M16 15h2", map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
  pin: "M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  plus: "M12 5v14M5 12h14", phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z", x: "M18 6 6 18M6 6l12 12", upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
  bed: "M3 18V8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 11.5a1.5 1.5 0 1 0 0-.01",
  food: "M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 2-3 5s1 4 3 4v9",
  car: "M5 17h14M6 17v2M18 17v2M4 17v-5l2-5h12l2 5v5M4 12h16M8 14.5h.01M16 14.5h.01",
  party: "M4 20 9 6l9 9zM14 4l1 2M20 8l-2 1M18 3l-1 3",
  bag: "M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2", shield: "M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z",
  star: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.5 2.9 1-6.1L3.2 9.5l6.1-.9z", dots: "M5 12h.01M12 12h.01M19 12h.01",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  file: "M14 3H6v18h12V7zM14 3v4h4", trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", spark: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4", out: "M15 4h4v16h-4M10 17l5-5-5-5M15 12H3", clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"
};
const ic = (n, cls = "ic") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

const CATS = [
  { k: "flights", n: "טיסות", c: "#B84A24", i: "plane" }, { k: "hotels", n: "מלונות", c: "#2D6E7E", i: "bed" },
  { k: "food", n: "אוכל", c: "#D9822B", i: "food" }, { k: "transport", n: "נסיעות", c: "#4F7CAC", i: "car" },
  { k: "fun", n: "בילויים", c: "#8E5BC8", i: "party" }, { k: "shopping", n: "קניות", c: "#C9476E", i: "bag" },
  { k: "insurance", n: "ביטוח", c: "#3C8D5A", i: "shield" }, { k: "attractions", n: "אטרקציות", c: "#B8901C", i: "star" },
  { k: "other", n: "שונות", c: "#8A7F78", i: "dots" }
];
const CAT = Object.fromEntries(CATS.map((c) => [c.k, c]));

// ---------- illustrations ----------
function scene() {
  const wave = (y) => { let d = `M0 ${y}`; for (let i = 0; i < 8; i++) d += ` Q${i * 100 + 50} ${y - 14} ${i * 100 + 100} ${y}`; return d + " V240 H0Z"; };
  return `<svg class="scene" viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <g class="drift"><ellipse cx="300" cy="40" rx="34" ry="10" fill="#fff" opacity=".7"/><ellipse cx="90" cy="70" rx="26" ry="8" fill="#fff" opacity=".55"/></g>
  <g class="fly"><path d="M0 30 l26 -6 l10 -14 l6 2 l-5 14 l16 -3 l4 -6 l4 1 l-2 8 l-58 12z" fill="#B84A24"/></g>
  <circle class="sunc" cx="215" cy="150" r="56" fill="#F7C548"/>
  <path d="M215 186 C245 160 300 150 340 164 C360 170 380 176 400 182 V240 H215Z" fill="#4A2A1A"/>
  <g class="sway"><path d="M70 226 C66 186 62 156 74 122" stroke="#4A2A1A" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M74 122 C50 112 30 120 16 138 M74 122 C96 106 120 110 134 124 M74 122 C64 98 46 90 28 92 M74 122 C88 96 106 88 124 90" stroke="#4A2A1A" stroke-width="6" fill="none" stroke-linecap="round"/></g>
  <g class="w2"><path d="${wave(196)}" fill="#6FA9B3"/></g>
  <g class="bob"><path d="M262 194 h40 l-7 10 h-26z" fill="#fff"/><path d="M282 192 V164 L298 190Z" fill="#B84A24"/></g>
  <g class="w1"><path d="${wave(212)}" fill="#2D6E7E"/></g></svg>`;
}
const illPlane = `<svg class="ill" width="92" height="70" viewBox="0 0 92 70" aria-hidden="true"><ellipse cx="22" cy="58" rx="16" ry="5" fill="#CFE3E6"/><ellipse cx="76" cy="20" rx="12" ry="4" fill="#CFE3E6"/><path d="M8 34 l50 -10 l14 -18 l8 2 l-6 16 l12 -2 l3 -4 l4 1 l-2 6 l-80 18z" fill="#B84A24"/><circle cx="40" cy="31" r="2.2" fill="#fff"/><circle cx="48" cy="29.5" r="2.2" fill="#fff"/><circle cx="56" cy="28" r="2.2" fill="#fff"/></svg>`;
const illSuit = `<svg class="ill" width="80" height="80" viewBox="0 0 80 80" aria-hidden="true"><rect x="30" y="8" width="20" height="10" rx="4" fill="none" stroke="#33201A" stroke-width="4"/><rect x="14" y="18" width="52" height="52" rx="10" fill="#B84A24"/><rect x="14" y="34" width="52" height="5" fill="#9C3B19"/><circle cx="30" cy="52" r="7" fill="#F7C548"/><rect x="42" y="46" width="16" height="10" rx="3" fill="#6FA9B3"/></svg>`;
const illCoco = `<svg class="ill" width="80" height="80" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="48" r="26" fill="#2D6E7E"/><ellipse cx="40" cy="30" rx="18" ry="6" fill="#6FA9B3"/><path d="M46 30 L56 6" stroke="#F7C548" stroke-width="4" stroke-linecap="round"/><path d="M52 10 l10 -4 -2 9z" fill="#B84A24"/></svg>`;
const illPin = `<svg class="ill" width="70" height="80" viewBox="0 0 70 80" aria-hidden="true"><ellipse cx="35" cy="72" rx="16" ry="5" fill="#E3D2C4"/><path d="M35 70 C22 52 12 42 12 28 a23 23 0 0 1 46 0 c0 14 -10 24 -23 42z" fill="#B84A24"/><circle cx="35" cy="28" r="9" fill="#F7C548"/></svg>`;

// ---------- state ----------
const S = { user: null, trip: null, flights: [], stays: [], expenses: [], places: [], links: [], tab: "home", placeTab: "stays", routeTab: "stays", attrF: "all", openFlight: {}, openStay: {}, openAttr: {}, mapF: { flights: true, stays: true, places: true }, live: false, unsubs: [], sugg: {} };
const TABS = [["home", "בית", "home"], ["route", "מסלול", "list"], ["flights", "טיסות", "plane"], ["budget", "תקציב", "wallet"], ["map", "מפה", "map"], ["places", "מקומות", "pin"]];
// always open on the home screen

// ---------- money ----------
function toILS(amount, cur) {
  const a = +amount || 0, t = S.trip || {};
  if (cur === "THB") return a / (+t.thbPerIls || 10.25);
  if (cur === "USD") return a * (+t.usdRate || 3.7);
  if (cur === "EUR") return a * (+t.eurRate || 4);
  return a;
}
const ils = (n) => `<span class="num">₪${Math.round(n).toLocaleString("en-US")}</span>`;
function allCosts() {
  const rows = S.expenses.map((e) => ({ cat: e.cat || "other", ils: toILS(e.amount, e.cur), paid: e.paid !== false }));
  S.flights.forEach((f) => { if (+f.price) rows.push({ cat: "flights", ils: toILS(f.price, f.cur), paid: true }); });
  S.stays.forEach((s) => { if (+s.price) rows.push({ cat: "hotels", ils: toILS(s.price, s.cur), paid: s.paid === true }); });
  return rows;
}

// ---------- seed (first run) ----------
async function seedIfEmpty() {
  const snap = await getDoc(T());
  if (snap.exists()) return;
  const b = writeBatch(db);
  b.set(T(), { name: "הטיול שלנו", dest: "תאילנד", travelers: "מנש, גל ומעיין", depart: "2027-02-18", land: "2027-02-19", back: "2027-03-10", budget: 10000, currency: "THB", thbPerIls: 10.25, usdRate: 3.7, eurRate: 4, createdAt: Date.now() });
  const stays = [
    ["s1", "Little Shore", "קאו לאק", "2027-02-19", "2027-02-24", 8.6436, 98.2512],
    ["s2", "Tubkaek Sunset Beach Resort", "חוף טובקאק", "2027-02-24", "2027-02-28", 8.1164, 98.7516],
    ["s3", "Bhu Nga Thani", "ריילי", "2027-02-28", "2027-03-05", 8.0112, 98.8379],
    ["s4", "Naka Island", "נאקה איילנד", "2027-03-05", "2027-03-10", 8.0490, 98.4520]
  ];
  stays.forEach(([id, name, area, ci, co, lat, lng], i) => b.set(T("stays/" + id), { name, area, checkIn: ci, checkOut: co, lat, lng, breakfast: true, order: i, createdAt: Date.now() }));
  b.set(T("flights/f1"), { dir: "out", from: "TLV", to: "HKT", date: "2027-02-18", depTime: "", arrDate: "2027-02-19", arrTime: "14:30", createdAt: Date.now() });
  b.set(T("flights/f2"), { dir: "back", from: "HKT", to: "TLV", date: "2027-03-10", depTime: "14:35", createdAt: Date.now() });
  await b.commit();
}

// ---------- auth ----------
function renderLogin(msg) {
  $("#root").innerHTML = `<div class="login"><div class="hero">${scene()}<div class="t"><small>טיול חדש</small><h1>הטיול שלנו</h1></div></div>
  <div class="box"><p class="muted" style="margin:0">${esc(msg || "נכנסים עם חשבון הגוגל, ורואים הכול מתעדכן ביחד.")}</p>
  <button class="btn gbtn block" id="gin"><svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>כניסה עם Google</button></div></div>`;
  $("#gin").onclick = async () => {
    const prov = new GoogleAuthProvider(); prov.setCustomParameters({ prompt: "select_account" });
    try { await signInWithPopup(auth, prov); }
    catch (e) { if (e && /popup|cancel|operation-not-supported/i.test(e.code || "")) { try { await signInWithRedirect(auth, prov); } catch (e2) { toast("הכניסה נכשלה. נסו שוב."); } } else toast("הכניסה נכשלה. נסו שוב."); }
  };
}
getRedirectResult(auth).catch(() => {});
onAuthStateChanged(auth, async (u) => {
  S.unsubs.forEach((f) => f()); S.unsubs = [];
  if (!u) { S.user = null; renderLogin(); return; }
  const email = (u.email || "").toLowerCase();
  if (!ALLOWED.includes(email)) { await signOut(auth); renderLogin(`החשבון ${email} לא מורשה לאפליקציה הזו.`); return; }
  S.user = u; render();
  try { await seedIfEmpty(); await takeHashKey(); } catch (e) { toast("אין חיבור לנתונים. בדקו את כללי האבטחה."); }
  subscribe();
});
let hashKey = (() => { const m = location.hash.match(/key=([A-Za-z0-9_-]{43})/); return m ? m[1] : null; })();
async function takeHashKey() {
  if (!hashKey) return;
  const k = hashKey; hashKey = null;
  try { history.replaceState(null, "", location.pathname + location.search); } catch {}
  await setDoc(T(), { syncKey: k }, { merge: true });
  toast("מפתח הסנכרון נשמר"); lastSync = 0; setTimeout(() => syncFromClaude(true), 800);
}
function subscribe() {
  S.unsubs.push(onSnapshot(T(), (s) => { S.trip = s.data() || {}; try { if (S.trip.depart) localStorage.setItem("trip-depart", S.trip.depart); } catch {} S.live = !s.metadata.fromCache; render(); if (!s.metadata.fromCache) syncFromClaude(); }, () => { S.live = false; render(); }));
  const sub = (name, key, sort) => S.unsubs.push(onSnapshot(C(name), (s) => { S[key] = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort(sort); render(); }));
  sub("flights", "flights", (a, b) => (a.date || "9").localeCompare(b.date || "9") || (a.depTime || "").localeCompare(b.depTime || ""));
  sub("stays", "stays", (a, b) => (a.checkIn || "9").localeCompare(b.checkIn || "9"));
  sub("expenses", "expenses", (a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));
  sub("places", "places", (a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  sub("links", "links", (a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

// ---------- shell ----------
let lastTab = null, renderQ = false;
function render() { if (renderQ) return; renderQ = true; requestAnimationFrame(() => { renderQ = false; draw(); }); }
function draw() {
  if (!S.user) return;
  const animate = lastTab !== S.tab; lastTab = S.tab;
  const keepY = animate ? 0 : scrollY;
  const views = { home: vHome, route: vRoute, flights: vFlights, budget: vBudget, map: vMap, places: vPlaces };
  const html = views[S.tab]();
  $("#root").innerHTML = html + `<nav aria-label="ניווט">${TABS.map(([k, n, i]) => `<button data-tab="${k}" class="${S.tab === k ? "on" : ""}" aria-label="${n}">${ic(i)}<span>${n}</span></button>`).join("")}</nav>`;
  if (!animate) document.querySelectorAll("#root .card,#root .item,#root .ticket,#root .sec,#root .hero .t").forEach((el) => (el.style.animation = "none"));
  window.scrollTo(0, keepY);
  if (S.tab === "map") drawMap();
  requestAnimationFrame(() => document.querySelectorAll(".bar i[data-w]").forEach((b) => (b.style.width = b.dataset.w + "%")));
}
const hero = (small, big) => `<header class="hero">${scene()}<button class="gear" data-act="settings" aria-label="הגדרות הטיול">${ic("gear")}</button><i class="live ${S.live ? "on" : ""}" title="${S.live ? "מסונכרן" : "לא מחובר"}"></i><div class="t"><small>${esc(small)}</small><h1>${esc(big)}</h1></div></header>`;
const sec = (title, accent, more, act) => `<div class="sec"><h2>${esc(title)} <span>${esc(accent)}</span></h2>${more ? `<button class="link" data-act="${act}">${esc(more)}</button>` : ""}</div>`;

// ---------- views ----------
function vHome() {
  const t = S.trip || {};
  const left = t.depart ? daysBetween(today(), t.depart) : null;
  const small = left == null ? "טיול חדש" : left > 0 ? `עוד ${left} ימים ל${t.dest || "טיול"}` : left === 0 ? "היום טסים!" : t.back && daysBetween(today(), t.back) >= 0 ? `יום ${-left + 1} בטיול` : "איזה טיול היה";
  const next = S.flights.find((f) => (f.date || "") >= today()) || S.flights[0];
  const costs = allCosts(), spent = costs.reduce((a, r) => a + r.ils, 0), paid = costs.filter((r) => r.paid).reduce((a, r) => a + r.ils, 0);
  const budget = +t.budget || 0, pct = budget ? Math.min(100, (spent / budget) * 100) : 0;
  const nowStay = S.stays.find((s) => s.checkIn <= today() && today() < s.checkOut) || S.stays.find((s) => s.checkIn > today());
  return hero(small, t.name || "הטיול שלנו") + `<main class="wrap">
  ${!t.depart ? `<div class="card empty">${illSuit}<h3>מתחילים כאן</h3><p>מגדירים לאן נוסעים, תאריכים ותקציב.</p><button class="btn" data-act="settings">${ic("spark")} הגדרת הטיול</button></div>` : ""}
  ${left != null && left > 0 ? `<div class="card row"><div class="badge" style="background:var(--pri)">${ic("clock")}</div><div class="col grow"><b>${esc(t.dest || "")} · ${dShort(t.depart)} – ${dShort(t.back)}</b><span class="muted small">${esc(t.travelers || "")}</span></div><div class="col" style="align-items:center"><span class="big num" data-count="${left}">${left}</span><span class="tiny muted">ימים</span></div></div>` : ""}
  ${sec("הטיסה", "הבאה", "כל הטיסות", "go:flights")}
  ${next ? ticket(next, true) : `<div class="card empty">${illPlane}<h3>עוד אין כאן טיסות</h3><button class="btn" data-act="claude:flight">${ic("upload")} שליחת כרטיס ל-Claude</button></div>`}
  ${sec("כמה זה", "עולה", "לפירוט", "go:budget")}
  <div class="card dark col" style="gap:8px"><span class="small" style="opacity:.8">סך הכול עד עכשיו</span><span class="big">${ils(spent)}</span>
  ${budget ? `<div class="bar" style="background:rgb(255 255 255 / .15)"><i data-w="${pct.toFixed(1)}" style="width:0;background:${spent > budget ? "#FF7B72" : "var(--sun)"}"></i></div><span class="tiny" style="opacity:.75">${ils(paid)} שולם · מתוך תקציב ${ils(budget)}</span>` : ""}
  <button class="btn light block" data-act="exp-new" style="margin-top:6px">${ic("plus")} הוספת הוצאה</button></div>
  ${sec("המסלול", "שלנו", "לתכנון", "go:route")}
  ${S.stays.length ? `<div class="card col" style="gap:12px">${nowStay ? `<div class="row"><div class="badge" style="background:var(--sea1)">${ic("bed")}</div><div class="col grow"><span class="tiny muted">${nowStay.checkIn <= today() ? "עכשיו ב" : "התחנה הבאה"}</span><b>${esc(nowStay.area || nowStay.name)}</b><span class="small muted">${esc(nowStay.name)} · ${dShort(nowStay.checkIn)}–${dShort(nowStay.checkOut)}</span></div></div>` : ""}
  <div class="row" style="flex-wrap:wrap;gap:6px">${S.stays.map((s) => `<span class="chip">${esc(s.area || s.name)} · ${daysBetween(s.checkIn, s.checkOut)} לילות</span>`).join("")}</div></div>`
  : `<div class="card empty"><p>עוד אין תחנות במסלול.</p><button class="btn alt" data-act="stay-manual">${ic("list")} הוספת מלון</button></div>`}
  </main>`;
}

function ticket(f, compact) {
  const dirN = { out: "הלוך", back: "חזור", other: "טיסה" }[f.dir] || "טיסה";
  const kv = [["טרמינל", f.terminal], ["שער", f.gate], ["מושב", f.seat], ["כבודה", f.baggage], ["הזמנה", f.booking], ["חברה", f.airline]].filter((x) => x[1]);
  const open = S.openFlight[f.id];
  return `<div class="ticket"><button data-act="flighto:${esc(f.id)}" style="display:block;width:100%;text-align:start" aria-expanded="${open ? "true" : "false"}"><div class="top"><span class="chip" style="background:var(--pri);color:#fff">${dirN}</span><b class="num">${esc(f.flightNo || "")}</b><span class="small">${dDay(f.date)} ${dShort(f.date)}</span></div>
  <div class="route"><div class="col"><b>${esc(f.from || "—")}</b><span class="small muted num">${esc(f.depTime || "--:--")}</span></div><div class="line">${ic("plane")}</div><div class="col" style="align-items:flex-end"><b>${esc(f.to || "—")}</b><span class="small muted num">${esc(f.arrTime || "--:--")}${f.arrDate && f.arrDate !== f.date ? " (+1)" : ""}</span></div></div>
  <div style="display:flex;justify-content:center;padding:0 0 10px;color:var(--muted)"><span class="tiny" style="display:flex;align-items:center;gap:4px">${open ? "פחות פרטים" : "עוד פרטים"}<svg class="ic" viewBox="0 0 24 24" style="width:18px;height:18px;transition:transform .25s;transform:rotate(${open ? 180 : 0}deg)" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></div></button>
  ${open ? `<div class="body">${kv.length ? `<div class="kv">${kv.map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join("")}</div>` : ""}
  ${f.notes ? `<span class="small muted" style="white-space:pre-line">${esc(f.notes)}</span>` : ""}
  <div class="row" style="flex-wrap:wrap;gap:8px">${fileBtn(f, "הכרטיס")}<span class="grow"></span><button class="btn ghost sm" data-act="flight-edit:${esc(f.id)}">${ic("edit")} עריכה</button></div></div>` : ""}</div>`;
}

function vFlights() {
  return hero("הכול במקום אחד, גם בלי קליטה", "כרטיסי טיסה") + `<main class="wrap">
  ${S.flights.map((f) => ticket(f)).join("")}
  <button class="btn alt block" data-act="flight-manual">${ic("plus")} הוספה ידנית</button></main>`;
}

function vRoute() {
  const t = S.trip || {}, rt = S.routeTab;
  const nights = S.stays.reduce((a, s) => a + Math.max(0, daysBetween(s.checkIn, s.checkOut) || 0), 0);
  const attrs = S.places.filter((p) => p.stayId);
  const small = rt === "stays" ? `${S.stays.length} מלונות · ${nights} לילות` : `${attrs.length} אטרקציות · ${S.stays.length} יעדים`;
  const tabs = `<div class="tabs">${[["stays", "מלונות"], ["attr", "אטרקציות"]].map(([k, n]) => `<button class="${rt === k ? "on" : ""}" data-act="rtab:${k}">${n}</button>`).join("")}</div>`;
  let body;
  if (rt === "stays") {
    body = `<div class="list">${S.stays.map((s) => hotelCard(s)).join("")}</div>
    ${t.back ? `<div class="card row"><div class="badge" style="background:var(--pri)">${ic("plane")}</div><div class="col"><b>טיסה הביתה</b><span class="muted small">${dDay(t.back)}, ${dNice(t.back)}</span></div></div>` : ""}
    <button class="btn alt block" data-act="stay-manual">${ic("plus")} הוספת מלון ידנית</button>`;
  } else {
    const f = S.attrF;
    const chips = `<div class="row" style="gap:6px;overflow-x:auto;padding-bottom:2px">${[["all", "הכול"], ...S.stays.map((s) => [s.id, s.area || s.name])].map(([k, n]) => `<button class="chip" data-act="attrf:${esc(k)}" style="flex:none;min-height:38px;padding:0 14px;font-size:14px;${f === k ? "background:var(--pri);color:#fff" : "background:#fff;color:var(--muted)"}">${esc(n)}</button>`).join("")}</div>`;
    const groups = S.stays.filter((s) => f === "all" || f === s.id).map((s) => ({ s, list: attrs.filter((p) => p.stayId === s.id) })).filter((g) => g.list.length);
    body = chips + (groups.length ? groups.map((g) => `<div class="sec" style="margin-top:4px"><h2 style="font-size:19px">${esc(g.s.area || g.s.name)} <span class="tiny muted" style="font-weight:500;color:var(--muted)">· ${dShort(g.s.checkIn)}–${dShort(g.s.checkOut)}</span></h2></div><div class="list">${g.list.map((p) => attrRow(p)).join("")}</div>`).join("")
      : `<div class="card empty">${illPin}<h3>עוד אין אטרקציות</h3><p>מבקשים מ-Claude הצעות, או מוסיפים ידנית.</p></div>`) +
      `<button class="btn alt block" data-act="place-new">${ic("plus")} הוספת אטרקציה</button>`;
  }
  return hero(small, "המסלול שלנו") + `<main class="wrap">${tabs}${body}</main>`;
}
const babyOk = (p) => p.baby != null ? !!p.baby : !/לא מומלץ|לא מתאים לתינוק|רק למבוגר/.test(p.desc || "");
function attrRow(p) {
  const c = CAT[p.cat] || CAT.attractions, open = S.openAttr[p.id], ok = babyOk(p);
  return `<div class="item" style="flex-direction:column;align-items:stretch;gap:8px;padding:12px">
  <div class="row" style="gap:10px"><button class="row grow" data-act="attro:${esc(p.id)}" style="gap:10px;text-align:start"><div class="badge" style="background:${c.c};width:40px;height:40px;border-radius:12px">${ic(c.i)}</div>
  <div class="col grow" style="gap:3px"><b style="font-size:15px">${esc(p.name)}</b><div class="row" style="gap:6px;flex-wrap:wrap">${p.km != null ? `<span class="tiny muted">${esc(p.km)} ק״מ</span>` : ""}<span class="chip" style="font-size:11px;padding:2px 8px;${ok ? "background:#E3F2E8;color:#1E7A48" : "background:#EFEAE6;color:#6E5546"}">${ok ? "מתאים לתינוק" : "לא מתאים לתינוק"}</span></div></div></button>
  <button class="x" data-act="want:${esc(p.id)}" aria-label="${p.want ? "ביטול סימון" : "רוצים ללכת"}" style="${p.want ? "background:var(--soft)" : ""}"><svg width="20" height="20" viewBox="0 0 24 24" fill="${p.want ? "#B84A24" : "none"}" stroke="${p.want ? "#B84A24" : "#B9A396"}" stroke-width="2" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.4C1.2 8.4 3.4 5 6.8 5c2 0 3.4 1.1 4.2 2.4h2C13.8 6.1 15.2 5 17.2 5c3.4 0 5.6 3.4 4.3 6.6C19.5 16.4 12 21 12 21z"/></svg></button></div>
  ${open ? `<span class="small muted">${esc(p.desc || "")}</span><div class="row" style="gap:8px;flex-wrap:wrap">${p.lat ? `<a class="btn ghost sm" href="https://www.google.com/maps/search/?api=1&query=${+p.lat},${+p.lng}" target="_blank" rel="noopener">${ic("map")} ניווט</a>` : ""}<span class="grow"></span><button class="btn ghost sm" data-act="place-del:${esc(p.id)}">${ic("trash")} מחיקה</button></div>` : ""}</div>`;
}
function hotelCard(s) {
  const n = daysBetween(s.checkIn, s.checkOut) || 0, open = S.openStay[s.id];
  const pay = s.paid === true ? ["שולם", "#E3F2E8", "#1E7A48"] : s.paid === false ? ["תשלום במלון", "#F1EAE3", "#6E5546"] : ["תשלום: לא ידוע", "#F1EAE3", "#6E5546"];
  const warn = /⚠️/.test(s.notes || "");
  const nav = s.lat ? `https://www.google.com/maps/search/?api=1&query=${+s.lat},${+s.lng}` : s.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}` : "";
  const tel = (s.phone || "").replace(/[^\d+]/g, "");
  return `<div class="card col" style="gap:8px;padding:14px 16px">
  <button class="row" data-act="stayo:${esc(s.id)}" style="gap:12px;text-align:start;width:100%">
  <div class="badge" style="background:var(--pri);flex-direction:column;line-height:1;width:48px;height:48px"><b style="font-size:18px">${n}</b><span style="font-size:10px">לילות</span></div>
  <div class="col grow" style="gap:1px"><span class="tiny muted">${dShort(s.checkIn)} – ${dShort(s.checkOut)}</span><b style="font-size:18px">${esc(s.area || s.name)}</b><span class="small muted">${esc(s.name)}</span></div>
  <svg class="ic" viewBox="0 0 24 24" style="color:var(--muted);transition:transform .25s;transform:rotate(${open ? 180 : 0}deg)" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
  <div class="row" style="gap:6px;flex-wrap:wrap"><span class="chip" style="background:${pay[1]};color:${pay[2]}">${pay[0]}</span>${s.breakfast ? `<span class="chip">ארוחת בוקר</span>` : ""}${warn ? `<span class="chip" style="background:#FBE3D7;color:#C62828;font-weight:700">יש מה לבדוק</span>` : ""}</div>
  ${open ? `<div class="col" style="gap:10px;border-top:1.5px dashed var(--line);padding-top:10px">
  <div class="kv">${s.booking ? `<div><small>הזמנה</small><b class="num" style="font-size:13px">${esc(s.booking)}</b></div>` : ""}${s.price ? `<div><small>מחיר</small><b>${ils(toILS(s.price, s.cur))}</b></div>` : ""}${s.room ? `<div><small>חדר</small><b style="font-size:12px">${esc(s.room)}</b></div>` : ""}</div>
  ${s.notes ? `<div class="ai" style="font-weight:500;font-size:14px;white-space:pre-line">${esc(s.notes)}</div>` : ""}
  ${s.address ? `<span class="small muted">${esc(s.address)}</span>` : ""}
  <div class="row" style="gap:8px;flex-wrap:wrap">${fileBtn(s, "האישור")}${tel ? `<a class="btn ghost sm" href="tel:${esc(tel)}">${ic("phone")} חיוג</a>` : ""}${nav ? `<a class="btn ghost sm" href="${nav}" target="_blank" rel="noopener">${ic("map")} ניווט</a>` : ""}<span class="grow"></span><button class="btn ghost sm" data-act="stay-edit:${esc(s.id)}">${ic("edit")} עריכה</button></div></div>` : ""}</div>`;
}

function vBudget() {
  const t = S.trip || {}, costs = allCosts();
  const spent = costs.reduce((a, r) => a + r.ils, 0), planned = costs.filter((r) => !r.paid).reduce((a, r) => a + r.ils, 0);
  const by = CATS.map((c) => ({ ...c, v: costs.filter((r) => r.cat === c.k).reduce((a, r) => a + r.ils, 0) }));
  const max = Math.max(1, ...by.map((c) => c.v));
  return hero(`שער היום: ₪1 = ฿${t.thbPerIls || 10.25}`, "התקציב שלנו") + `<main class="wrap">
  <div class="card dark col" style="gap:8px"><span class="small" style="opacity:.8">עלות הטיול עד עכשיו</span><span class="big">${ils(spent)}</span>
  <span class="tiny" style="opacity:.75">${ils(spent - planned)} שולם · ${ils(planned)} מתוכנן${t.budget ? ` · תקציב ${ils(t.budget)}` : ""}</span>
  <button class="btn light block" data-act="exp-new" style="margin-top:6px">${ic("plus")} הוספת הוצאה</button></div>
  ${sec("לפי", "קטגוריה")}
  <div class="card col" style="gap:14px">${by.map((c) => `<div class="row"><div class="badge" style="background:${c.c};width:38px;height:38px;border-radius:50%">${ic(c.i)}</div><div class="col grow" style="gap:6px"><div class="row"><b class="grow">${c.n}</b>${ils(c.v)}</div><div class="bar"><i data-w="${((c.v / max) * 100).toFixed(1)}" style="width:0;background:${c.c}"></i></div></div></div>`).join("")}</div>
  ${sec("כל", "ההוצאות")}
  ${S.expenses.length ? `<div class="list">${S.expenses.map((e) => { const c = CAT[e.cat] || CAT.other; return `<button class="item" data-act="exp-edit:${esc(e.id)}"><div class="badge" style="background:${c.c}">${ic(c.i)}</div><div class="col grow"><b>${esc(e.what || c.n)}</b><span class="tiny muted">${dShort(e.date)} · ${c.n}${e.paid === false ? " · מתוכנן" : ""}</span></div><div class="col" style="align-items:flex-end"><b>${ils(toILS(e.amount, e.cur))}</b>${e.cur && e.cur !== "ILS" ? `<span class="tiny muted num">${esc(e.amount)} ${esc(e.cur)}</span>` : ""}</div></button>`; }).join("")}</div>`
  : `<div class="card empty">${illCoco}<h3>עוד לא נרשם כלום</h3><p>טיסות ומלונות נכנסים לכאן לבד כשיש להם מחיר. את השאר מוסיפים בכפתור למעלה.</p></div>`}
  </main>`;
}

function vMap() {
  const f = S.mapF;
  return `<div style="position:relative"><div class="mapf">${[["stays", "מלונות", "bed"], ["places", "מקומות", "star"], ["flights", "טיסות", "plane"]].map(([k, n, i]) => `<button class="${f[k] ? "on" : ""}" data-act="mapf:${k}">${ic(i)} ${n}</button>`).join("")}</div><div id="map"></div></div>`;
}
let map, layer;
const AIRPORTS = { TLV: [32.0055, 34.8854], HKT: [8.1132, 98.3169], BKK: [13.69, 100.7501], KBV: [8.0991, 98.9862], DMK: [13.9126, 100.6067], USM: [9.5478, 100.0623], CNX: [18.7668, 98.9626] };
function drawMap() {
  if (!window.L) { $("#map").innerHTML = `<div class="card empty" style="margin:120px 16px">המפה לא נטענה. בדקו חיבור לאינטרנט.</div>`; return; }
  if (map) { map.remove(); map = null; }
  map = L.map("map", { zoomControl: false, attributionControl: true }).setView([8.3, 98.6], 8);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenStreetMap" }).addTo(map);
  layer = L.featureGroup().addTo(map);
  const pin = (color) => L.divIcon({ className: "", html: `<div class="pin" style="background:${color}"></div>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });
  const pop = (t, s) => `<b>${esc(t)}</b><br>${esc(s || "")}`;
  if (S.mapF.stays) S.stays.forEach((s, i) => { if (s.lat && s.lng) L.marker([s.lat, s.lng], { icon: pin("#B84A24") }).bindPopup(pop(`${i + 1}. ${s.area || ""}`, `${s.name} · ${dShort(s.checkIn)}–${dShort(s.checkOut)}`)).addTo(layer); });
  if (S.mapF.stays && S.stays.length > 1) L.polyline(S.stays.filter((s) => s.lat).map((s) => [s.lat, s.lng]), { color: "#B84A24", weight: 3, dashArray: "6 8" }).addTo(layer);
  if (S.mapF.places) S.places.forEach((p) => { if (p.lat && p.lng) L.marker([p.lat, p.lng], { icon: pin("#2D6E7E") }).bindPopup(pop(p.name, p.desc)).addTo(layer); });
  if (S.mapF.flights) S.flights.forEach((f) => { [f.from, f.to].forEach((c) => { const a = AIRPORTS[(c || "").toUpperCase()]; if (a && c.toUpperCase() !== "TLV") L.marker(a, { icon: pin("#33201A") }).bindPopup(pop(c, "שדה תעופה")).addTo(layer); }); });
  if (layer.getLayers().length) map.fitBounds(layer.getBounds(), { padding: [50, 50], maxZoom: 12 });
}

function vPlaces() {
  const tab = S.placeTab;
  const tabs = `<div class="tabs">${[["stays", "מלונות"], ["places", "מקומות"], ["links", "קישורים"]].map(([k, n]) => `<button class="${tab === k ? "on" : ""}" data-act="ptab:${k}">${n}</button>`).join("")}</div>`;
  let body = "";
  if (tab === "stays") body = S.stays.length ? `<div class="list">${S.stays.map((s) => `<button class="item" data-act="stay-edit:${esc(s.id)}"><div class="badge" style="background:var(--sea1)">${ic("bed")}</div><div class="col grow"><b>${esc(s.name)}</b><span class="tiny muted">${esc(s.area || "")} · ${dShort(s.checkIn)}–${dShort(s.checkOut)}</span></div></button>`).join("")}</div>` : `<div class="card empty">${illPin}<h3>קודם מוסיפים תחנות</h3><p>מלונות נוספים במסך המסלול.</p></div>`;
  if (tab === "places") {
    const groups = [...S.stays.map((s) => ({ s, list: S.places.filter((p) => p.stayId === s.id) })), { s: null, list: S.places.filter((p) => !S.stays.some((s) => s.id === p.stayId)) }].filter((g) => g.list.length);
    body = (groups.length ? groups.map((g) => `<div class="sec"><h2>${esc(g.s ? g.s.area || g.s.name : "כללי")}</h2></div><div class="list">${g.list.map((p) => { const c = CAT[p.cat] || CAT.attractions; return `<div class="item"><div class="badge" style="background:${c.c}">${ic(c.i)}</div><div class="col grow"><b>${esc(p.name)}</b><span class="tiny muted">${esc(p.desc || "")}</span></div><button class="x" data-act="place-del:${esc(p.id)}" aria-label="מחיקה">${ic("trash")}</button></div>`; }).join("")}</div>`).join("")
      : `<div class="card empty">${illPin}<h3>אין עדיין מקומות</h3><p>במסך המסלול, "הצע אטרקציות" ליד כל מלון, או מוסיפים כאן ידנית.</p></div>`) + `<button class="btn alt block" data-act="place-new">${ic("plus")} הוספת מקום</button>`;
  }
  if (tab === "links") body = (S.links.length ? `<div class="list">${S.links.map((l) => `<div class="item"><div class="badge" style="background:var(--pri)">${ic("link")}</div><div class="col grow">${/^https:\/\//i.test(l.url || "") ? `<a href="${esc(l.url)}" target="_blank" rel="noopener" style="color:inherit;font-weight:700">${esc(l.title || l.url)}</a>` : `<b>${esc(l.title)}</b>`}<span class="tiny muted" style="direction:ltr;text-align:right;overflow-wrap:anywhere">${esc(l.url)}</span></div><button class="x" data-act="link-del:${esc(l.id)}" aria-label="מחיקה">${ic("trash")}</button></div>`).join("")}</div>` : `<div class="card empty"><p>שומרים כאן קישורים: הזמנות, מסעדות, סרטונים.</p></div>`) + `<button class="btn alt block" data-act="link-new">${ic("plus")} הוספת קישור</button>`;
  return hero("המקומות והאנשים שלנו", "מה עושים ואיפה ישנים") + `<main class="wrap">${tabs}${body}</main>`;
}

// ---------- sheet ----------
function openSheet(html, onMount) {
  const sh = $("#sheet"), sc = $("#scrim");
  sh.innerHTML = `<div class="grab"></div>` + html; sh.hidden = false; sc.hidden = false;
  requestAnimationFrame(() => { sh.classList.add("on"); sc.classList.add("on"); });
  sh.scrollTop = 0; onMount && onMount(sh);
}
function closeSheet() {
  const sh = $("#sheet"), sc = $("#scrim");
  sh.classList.remove("on"); sc.classList.remove("on");
  setTimeout(() => { sh.hidden = true; sc.hidden = true; sh.innerHTML = ""; }, 380);
}
$("#scrim").onclick = closeSheet;
const head = (a, b) => `<h2><div>${esc(a)} <span>${esc(b)}</span></div><button type="button" class="x" data-act="close" aria-label="סגירה">${ic("x")}</button></h2>`;
const fld = (name, label, val, type = "text", ph = "") => `<label>${label}<input name="${name}" type="${type}" value="${esc(val ?? "")}" placeholder="${esc(ph)}"${type === "number" ? ' inputmode="decimal" step="any"' : ""}></label>`;
const curSel = (name, val) => `<label>מטבע<select name="${name}">${[["ILS", "₪ שקל"], ["THB", "฿ באט"], ["USD", "$ דולר"], ["EUR", "€ אירו"]].map(([k, n]) => `<option value="${k}"${(val || "ILS") === k ? " selected" : ""}>${n}</option>`).join("")}</select></label>`;
const formData = (f) => Object.fromEntries(new FormData(f).entries());
const nums = (o, keys) => { keys.forEach((k) => { if (o[k] === "" || o[k] == null) delete o[k]; else o[k] = +o[k]; }); return o; };

function sheetSettings() {
  const t = S.trip || {};
  openSheet(`${head("הגדרות", "הטיול")}<form id="f">
  ${fld("name", "שם הטיול", t.name, "text", "הטיול שלנו")}${fld("dest", "לאן נוסעים", t.dest, "text", "תאילנד")}${fld("travelers", "מי נוסע", t.travelers)}
  <div class="f2">${fld("depart", "תאריך יציאה", t.depart, "date")}${fld("back", "תאריך חזרה", t.back, "date")}</div>
  ${fld("land", "תאריך נחיתה ביעד", t.land, "date")}
  <div class="f2">${fld("budget", "תקציב בשקלים", t.budget, "number")}${fld("thbPerIls", "באט לשקל", t.thbPerIls, "number")}</div>
  <div class="f2">${fld("usdRate", "שקל לדולר", t.usdRate, "number")}${fld("eurRate", "שקל לאירו", t.eurRate, "number")}</div>
  <label>מפתח סנכרון עם Claude<input name="syncKey" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(t.syncKey || "")}" placeholder="מדביקים כאן את המפתח ש-Claude נתן" style="direction:ltr;font-family:ui-monospace,Menlo,monospace;font-size:14px"></label>
  <button class="btn block">שמירה</button></form>
  <button class="btn ghost block" data-act="sync" style="margin-top:10px">${ic("spark")} בדיקת עדכונים מ-Claude</button>
  <p class="small muted" style="text-align:center">מחובר כ-${esc(S.user.email)}</p><button class="btn ghost block" data-act="logout">${ic("out")} התנתקות</button>`, (sh) => {
    $("#f", sh).onsubmit = async (e) => { e.preventDefault(); const o = nums(formData(e.target), ["budget", "thbPerIls", "usdRate", "eurRate"]); o.syncKey = (o.syncKey || "").replace(/[^A-Za-z0-9_-]/g, ""); await setDoc(T(), o, { merge: true }); closeSheet(); toast("נשמר"); lastSync = 0; setTimeout(() => syncFromClaude(true), 600); };
  });
}

// ----- Claude sync: encrypted updates published to this site (inbox.json + files/*.bin) -----
const b64u = (x) => { let t = String(x).replace(/[^A-Za-z0-9+/_=-]/g, "").replace(/=+$/, "").replace(/-/g, "+").replace(/_/g, "/"); while (t.length % 4) t += "="; return Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); };
let cKey = null, cKeyStr = null;
async function getKey() {
  const k = (S.trip || {}).syncKey; if (!k) throw new Error("אין מפתח בהגדרות");
  if (k !== cKeyStr || !cKey) {
    const clean = String(k).replace(/[^A-Za-z0-9_-]/g, "");
    if (clean.length !== 43) throw new Error(`המפתח לא שלם: ${clean.length} תווים במקום 43`);
    const raw = b64u(clean);
    if (raw.length !== 32) throw new Error(`המפתח לא שלם (${String(k).replace(/[^A-Za-z0-9_-]/g, "").length} תווים במקום 43)`);
    cKey = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]); cKeyStr = k;
  }
  return cKey;
}
async function decrypt(bytes) {
  const key = await getKey();
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12)));
}
let syncing = false, lastSync = 0;
async function syncFromClaude(manual) {
  if (syncing || !S.trip) return;
  if (!S.trip.syncKey) { if (manual) toast("קודם מדביקים את מפתח הסנכרון בהגדרות"); return; }
  if (!manual && Date.now() - lastSync < 20000) return;
  syncing = true; lastSync = Date.now();
  let stage = "הורדה";
  try {
    const r = await fetch("inbox.json?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) { if (manual) toast("אין עדכונים חדשים"); return; }
    const inbox = await r.json(), applied = new Set(S.trip.applied || []);
    const todo = (inbox.updates || []).filter((u) => u && u.id && !applied.has(u.id));
    if (!todo.length) { if (manual) toast("הכול מעודכן"); return; }
    const done = [];
    for (const u of todo) {
      stage = "פענוח (בדקו שהמפתח הודבק במלואו)";
      const payload = JSON.parse(new TextDecoder().decode(await decrypt(b64u(u.data))));
      stage = "שמירה ב-Firebase";
      const b = writeBatch(db);
      for (const op of payload.ops || []) {
        if (!op || typeof op.path !== "string" || op.path.includes("..")) continue;
        const ref = T(op.path);
        if (op.op === "delete") b.delete(ref); else b.set(ref, op.data || {}, { merge: op.op === "merge" });
      }
      b.set(T(), { applied: arrayUnion(u.id) }, { merge: true });
      await b.commit(); done.push(payload.summary || "עדכון");
    }
    confetti(); toast("Claude עדכן: " + done.join(" · "));
  } catch (e) { console.error(e); toast(`עדכון מ-Claude נכשל בשלב: ${stage}. ${String((e && (e.message || e.name)) || "").slice(0, 90)}`, 9000); }
  finally { syncing = false; }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.user) syncFromClaude(); });
const MIME = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
async function openEncFile(path) {
  if (!/^files\/[\w.-]+\.bin$/.test(path)) return;
  openSheet(`${head("הקובץ", "")}<div class="ai"><span class="spin"></span>פותח…</div>`);
  try {
    const r = await fetch(path + "?t=" + Date.now()); if (!r.ok) throw new Error("missing");
    const plain = await decrypt(new Uint8Array(await r.arrayBuffer()));
    const ext = path.replace(/\.bin$/, "").split(".").pop().toLowerCase(), mime = MIME[ext] || "application/octet-stream";
    const url = URL.createObjectURL(new Blob([plain], { type: mime }));
    const view = mime.startsWith("image/") ? `<img src="${url}" alt="הקובץ" style="width:100%;border-radius:16px">` : mime === "application/pdf" ? `<iframe src="${url}" title="הקובץ" style="width:100%;height:70vh;border:0;border-radius:16px;background:#fff"></iframe>` : "";
    $("#sheet").innerHTML = `<div class="grab"></div>${head("הקובץ", "")}<div class="col" style="gap:12px">${view}<a class="btn block" href="${url}" target="_blank" rel="noopener">פתיחה בחלון מלא</a></div>`;
  } catch (e) { console.error(e); $("#sheet").innerHTML = `<div class="grab"></div>${head("הקובץ", "")}<div class="ai">לא הצלחתי לפתוח את הקובץ.</div>`; }
}
async function openFile(id) {
  try {
    const s = await getDoc(T("files/" + id)); if (!s.exists()) return toast("הקובץ לא נמצא");
    const { data, mime } = s.data();
    const bin = atob(data), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([arr], { type: mime }));
    const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener"; a.click();
  } catch { toast("לא הצלחתי לפתוח את הקובץ"); }
}
const fileBtn = (x, label) => Array.isArray(x.files) && x.files.length ? x.files.filter((f) => f && f.path).map((f) => `<button class="btn ghost sm" data-act="efile:${esc(f.path)}">${ic("file")} ${esc(f.label || label)}</button>`).join("") : x.file ? `<button class="btn ghost sm" data-act="efile:${esc(x.file)}">${ic("file")} ${label}</button>` : x.fileId ? `<button class="btn ghost sm" data-act="file:${esc(x.fileId)}">${ic("file")} ${label}</button>` : "";

function claudeSheet(kind, stayId) {
  const s = stayId ? S.stays.find((x) => x.id === stayId) : null;
  const what = { flight: "כרטיס טיסה", stay: "אישור הזמנה ממלון", sugg: "אטרקציות" }[kind];
  const prompt = kind === "flight" ? "מצרף כרטיס טיסה. תכניס אותו לאפליקציית הטיול."
    : kind === "stay" ? "מצרף אישור הזמנה ממלון. תכניס אותו לאפליקציית הטיול."
    : `תציע לי אטרקציות ליד ${s ? s.name + (s.area ? " (" + s.area + ")" : "") : "המלון"}, ותכניס לאפליקציה את מה שאבחר.`;
  openSheet(`${head("שולחים ל", "Claude")}<div class="col" style="gap:12px">
  <div class="card col" style="gap:8px;animation:none"><b>${kind === "sugg" ? "מבקשים מ-Claude הצעות" : "שולחים את " + what + " ל-Claude"}</b>
  <span class="small muted">1. פותחים את Claude בפרויקט של הטיול.<br>2. ${kind === "sugg" ? "מדביקים את הבקשה." : "מצרפים את הקובץ (PDF או צילום מסך) ומדביקים את הבקשה."}<br>3. Claude מעדכן, ותוך 1–2 דקות זה מופיע כאן, אצל שניכם.</span></div>
  <div class="copy"><code>${esc(prompt)}</code><button type="button" id="cp">העתקה</button></div>
  <a class="btn block" href="${PROJECT_URL}" target="_blank" rel="noopener">פתיחת Claude</a>
  <button class="btn ghost block" data-act="sync">בדיקת עדכונים עכשיו</button>
  ${kind !== "sugg" ? `<button class="btn ghost block" data-act="${kind === "flight" ? "flight-manual" : "stay-manual"}">או מילוי ידני</button>` : ""}</div>`, (sh) => {
    const btn = $("#cp", sh), code = btn.previousElementSibling;
    btn.onclick = () => { const ok = () => { btn.textContent = "הועתק"; btn.classList.add("ok"); }; try { navigator.clipboard.writeText(code.textContent).then(ok, () => {}); } catch {} };
  });
}

// ----- forms -----
function flightForm(f = {}) {
  const isNew = !f.id;
  openSheet(`${head(isNew ? "הוספת" : "עריכת", "טיסה")}${f._new ? `<div class="ai">${ic("spark")} מילאתי מהקובץ. כדאי לעבור על הפרטים.</div>` : ""}<form id="f" style="margin-top:10px">
  <div class="seg" role="group">${[["out", "הלוך"], ["back", "חזור"], ["other", "אחר"]].map(([k, n]) => `<button type="button" data-dir="${k}" class="${(f.dir || "out") === k ? "on" : ""}">${n}</button>`).join("")}</div><input type="hidden" name="dir" value="${esc(f.dir || "out")}">
  <div class="f2">${fld("from", "מאיפה (קוד שדה)", f.from, "text", "TLV")}${fld("to", "לאן (קוד שדה)", f.to, "text", "HKT")}</div>
  <div class="f2">${fld("date", "תאריך המראה", f.date, "date")}${fld("depTime", "שעת המראה", f.depTime, "time")}</div>
  <div class="f2">${fld("arrDate", "תאריך נחיתה", f.arrDate, "date")}${fld("arrTime", "שעת נחיתה", f.arrTime, "time")}</div>
  <div class="f2">${fld("airline", "חברת תעופה", f.airline)}${fld("flightNo", "מספר טיסה", f.flightNo)}</div>
  <div class="f2">${fld("terminal", "טרמינל", f.terminal)}${fld("gate", "שער", f.gate)}</div>
  <div class="f2">${fld("seat", "מושב", f.seat)}${fld("baggage", "כבודה", f.baggage)}</div>
  <div class="f2">${fld("booking", "קוד הזמנה", f.booking)}${fld("passengers", "נוסעים", f.passengers)}</div>
  <div class="f2">${fld("price", "מחיר (נכנס לתקציב)", f.price, "number")}${curSel("cur", f.cur)}</div>
  <button class="btn block">שמירה</button>${!isNew ? `<button type="button" class="danger" data-act="flight-del:${esc(f.id)}">מחיקת הטיסה</button>` : ""}</form>`, (sh) => {
    sh.querySelectorAll("[data-dir]").forEach((b) => (b.onclick = () => { sh.querySelectorAll("[data-dir]").forEach((x) => x.classList.toggle("on", x === b)); sh.querySelector("[name=dir]").value = b.dataset.dir; }));
    $("#f", sh).onsubmit = async (e) => {
      e.preventDefault(); const o = nums(formData(e.target), ["price"]); o.from = (o.from || "").toUpperCase(); o.to = (o.to || "").toUpperCase();
      if (f.fileId) o.fileId = f.fileId; if (f.file) o.file = f.file;
      if (isNew) { await addDoc(C("flights"), { ...o, createdAt: Date.now() }); confetti(); } else await updateDoc(T("flights/" + f.id), o);
      closeSheet(); toast("הטיסה נשמרה");
    };
  });
}
function stayForm(s = {}) {
  const isNew = !s.id;
  openSheet(`${head(isNew ? "הוספת" : "עריכת", "מלון")}${s._new ? `<div class="ai">${ic("spark")} מילאתי מהאישור. כדאי לעבור על הפרטים.</div>` : ""}<form id="f" style="margin-top:10px">
  ${fld("name", "שם המלון", s.name)}${fld("area", "אזור / חוף", s.area, "text", "קאו לאק")}
  <div class="f2">${fld("checkIn", "צ׳ק-אין", s.checkIn, "date")}${fld("checkOut", "צ׳ק-אאוט", s.checkOut, "date")}</div>
  ${fld("address", "כתובת", s.address)}
  <div class="f2">${fld("booking", "מספר הזמנה", s.booking)}${fld("phone", "טלפון", s.phone, "tel")}</div>
  <div class="f2">${fld("price", "מחיר (נכנס לתקציב)", s.price, "number")}${curSel("cur", s.cur)}</div>
  <div class="f2">${fld("room", "סוג חדר", s.room)}<label>ארוחת בוקר<select name="breakfast"><option value="1"${s.breakfast !== false ? " selected" : ""}>כלולה</option><option value=""${s.breakfast === false ? " selected" : ""}>לא כלולה</option></select></label></div>
  <label>הערות<textarea name="notes">${esc(s.notes || "")}</textarea></label>
  <div class="f2">${fld("lat", "קו רוחב (למפה)", s.lat, "number")}${fld("lng", "קו אורך (למפה)", s.lng, "number")}</div>
  <button class="btn block">שמירה</button>${!isNew ? `<button type="button" class="danger" data-act="stay-del:${esc(s.id)}">מחיקת התחנה</button>` : ""}</form>`, (sh) => {
    $("#f", sh).onsubmit = async (e) => {
      e.preventDefault(); const o = nums(formData(e.target), ["price", "lat", "lng"]); o.breakfast = !!o.breakfast;
      if (s.fileId) o.fileId = s.fileId; if (s.file) o.file = s.file; if (s.paid != null) o.paid = s.paid;
      if (isNew) { await addDoc(C("stays"), { ...o, createdAt: Date.now() }); confetti(); } else await updateDoc(T("stays/" + s.id), o);
      closeSheet(); toast("התחנה נשמרה");
    };
  });
}
function expForm(x = {}) {
  const isNew = !x.id; let cat = x.cat || "food";
  openSheet(`${head(isNew ? "הוספת" : "עריכת", "הוצאה")}<form id="f">
  <div class="row" style="gap:8px"><input name="amount" type="number" inputmode="decimal" step="any" placeholder="0" value="${esc(x.amount ?? "")}" style="font-size:30px;font-weight:900;min-height:64px;text-align:center" required aria-label="סכום">
  <div class="seg" style="flex:none">${[["ILS", "₪"], ["THB", "฿"], ["USD", "$"]].map(([k, n]) => `<button type="button" data-cur="${k}" class="${(x.cur || "THB") === k ? "on" : ""}">${n}</button>`).join("")}</div></div><input type="hidden" name="cur" value="${esc(x.cur || "THB")}">
  <div class="cats">${CATS.map((c) => `<button type="button" data-cat="${c.k}" class="${cat === c.k ? "on" : ""}"><span class="badge" style="background:${c.c}">${ic(c.i)}</span>${c.n}</button>`).join("")}</div>
  ${fld("what", "על מה", x.what, "text", "למשל: ארוחת ערב")}${fld("date", "תאריך", x.date || today(), "date")}
  <div class="seg">${[["1", "שולם"], ["", "מתוכנן, עוד לא שולם"]].map(([k, n]) => `<button type="button" data-paid="${k}" class="${(x.paid !== false ? "1" : "") === k ? "on" : ""}">${n}</button>`).join("")}</div><input type="hidden" name="paid" value="${x.paid === false ? "" : "1"}">
  <button class="btn block">שמירה</button>${!isNew ? `<button type="button" class="danger" data-act="exp-del:${esc(x.id)}">מחיקת ההוצאה</button>` : ""}</form>`, (sh) => {
    const seg = (attr, name) => sh.querySelectorAll(`[data-${attr}]`).forEach((b) => (b.onclick = () => { sh.querySelectorAll(`[data-${attr}]`).forEach((y) => y.classList.toggle("on", y === b)); sh.querySelector(`[name=${name}]`).value = b.dataset[attr]; }));
    seg("cur", "cur"); seg("paid", "paid");
    sh.querySelectorAll("[data-cat]").forEach((b) => (b.onclick = () => { cat = b.dataset.cat; sh.querySelectorAll("[data-cat]").forEach((y) => y.classList.toggle("on", y === b)); }));
    $("#f", sh).onsubmit = async (e) => {
      e.preventDefault(); const o = nums(formData(e.target), ["amount"]); o.cat = cat; o.paid = !!o.paid;
      if (isNew) await addDoc(C("expenses"), { ...o, by: S.user.email, createdAt: Date.now() }); else await updateDoc(T("expenses/" + x.id), o);
      closeSheet(); toast("ההוצאה נשמרה");
    };
  });
}
function placeForm() {
  openSheet(`${head("הוספת", "מקום")}<form id="f">${fld("name", "שם המקום", "")}${fld("desc", "כמה מילים", "")}
  <label>ליד איזה מלון<select name="stayId"><option value="">כללי</option>${S.stays.map((s) => `<option value="${esc(s.id)}">${esc(s.area || s.name)}</option>`).join("")}</select></label>
  <div class="f2">${fld("lat", "קו רוחב", "", "number")}${fld("lng", "קו אורך", "", "number")}</div><button class="btn block">שמירה</button></form>`, (sh) => {
    $("#f", sh).onsubmit = async (e) => { e.preventDefault(); const o = nums(formData(e.target), ["lat", "lng"]); if (!o.name) return; await addDoc(C("places"), { ...o, cat: "attractions", createdAt: Date.now() }); closeSheet(); toast("המקום נוסף"); };
  });
}
function linkForm() {
  openSheet(`${head("הוספת", "קישור")}<form id="f">${fld("title", "כותרת", "")}${fld("url", "כתובת", "", "url", "https://")}<button class="btn block">שמירה</button></form>`, (sh) => {
    $("#f", sh).onsubmit = async (e) => { e.preventDefault(); const o = formData(e.target); if (!o.url) return; await addDoc(C("links"), { ...o, createdAt: Date.now() }); closeSheet(); toast("הקישור נשמר"); };
  });
}

// ---------- actions ----------
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-tab],[data-act]"); if (!t) return;
  if (t.dataset.tab) { S.tab = t.dataset.tab; try { localStorage.setItem("trip-tab", S.tab); } catch {} render(); return; }
  const [a, b, c] = t.dataset.act.split(":");
  const find = (k) => S[k].find((x) => x.id === b);
  const sure = async (msg, fn) => { if (t.dataset.sure) { await fn(); closeSheet(); toast("נמחק"); } else { t.dataset.sure = "1"; t.textContent = msg; } };
  switch (a) {
    case "close": closeSheet(); break;
    case "go": S.tab = b; render(); break;
    case "settings": sheetSettings(); break;
    case "logout": closeSheet(); signOut(auth); break;
    case "claude": claudeSheet(b, c); break;
    case "sync": syncFromClaude(true); break;
    case "efile": openEncFile(b); break;
    case "flight-manual": flightForm({}); break;
    case "flight-edit": flightForm(find("flights")); break;
    case "flight-del": sure("לחיצה נוספת למחיקה", () => deleteDoc(T("flights/" + b))); break;
    case "stay-manual": stayForm({}); break;
    case "stay-edit": stayForm(find("stays")); break;
    case "stay-del": sure("לחיצה נוספת למחיקה", () => deleteDoc(T("stays/" + b))); break;
    case "exp-new": expForm({}); break;
    case "exp-edit": expForm(find("expenses")); break;
    case "exp-del": sure("לחיצה נוספת למחיקה", () => deleteDoc(T("expenses/" + b))); break;
    case "file": openFile(b); break;
    case "sugg": S.sugg[b] = !S.sugg[b]; render(); break;
    case "sugg-add": { const st = S.stays.find((x) => x.id === b); const it = ((st && st.sugg) || [])[+c]; if (it) { await addDoc(C("places"), { name: it.name, desc: it.desc || "", cat: it.cat || "attractions", lat: +it.lat || null, lng: +it.lng || null, stayId: b, createdAt: Date.now() }); toast("נוסף למקומות"); } break; }
    case "place-new": placeForm(); break;
    case "place-del": await deleteDoc(T("places/" + b)); toast("נמחק"); break;
    case "link-new": linkForm(); break;
    case "link-del": await deleteDoc(T("links/" + b)); toast("נמחק"); break;
    case "ptab": S.placeTab = b; render(); break;
    case "rtab": S.routeTab = b; window.scrollTo(0, 0); render(); break;
    case "attrf": S.attrF = b; render(); break;
    case "flighto": S.openFlight[b] = !S.openFlight[b]; render(); break;
    case "stayo": S.openStay[b] = !S.openStay[b]; render(); break;
    case "attro": S.openAttr[b] = !S.openAttr[b]; render(); break;
    case "want": { const pl = S.places.find((x) => x.id === b); if (pl) await updateDoc(T("places/" + b), { want: !pl.want }); break; }
    case "mapf": S.mapF[b] = !S.mapF[b]; render(); break;
  }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });
