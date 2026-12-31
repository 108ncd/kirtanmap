(() => {
"use strict";
const CFG = window.KIRTAN_CONFIG, I18N = window.KIRTAN_I18N;
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const store = {
  get(k){ try { return JSON.parse(localStorage.getItem("km-" + k)); } catch { return null; } },
  set(k, v){ try { localStorage.setItem("km-" + k, JSON.stringify(v)); } catch {} }
};

// ---------- language ----------
function pickLang(){
  const saved = store.get("lang"); if (saved === "fr" || saved === "en") return saved;
  if (CFG.FRENCH_DOMAINS.includes(location.hostname)) return "fr";
  return (navigator.language || "").toLowerCase().startsWith("fr") ? "fr" : "en";
}
let lang = pickLang();
const t = (k, ...a) => { const v = I18N[lang][k]; return typeof v === "function" ? v(...a) : (v ?? k); };
const locale = () => lang === "fr" ? "fr-CA" : "en-CA";
function applyLang(){
  document.documentElement.lang = lang;
  $$("[data-i18n]").forEach(el => el.textContent = t(el.dataset.i18n));
  $$("[data-i18n-ph]").forEach(el => el.placeholder = t(el.dataset.i18nPh));
  const name = CFG.SITE_NAME[lang].split(" ");
  $("#siteName").innerHTML = esc(name[0]) + " <span>" + esc(name.slice(1).join(" ")) + "</span>";
  document.title = CFG.SITE_NAME[lang];
  $("#langBtn").textContent = lang === "fr" ? "EN" : "FR";
  $("#f-date-lbl").textContent = $("#f-repeat").value === "weekly" ? t("f_first") : t("f_date");
  if (state.admin) { $("#hostNote").textContent = t("admin_add_note"); $("#f-submit").textContent = t("f_add"); }
  updateNearLabel();
  renderPages();
}

// ---------- helpers ----------
function esc(s){ return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function ymd(d){ return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0"); }
function parseYmd(s){ const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); }
function addDays(d, n){ const x = new Date(d); x.setDate(x.getDate()+n); return x; }
function today(){ const d = new Date(); d.setHours(0,0,0,0); return d; }
function hhmm(s){ return s ? String(s).slice(0,5) : ""; }
function fmtTime(s){ if (!s) return ""; const [h,m] = hhmm(s).split(":").map(Number); const d = new Date(2000,0,1,h,m);
  return d.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" }); }
function weekdayName(i, style = "long"){ return new Intl.DateTimeFormat(locale(), { weekday: style }).format(new Date(2024, 0, 7 + i)); }
function km(a, b){ const R = 6371, r = Math.PI/180, dLat = (b.lat-a.lat)*r, dLng = (b.lng-a.lng)*r;
  const h = Math.sin(dLat/2)**2 + Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLng/2)**2; return 2*R*Math.asin(Math.sqrt(h)); }
function fmtKm(k){ return k < 1 ? "<1" : k < 10 ? k.toFixed(1) : String(Math.round(k)); }
function toast(msg){ const el = $("#toast"); el.textContent = msg; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 2800); }

// ---------- state ----------
const state = {
  origin: store.get("origin") || { ...CFG.DEFAULT_CENTER, isDefault: true },
  when: "today", pick: null, events: [], loaded: false, loadError: false,
  open: null, admin: false, all: [], geo: null
};

// ---------- data layer ----------
const live = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase);
const sb = live ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;
const demo = live ? null : makeDemo();
const demoReq = [];

const api = {
  async approved(){
    if (!live) return demo.filter(e => e.status === "approved");
    const { data, error } = await sb.from("events").select("*").eq("status", "approved");
    if (error) throw error; return data;
  },
  async all(){
    if (!live) return demo.slice();
    const { data, error } = await sb.from("events").select("*").order("created_at", { ascending: false });
    if (error) throw error; return data;
  },
  async create(ev){
    if (!live) { demo.push({ ...ev, id: "d" + Date.now() }); return; }
    const { error } = await sb.from("events").insert(ev);
    if (error) throw error;
  },
  async setStatus(id, status){
    if (!live) { const e = demo.find(x => x.id === id); if (e) e.status = status; return; }
    const { error } = await sb.from("events").update({ status }).eq("id", id); if (error) throw error;
  },
  async inquire(rec){
    if (!live) { demoReq.push({ ...rec, id: "r" + Date.now(), created_at: new Date().toISOString(), status: "new" }); return; }
    const { error } = await sb.from("inquiries").insert(rec);
    if (error) throw error;
  },
  async inquiries(){
    if (!live) return demoReq.slice().reverse();
    const { data, error } = await sb.from("inquiries").select("*").eq("status", "new").order("created_at", { ascending: false });
    if (error) throw error; return data;
  },
  async inquiryDone(id){
    if (!live) { const r = demoReq.find(x => x.id === id); if (r) r.status = "done"; return; }
    const { error } = await sb.from("inquiries").update({ status: "done" }).eq("id", id); if (error) throw error;
  },
  async remove(id){
    if (!live) { const i = demo.findIndex(x => x.id === id); if (i >= 0) demo.splice(i, 1); return; }
    const { error } = await sb.from("events").delete().eq("id", id); if (error) throw error;
  }
};

function makeDemo(){
  const t0 = today(), d = n => ymd(addDays(t0, n)), wd = n => addDays(t0, n).getDay();
  const base = { status: "approved", is_sample: true, language: "fr-en", end_date: null };
  return [
    { ...base, id: "x1", title: "Kirtan du samedi soir", host: "Example host", venue: "Studio (example)", address: "Rue Saint-Denis, Montréal", is_home: false, area: "Plateau-Mont-Royal", lat: 45.5248, lng: -73.5822, repeat: "weekly", start_date: d(-28), weekday: 6, start_time: "19:30", end_time: "21:30", description: "Example weekly studio kirtan. Harmonium and mridanga, by donation.", contact: "example@email.com" },
    { ...base, id: "x2", title: "Living Room Kirtan", host: "Example host", venue: "", address: null, is_home: true, area: "Rosemont", lat: 45.545, lng: -73.585, repeat: "once", start_date: d(0), weekday: wd(0), start_time: "18:00", end_time: "20:00", description: "Example home kirtan. Only the area shows; contact the host for the address.", contact: "514-000-0000 (example)" },
    { ...base, id: "x3", title: "Sunday Morning Mantra", host: "Example group", venue: "Yoga loft (example)", address: "Boulevard Saint-Laurent, Montréal", is_home: false, area: "Mile End", lat: 45.5236, lng: -73.6021, repeat: "weekly", start_date: d(-30), weekday: 0, start_time: "10:30", end_time: "12:00", description: "Example weekly morning chanting circle.", contact: "" },
    { ...base, id: "x4", title: "Kirtan au bord de l'eau", host: "Example host", venue: "Centre communautaire (example)", address: "Rue Wellington, Verdun", is_home: false, area: "Verdun", lat: 45.4603, lng: -73.5684, repeat: "weekly", start_date: d(-30), weekday: 5, start_time: "19:00", end_time: "21:00", description: "Example listing.", contact: "" },
    { ...base, id: "x5", title: "Kirtan Night & Vegetarian Meal", host: "Example temple", venue: "Temple (example)", address: "Rue Jarry, Montréal", is_home: false, area: "Villeray", lat: 45.5462, lng: -73.6187, repeat: "once", start_date: d(1), weekday: wd(1), start_time: "17:00", end_time: "20:30", description: "Example one-time event with a shared meal.", contact: "" },
    { ...base, id: "x6", title: "Kirtan à Longueuil", host: "Example host", venue: "Salle (example)", address: "Longueuil", is_home: false, area: "Longueuil", lat: 45.531, lng: -73.518, repeat: "once", start_date: d(3), weekday: wd(3), start_time: "19:00", end_time: "21:00", description: "Example.", contact: "", status: "pending" }
  ];
}

// ---------- dates ----------
function dateRange(){
  const t0 = today();
  switch (state.when){
    case "today": return [t0];
    case "tomorrow": return [addDays(t0, 1)];
    case "weekend": { const w = t0.getDay(); if (w === 0) return [t0]; if (w === 6) return [t0, addDays(t0,1)]; const sat = addDays(t0, 6-w); return [sat, addDays(sat,1)]; }
    case "week": return Array.from({ length: 7 }, (_, i) => addDays(t0, i));
    case "date": return [state.pick ? parseYmd(state.pick) : t0];
  }
}
function occursOn(e, d){
  const day = ymd(d);
  if (e.repeat === "weekly"){
    if (d.getDay() !== Number(e.weekday)) return false;
    if (e.start_date && day < e.start_date) return false;
    if (e.end_date && day > e.end_date) return false;
    return true;
  }
  return e.start_date === day;
}
function occurrences(){
  const out = [], range = dateRange(), multi = range.length > 1;
  for (const d of range) for (const e of state.events){
    if (!occursOn(e, d)) continue;
    out.push({ e, d, dist: km(state.origin, e) });
  }
  out.sort(multi ? (a, b) => a.d - b.d || a.dist - b.dist || hhmm(a.e.start_time).localeCompare(hhmm(b.e.start_time))
                 : (a, b) => a.dist - b.dist);
  return out;
}
function titleFor(){
  if (state.when === "weekend") return t("weekend");
  if (state.when === "week") return t("week");
  const d = dateRange()[0], t0 = today();
  if (ymd(d) === ymd(t0)) return t("today");
  if (ymd(d) === ymd(addDays(t0, 1))) return t("tomorrow");
  return d.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
}
function dayLabel(d){
  const t0 = today();
  if (ymd(d) === ymd(t0)) return t("today");
  if (ymd(d) === ymd(addDays(t0, 1))) return t("tomorrow");
  return weekdayName(d.getDay(), "short") + " " + d.getDate();
}

// ---------- map ----------
const map = L.map("map", { zoomControl: true, attributionControl: true }).setView([state.origin.lat, state.origin.lng], CFG.DEFAULT_ZOOM);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);
const layer = L.layerGroup().addTo(map);
let youMarker = null; const markers = new Map();
function accent(){ return getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#C26A00"; }
function tulsi(){ return getComputedStyle(document.documentElement).getPropertyValue("--tulsi").trim() || "#2F7353"; }

function renderMap(occ){
  layer.clearLayers(); markers.clear();
  const seen = new Set();
  for (const o of occ){
    const e = o.e; if (seen.has(e.id)) continue; seen.add(e.id);
    const popup = `<strong>${esc(e.title)}</strong><br>${esc(dayLabel(o.d))} · ${esc(fmtTime(e.start_time))}<br><span style="opacity:.75">${esc(e.is_home ? t("private_home") + " · " + (e.area || "") : (e.venue || e.area || ""))}</span>`;
    let m;
    if (e.is_home){
      m = L.circle([e.lat, e.lng], { radius: 500, color: tulsi(), weight: 2, fillColor: tulsi(), fillOpacity: .18 });
    } else {
      m = L.circleMarker([e.lat, e.lng], { radius: 9, color: "#fff", weight: 2, fillColor: accent(), fillOpacity: 1 });
    }
    m.bindPopup(popup).on("click", () => { state.open = e.id; renderList(); scrollToCard(e.id); });
    m.addTo(layer); markers.set(e.id, m);
  }
  if (youMarker) youMarker.remove();
  if (!state.origin.isDefault){
    youMarker = L.marker([state.origin.lat, state.origin.lng], {
      icon: L.divIcon({ className: "", html: '<div class="you-dot"></div>', iconSize: [16,16], iconAnchor: [8,8] }),
      title: t("you"), keyboard: false, zIndexOffset: 1000
    }).addTo(map);
  }
}
function fitToResults(occ){
  const pts = occ.slice(0, 8).map(o => [o.e.lat, o.e.lng]);
  pts.push([state.origin.lat, state.origin.lng]);
  if (pts.length > 1) map.fitBounds(pts, { padding: [40, 40], maxZoom: 14 });
  else map.setView([state.origin.lat, state.origin.lng], CFG.DEFAULT_ZOOM);
}

// ---------- list ----------
function card(o){
  const e = o.e, open = state.open === e.id;
  const where = e.is_home ? `${t("private_home")} · ${esc(e.area)}` : [e.venue, e.area].filter(Boolean).map(esc).join(" · ");
  const pills = [
    e.repeat === "weekly" ? `<span class="pill weekly">${esc(t("every", weekdayName(Number(e.weekday))))}</span>` : "",
    e.is_home ? `<span class="pill home">${esc(t("home"))}</span>` : "",
    e.language ? `<span class="pill">${esc({ fr: "FR", en: "EN", "fr-en": "FR / EN" }[e.language] || e.language)}</span>` : "",
    e.is_sample ? `<span class="pill ex">${esc(t("example"))}</span>` : ""
  ].join("");
  const dir = e.is_home ? "" : `<div><a href="https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lng}" target="_blank" rel="noopener">${esc(t("directions"))} ↗</a></div>`;
  return `<article class="ev ${open ? "open hl" : ""}" data-id="${esc(e.id)}" tabindex="0">
    <div class="when"><div class="day">${esc(dayLabel(o.d))}</div><div class="time">${esc(fmtTime(e.start_time))}</div><div class="km">${fmtKm(o.dist)} km</div></div>
    <div style="min-width:0">
      <h3>${esc(e.title)}</h3>
      <div class="meta">${where} · ${esc(e.host)}</div>
      <div class="pills">${pills}</div>
      <div class="more">
        <div><strong>${esc(t("address"))}:</strong> ${e.is_home ? esc(t("addr_home")) : esc(e.address || e.area || "")}</div>
        <div><strong>${esc(t("time"))}:</strong> ${esc(fmtTime(e.start_time))}${e.end_time ? " – " + esc(fmtTime(e.end_time)) : ""}</div>
        ${e.description ? `<p>${esc(e.description)}</p>` : ""}
        ${e.contact ? `<div><strong>${esc(t("contact"))}:</strong> <span class="sel">${esc(e.contact)}</span></div>` : ""}
        ${dir}
      </div>
    </div></article>`;
}
function renderList(){
  const occ = occurrences();
  $("#listTitle").textContent = titleFor();
  $("#listSub").textContent = occ.length ? t("n_kirtans", occ.length) : "";
  const box = $("#events");
  if (state.loadError) box.innerHTML = `<div class="empty"><strong>${esc(t("load_error"))}</strong></div>`;
  else if (!state.loaded) box.innerHTML = `<div class="empty">${esc(t("loading"))}</div>`;
  else if (!occ.length) box.innerHTML = state.events.length
    ? `<div class="empty"><strong>${esc(t("none_dates"))}</strong>${esc(t("none_dates_sub"))}</div>`
    : `<div class="empty"><strong>${esc(t("none_yet"))}</strong>${esc(t("none_yet_sub"))}</div>`;
  else box.innerHTML = occ.map(card).join("");
  return occ;
}
function render({ fit = false } = {}){
  const occ = renderList(); renderMap(occ); if (fit) fitToResults(occ);
}
function scrollToCard(id){
  const el = document.querySelector(`.ev[data-id="${CSS.escape(id)}"]`);
  if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
function openEvent(id){
  state.open = state.open === id ? null : id; renderList();
  const m = markers.get(id);
  if (m && state.open){ map.panTo(m.getLatLng()); m.openPopup(); }
}
$("#events").addEventListener("click", ev => { const c = ev.target.closest(".ev"); if (c && !ev.target.closest(".more")) openEvent(c.dataset.id); });
$("#events").addEventListener("keydown", ev => { if (ev.key === "Enter"){ const c = ev.target.closest(".ev"); if (c) openEvent(c.dataset.id); } });

// ---------- location ----------
function updateNearLabel(){
  const o = state.origin;
  $("#nearLabel").textContent = o.isDefault ? `${t("near")} ${o.label}` : `${t("near")} ${o.mine ? t("you").toLowerCase() : o.label}`;
}
function setOrigin(o){
  state.origin = o; store.set("origin", o); updateNearLabel(); render({ fit: true });
}
$("#locBtn").addEventListener("click", () => {
  if (!navigator.geolocation){ $("#nearLabel").textContent = t("loc_denied"); return; }
  $("#nearLabel").textContent = t("locating");
  navigator.geolocation.getCurrentPosition(
    p => setOrigin({ lat: p.coords.latitude, lng: p.coords.longitude, label: t("you"), mine: true }),
    () => { $("#nearLabel").textContent = t("loc_denied"); $("#placeInput").focus(); },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
  );
});

// Nominatim (OpenStreetMap) address search. Max ~1 request per second; we only call it on a button press.
async function geocode(q, limit = 5){
  const b = map.getBounds();
  const url = "https://nominatim.openstreetmap.org/search?" + new URLSearchParams({
    q, format: "jsonv2", addressdetails: "1", limit: String(limit), "accept-language": lang,
    viewbox: [b.getWest(), b.getNorth(), b.getEast(), b.getSouth()].join(","), bounded: "0"
  });
  const r = await fetch(url, { headers: { "Accept": "application/json" } });
  if (!r.ok) throw new Error("geocode " + r.status);
  return (await r.json()).map(x => ({
    lat: Number(x.lat), lng: Number(x.lon), label: x.display_name,
    short: x.display_name.split(",").slice(0, 3).join(",").trim(),
    area: (x.address && (x.address.neighbourhood || x.address.suburb || x.address.city_district || x.address.quarter || x.address.town || x.address.city || x.address.village)) || ""
  }));
}
$("#placeForm").addEventListener("submit", async ev => {
  ev.preventDefault();
  const q = $("#placeInput").value.trim(); if (!q) return;
  $("#nearLabel").textContent = t("locating");
  try {
    const [hit] = await geocode(q, 1);
    if (!hit){ $("#nearLabel").textContent = t("loc_notfound"); return; }
    setOrigin({ lat: hit.lat, lng: hit.lng, label: hit.area || hit.short });
  } catch { $("#nearLabel").textContent = t("loc_notfound"); }
});

// ---------- date chips ----------
$("#whenChips").addEventListener("click", ev => {
  const b = ev.target.closest(".chip"); if (!b) return;
  state.when = b.dataset.when;
  $$("#whenChips .chip").forEach(c => c.setAttribute("aria-pressed", String(c === b)));
  $("#pickDate").hidden = state.when !== "date";
  if (state.when === "date"){ if (!state.pick) state.pick = ymd(today()); $("#pickDate").value = state.pick; $("#pickDate").focus(); }
  render({ fit: true });
});
$("#pickDate").addEventListener("change", e => { state.pick = e.target.value || ymd(today()); render({ fit: true }); });

// ---------- tabs ----------
function showTab(name){
  $$("nav [data-tab]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === name)));
  ["find", "host", "mridanga", "harmonium", "admin"].forEach(v => $("#view-" + v).hidden = v !== name);
  if (history.replaceState) history.replaceState(null, "", location.pathname + location.search + (["host", "mridanga", "harmonium"].includes(name) ? "#" + name : ""));
  if (name === "find") setTimeout(() => map.invalidateSize(), 50);
}
document.querySelector("nav").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) showTab(b.dataset.tab); });
$("#langBtn").addEventListener("click", () => { lang = lang === "fr" ? "en" : "fr"; store.set("lang", lang); applyLang(); render(); if (state.admin){ renderAdmin(); renderRequests(); } });

// ---------- host form ----------
$("#f-date").value = ymd(today());
$("#f-repeat").addEventListener("change", e => {
  const weekly = e.target.value === "weekly";
  $("#f-last-wrap").hidden = !weekly;
  $("#f-date-lbl").textContent = weekly ? t("f_first") : t("f_date");
});
$("#f-address").addEventListener("input", () => { state.geo = null; $("#f-geo").innerHTML = ""; });
function showGeo(hit){
  state.geo = hit;
  $("#f-geo").innerHTML = `<span class="ok">✓ ${esc(t("f_found"))}</span> ${esc(hit.label)}`;
}
async function findAddress(){
  const q = $("#f-address").value.trim(); if (!q) return null;
  $("#f-geo").textContent = t("locating");
  try {
    const hits = await geocode(q, 5);
    if (!hits.length){ $("#f-geo").textContent = t("loc_notfound"); return null; }
    if (hits.length === 1){ showGeo(hits[0]); return hits[0]; }
    $("#f-geo").innerHTML = `<span>${esc(t("f_pick"))}</span>` + hits.map((h, i) => `<button type="button" data-i="${i}">${esc(h.label)}</button>`).join("");
    $("#f-geo").onclick = e => { const b = e.target.closest("button[data-i]"); if (b) showGeo(hits[Number(b.dataset.i)]); };
    return null;
  } catch { $("#f-geo").textContent = t("loc_notfound"); return null; }
}
$("#f-find").addEventListener("click", findAddress);

$("#evForm").addEventListener("submit", async ev => {
  ev.preventDefault();
  const v = id => $("#" + id).value.trim(), msg = $("#f-msg");
  if (v("f-website")) { msg.textContent = t("f_sent"); return; } // spam trap
  const need = [["f-title","need_title"],["f-host","need_host"],["f-date","need_date"],["f-start","need_start"]];
  const miss = need.find(([id]) => !v(id));
  if (miss){ msg.textContent = t("f_need", t(miss[1])); $("#" + miss[0]).focus(); return; }
  let geo = state.geo || (v("f-address") ? await findAddress() : null);
  if (!geo){ msg.textContent = t("f_need", t("need_place")); $("#f-address").focus(); return; }
  const isHome = $("#f-home").checked;
  // For home kirtans: keep only an approximate point (about 500 m) and drop the street address.
  const lat = isHome ? Math.round(geo.lat * 200) / 200 : geo.lat;
  const lng = isHome ? Math.round(geo.lng * 200) / 200 : geo.lng;
  const repeat = v("f-repeat");
  const rec = {
    title: v("f-title"), host: v("f-host"), venue: v("f-venue") || null,
    address: isHome ? null : (geo.short || v("f-address")), is_home: isHome, area: geo.area || null,
    lat, lng, repeat, start_date: v("f-date"), end_date: repeat === "weekly" && v("f-last") ? v("f-last") : null,
    weekday: parseYmd(v("f-date")).getDay(), start_time: v("f-start"), end_time: v("f-end") || null,
    description: v("f-desc") || null, contact: v("f-contact") || null, language: v("f-lang") || null,
    status: state.admin ? "approved" : "pending"
  };
  $("#f-submit").disabled = true;
  try {
    await api.create(rec);
    toast(state.admin ? t("f_added") : t("f_sent")); msg.textContent = "";
    ev.target.reset(); state.geo = null; $("#f-geo").innerHTML = "";
    $("#f-date").value = ymd(today()); $("#f-start").value = "19:00"; $("#f-end").value = "21:00"; $("#f-last-wrap").hidden = true;
    await refresh(); if (state.admin) await loadAdmin();
  } catch (err){ console.error(err); msg.textContent = t("f_err"); }
  finally { $("#f-submit").disabled = false; }
});

// ---------- admin ----------
function adminRow(e, actions){
  const when = e.repeat === "weekly" ? `${t("every", weekdayName(Number(e.weekday)))} · ${e.start_date}${e.end_date ? " → " + e.end_date : ""}` : e.start_date;
  return `<div class="qitem"><div><h3>${esc(e.title)}</h3><div class="note">${esc(e.host)} · ${esc(e.is_home ? t("private_home") : e.venue || "")} · ${esc(e.area || "")}<br>${esc(when)} · ${esc(fmtTime(e.start_time))}${e.contact ? " · " + esc(e.contact) : ""}${e.description ? "<br>" + esc(e.description) : ""}</div></div><div class="actions">${actions}</div></div>`;
}
function renderAdmin(){
  const pending = state.all.filter(e => e.status === "pending");
  const approved = state.all.filter(e => e.status === "approved").sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  $("#qcount").textContent = pending.length; $("#qcount").hidden = !pending.length;
  $("#queue").innerHTML = pending.length ? pending.map(e => adminRow(e,
    `<button class="btn" data-act="approve" data-id="${esc(e.id)}">${esc(t("approve"))}</button><button class="btn ghost" data-act="decline" data-id="${esc(e.id)}">${esc(t("decline"))}</button>`)).join("")
    : `<div class="empty">${esc(t("pending_none"))}</div>`;
  $("#live").innerHTML = approved.length ? approved.map(e => adminRow(e,
    `<button class="btn danger" data-act="remove" data-id="${esc(e.id)}">${esc(t("remove"))}</button>`)).join("")
    : `<div class="empty">${esc(t("live_none"))}</div>`;
}
async function loadAdmin(){
  state.all = await api.all(); renderAdmin();
  try { state.requests = await api.inquiries(); } catch (err){ console.error(err); state.requests = []; }
  renderRequests();
}
function renderRequests(){
  const box = $("#requests"); if (!box) return;
  const reqs = (state.requests || []).filter(r => r.status === "new");
  box.innerHTML = reqs.length ? reqs.map(r => {
    const when = new Date(r.created_at).toLocaleDateString(locale(), { day: "numeric", month: "short" });
    const choice = choiceLabel(r.kind, r.choice);
    return `<div class="qitem"><div><h3>${esc(r.name)} <span class="pill kind">${esc(t("kind_" + r.kind))}</span></h3><div class="note">${esc(choice)}${r.start_date ? " · " + esc(r.start_date) : ""} · ${esc(when)}<br><a href="mailto:${encodeURIComponent(r.email)}">${esc(r.email)}</a>${r.phone ? " · " + esc(r.phone) : ""}${r.message ? "<br>" + esc(r.message) : ""}</div></div><div class="actions"><button class="btn ghost" data-act="done" data-id="${esc(r.id)}">${esc(t("q_done"))}</button></div></div>`;
  }).join("") : `<div class="empty">${esc(t("requests_none"))}</div>`;
}
$("#view-admin").addEventListener("click", async ev => {
  const b = ev.target.closest("button[data-act]"); if (!b) return;
  if (b.dataset.act === "remove" && !b.dataset.armed){ b.dataset.armed = "1"; b.textContent = t("confirm_remove"); return; }
  b.disabled = true;
  try {
    if (b.dataset.act === "approve"){ await api.setStatus(b.dataset.id, "approved"); toast(t("approved_t")); }
    if (b.dataset.act === "decline"){ await api.setStatus(b.dataset.id, "rejected"); toast(t("declined_t")); }
    if (b.dataset.act === "remove"){ await api.remove(b.dataset.id); toast(t("removed_t")); }
    if (b.dataset.act === "done"){ await api.inquiryDone(b.dataset.id); toast(t("done_t")); }
    await loadAdmin(); await refresh();
  } catch (err){ console.error(err); toast(t("f_err")); b.disabled = false; }
});
function becomeAdmin(){
  state.admin = true;
  $("#tabAdmin").hidden = false; $("#loginBox").hidden = true; $("#adminBox").hidden = false;
  $("#hostNote").textContent = t("admin_add_note"); $("#f-submit").textContent = t("f_add");
  loadAdmin().catch(console.error);
}
$("#loginForm").addEventListener("submit", async ev => {
  ev.preventDefault();
  if (!live){ becomeAdmin(); return; }
  const email = $("#loginEmail").value.trim();
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname + "?admin" } });
  $("#loginMsg").textContent = error ? t("f_err") : t("admin_link_sent");
});
$("#signOut").addEventListener("click", async () => { if (live) await sb.auth.signOut(); location.href = location.pathname; });
async function checkAdmin(){
  if (!live) return;
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  const { data, error } = await sb.rpc("is_admin");
  if (!error && data === true) becomeAdmin();
  else { $("#loginMsg").textContent = t("admin_not"); }
}


// ---------- mridanga lessons and harmonium rental ----------
function money(n){ return lang === "fr" ? `${n} $` : `$${n}`; }
function choiceLabel(kind, c){
  const map = kind === "harmonium"
    ? { three_months: "h_3months", six_months: "h_6months", buy: "h_buy", other: "h_other" }
    : { L1: "m_l1", L2: "m_l2", L3: "m_l3", L4: "m_l4", private: "m_private", videos: "m_videos", unsure: "m_unsure" };
  if (kind === "harmonium" && c && c.includes(":")){ const [inst, len] = c.split(":"); return t("inst_" + inst) + " · " + (map[len] ? t(map[len]) : len); }
  return map[c] ? t(map[c]) : (c || "");
}
function renderPages(){
  const links = [];
  if (CFG.MRIDANGA_VIDEOS_URL) links.push(`<a class="btn" href="${esc(CFG.MRIDANGA_VIDEOS_URL)}" target="_blank" rel="noopener">${esc(t("m_get_videos"))} ↗</a>`);
  if (CFG.MRIDANGA_YOUTUBE_URL) links.push(`<a class="btn ghost" href="${esc(CFG.MRIDANGA_YOUTUBE_URL)}" target="_blank" rel="noopener">${esc(t("m_watch_free"))} ↗</a>`);
  $("#m-links").innerHTML = links.join("");
  const R = CFG.HARMONIUM_RATES || {}, notes = t("h_rate_note");
  const offers = [["three_months", "h_3months", "h_rent"], ["six_months", "h_6months", "h_rent"]]
    .filter(([k]) => R[k] != null).map(([k, lbl, tag]) => [k, lbl, tag, R[k]]);
  if (CFG.HARMONIUM_BUY_PRICE != null) offers.push(["buy", "h_buy", "h_buy_short", CFG.HARMONIUM_BUY_PRICE]);
  $("#h-rates").innerHTML = offers.map(([k, lbl, tag, price]) => `<article class="offer"><p class="kicker">${esc(t(tag))}</p><h3>${esc(t(lbl))}</h3><div class="big-price">${esc(money(price))}</div><p>${esc(notes[k] || "")}</p></article>`).join("");
  const photos = CFG.HARMONIUM_PHOTOS || [];
  $("#h-gallery").hidden = !photos.length;
  $("#h-gallery").innerHTML = photos.map((src, i) => `<img src="${esc(src)}" alt="${esc(t("kind_harmonium"))} ${i + 1}" loading="lazy">`).join("");
}
function mailtoFor(rec){
  const subject = `${t("kind_" + rec.kind)}: ${choiceLabel(rec.kind, rec.choice)} (${rec.name})`;
  const body = [rec.name, rec.email, rec.phone, choiceLabel(rec.kind, rec.choice), rec.start_date, "", rec.message].filter(x => x != null).join("\n");
  return `mailto:${CFG.CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
async function sendInquiry(ev){
  ev.preventDefault();
  const form = ev.target, kind = form.dataset.kind, msg = form.querySelector("[data-msg]");
  const v = n => (form.elements[n] ? form.elements[n].value.trim() : "");
  if (v("website")) { msg.textContent = t("q_sent"); return; } // spam trap
  if (!v("name") || !/^\S+@\S+\.\S+$/.test(v("email"))){ msg.textContent = t("q_need"); (v("name") ? form.elements.email : form.elements.name).focus(); return; }
  const rec = { kind, name: v("name"), email: v("email"), phone: v("phone") || null, choice: kind === "harmonium" ? [v("instrument"), v("choice")].filter(Boolean).join(":") : (v("choice") || null),
    start_date: v("start_date") || null, message: v("message") || null, language: lang };
  const btn = form.querySelector("button[type=submit]"); btn.disabled = true; msg.textContent = "";
  try {
    await api.inquire(rec);
    toast(t("q_sent")); msg.textContent = t("q_sent"); form.reset();
    if (state.admin) loadAdmin().catch(console.error);
  } catch (err){
    console.error(err);
    msg.innerHTML = `${esc(t("q_fallback"))} <a href="${esc(mailtoFor(rec))}">${esc(t("q_mail_instead"))}</a>`;
  } finally { btn.disabled = false; }
}
$("#mForm").addEventListener("submit", sendInquiry);
$("#hForm").addEventListener("submit", sendInquiry);

// ---------- boot ----------
async function refresh(){
  try { state.events = await api.approved(); state.loadError = false; }
  catch (err){ console.error(err); state.loadError = true; }
  state.loaded = true; render();
}
applyLang();
$("#demoBanner").hidden = live;
render();
refresh().then(() => fitToResults(occurrences()));
const wantsAdmin = new URLSearchParams(location.search).has("admin");
if (wantsAdmin){ $("#tabAdmin").hidden = false; showTab("admin"); }
else if (["host", "mridanga", "harmonium"].includes(location.hash.slice(1))) showTab(location.hash.slice(1));
window.addEventListener("hashchange", () => { const h = location.hash.slice(1); if (["host", "mridanga", "harmonium"].includes(h)) showTab(h); });
checkAdmin().catch(console.error);
if (live) sb.auth.onAuthStateChange((evt) => { if (evt === "SIGNED_IN" && !state.admin) checkAdmin(); });
})();
