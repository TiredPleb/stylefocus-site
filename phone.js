/* StyleFocus phone: a live copy of the 1.12 launcher, as many as you like on one page.
     const phone = createPhone(host, { label: "Home", live: true, theme: "ps1", ... })
     phone.set({ accent: "sage" }, { home: true })   change settings, optionally going back to home
     phone.go("home" | "left" | "drawer" | "lock")   turn to a page
     phone.open("settings" | "focus" | "menu" | "gate" | "locked" | "recents", app)
     phone.onchange = (phone) => {}                  runs after every redraw
   live: false draws a picture of a phone: nothing in it can be tapped or focused, only the clock moves.
   Everything is demo data. Nothing is saved and nothing is sent anywhere. */
window.createPhone = (() => {
  "use strict";

  const icon = (size, body, width = 1.8) => `<svg style="--s:${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const APPS = {
    WhatsApp: ["#22c55e", `<path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"/><path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/>`, "chat"],
    Calendar: ["#0d9488", `<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/>`, "month"],
    Notes: ["#d97706", `<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>`, "page"],
    Messages: ["#0284c7", `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>`, "chat"],
    Phone: ["#059669", `<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>`, "rows"],
    Camera: ["#52525b", `<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>`],
    "Focus Timer": ["#ea580c", `<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>`],
    Gmail: ["#dc2626", `<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="m3.5 7.5 8.5 6 8.5-6"/>`, "rows"],
    Instagram: ["#c026d3", `<rect width="20" height="20" x="2" y="2" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/>`],
    Spotify: ["#16a34a", `<circle cx="12" cy="12" r="10"/><path d="M7 9.5c3.5-1 7.500-.6 10.500 1M7.700 13c2.800-.7 5.900-.4 8.300.9M8.500 16.200c2.100-.5 4.300-.3 6.100.7"/>`, "player"],
    Weather: ["#2563eb", `<path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.8A6 6 0 1 0 6 17.7"/><path d="M6 19h11.5"/>`],
    Calculator: ["#4f46e5", `<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h4"/>`],
    Soundscape: ["#7c3aed", `<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/>`, "player"],
    X: ["#3f3f46", `<path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/>`],
    YouTube: ["#b91c1c", `<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9.200v5.600l5-2.800z"/>`],
  };
  // What a recent-apps card shows: a rough sketch of the app, not a copy of it. An app without a kind gets "feed".
  const bars = (...widths) => widths.map((w) => `<i style="width:${w}%"></i>`).join("");
  const SKETCH = {
    chat: [58, -46, 72, 38, -64, -34, 52, -58, 44].map((w) => `<i class="${w < 0 ? "me" : "you"}" style="width:${Math.abs(w)}%"></i>`).join(""),
    rows: [74, 58, 82, 64, 70, 52].map((w) => `<span class="p-sk-row"><i></i><span>${bars(w, w * 0.6)}</span></span>`).join(""),
    page: `${bars(56)}<span class="p-sk-gap"></span>${bars(96, 88, 100, 62)}<span class="p-sk-gap"></span>${bars(92, 100, 78, 44)}`,
    month: `<span class="p-sk-days">${Array.from({ length: 35 }, (_, i) => `<i${i === 17 ? ' class="on"' : ""}></i>`).join("")}</span><span class="p-sk-gap"></span><i class="on tall"></i><i class="tall"></i><i class="tall"></i>`,
    player: `<span class="p-sk-art"></span>${bars(66, 40)}<span class="p-sk-gap"></span><i class="p-sk-played"></i><span class="p-sk-keys"><i></i><i></i><i></i></span>`,
    feed: `<span class="p-sk-art wide"></span>${bars(82, 54)}<span class="p-sk-gap"></span><span class="p-sk-art wide"></span>${bars(70)}`,
  };
  // On a phone, Custom is your own photo. These examples stand in for it: a loose net over one quiet tint (the tints are in phone.css).
  const NETS = [["dark", "Dark"], ["grey", "Grey"], ["light", "Light"], ["orange", "Orange"], ["blue", "Blue"], ["green", "Green"]];
  function net(ink) {
    const at = (u, v) => [300 * u + 20 * Math.sin(5.2 * v + 2.4 * u) + 8 * Math.sin(11 * v + 1), 638 * v + 24 * Math.sin(4.1 * u + 3.1 * v + 0.8) + 8 * Math.sin(9 * u + 2)].map((n) => n.toFixed(1)).join(" ");
    const lines = (n, point) => Array.from({ length: n + 5 }, (_, i) => `M${Array.from({ length: 32 }, (_, k) => point((i - 2) / n, (k - 3) / 25)).join("L")}`).join("");
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 638" preserveAspectRatio="xMidYMid slice"><path d="${lines(11, at)}${lines(23, (v, u) => at(u, v))}" fill="none" stroke="${ink}" stroke-opacity=".13" stroke-width=".8"/></svg>`)}")`;
  }
  const ALL_APPS = Object.keys(APPS).sort((a, b) => a.localeCompare(b));
  const GRID_APPS = ["Phone", "Messages", "WhatsApp", "Gmail", "Calendar", "Notes", "Camera", "Spotify", "Focus Timer", "Weather", "Calculator", "Soundscape", "Instagram", "X", "YouTube"];
  const USED = { WhatsApp: 14, Notes: 11, Messages: 8, Gmail: 6, Calendar: 2 };
  const I = {
    timer: APPS["Focus Timer"][1],
    gear: `<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>`,
    recents: `<path d="M6 5v14M12 5v14M18 5v14"/>`, home: `<rect x="5" y="5" width="14" height="14" rx="4"/>`, back: `<path d="M15 18l-6-6 6-6"/>`,
    tick: `<path d="M4 12l5 5L20 6"/>`, dots: `<path d="M12 5h.01M12 12h.01M12 19h.01"/>`, plus: `<path d="M12 5v14M5 12h14"/>`, up: `<path d="M6 15l6-6 6 6"/>`,
    mic: `<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>`,
  };

  const DELAYS = [["Off", 0], ["5s", 5], ["30s", 30], ["5m", 300], ["1h", 3600], ["24h", 86400]];
  const WIDGETS = { intentions: "Intentions", notifications: "Notifications", scratchpad: "Scratchpad", calendar: "Calendar", screentime: "Time Pulse" };
  const PAGES = ["left", "home", "drawer"];
  const SHEETS = ["settings", "focus", "menu"];

  const DEFAULTS = {
    label: "StyleFocus", live: true, swipe: true, fixedNow: null,
    screen: "home", overlay: null, settingsTab: "layout", menuApp: "WhatsApp", gatedApp: "Instagram", gateSeconds: 5,
    theme: "obsidian", matteBlack: false, accent: "orange", typo: "clean", grayscale: false, homeScale: 100, drawerScale: 100,
    mode: "minimal", mainPage: "style", showIcons: true, showLabels: true, showSettingsWheel: true, alignment: "left",
    clockStyle: "editorial", use24Hour: false, showTime: true, showDate: true, showTemp: true, batteryDisplay: "normal", battery: 76,
    showDock: true, dockLeft: "Phone", dockRight: "Camera", recentsBg: "default", recentsNet: "dark", recent: ["Spotify", "WhatsApp", "Calendar", "Notes"], showScreenTime: false, showAppUsage: false,
    pinned: ["WhatsApp", "Calendar", "Notes", "Messages", "Gmail", "Spotify"], hidden: [], delays: { Instagram: 30, X: 30, YouTube: 30, WhatsApp: 5 },
    intention: "Finish deep work before checking feeds",
    focusAppsOn: true, focusApps: ["WhatsApp", "Calendar", "", ""], widgets: ["intentions", "scratchpad"],
    tasks: [{ text: "Morning walk without phone", done: true }, { text: "Finish writing before feeds", done: false }, { text: "Read 20 pages tonight", done: false }],
    notes: "Dentist tomorrow 15:30",
    notices: [{ app: "Messages", title: "Alex", text: "Still on for coffee later?", urgent: true }, { app: "Gmail", title: "Your weekly receipt", text: "" }],
    focusLeft: 0, focusMinutes: 25, advancedLock: false, blocked: ["Instagram", "X", "YouTube"],
    calendarApp: "Phone default", remindersApp: "Ask each time", aiApp: "Claude", googleTasks: false,
    lockOn: true, lockClock: "home", lockDate: true, lockBattery: true, lockNext: true, lockCount: true,
  };
  const FRESH = { picker: null, taskMenu: null, removed: null, editing: false, draft: "", query: "", showHidden: false, pin: "", pinSaved: false, dictating: false, tab: null };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  // Same as formatDurationCompact in the app: 1:02:03, 24:59, 30s.
  const duration = (s) => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h}:${pad(m)}:${pad(s % 60)}` : m ? `${m}:${pad(s % 60)}` : `${s}s`; };

  // "Words" clock: 13:15 reads One Fifteen.
  const SMALL = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty"];
  const minuteWords = (m) => m === 0 ? "O'Clock" : m < 10 ? `Oh ${SMALL[m]}` : m < 20 ? SMALL[m] : `${TENS[Math.floor(m / 10)]} ${SMALL[m % 10]}`.trim();
  // Sized once for the longest time of day, in phone pixels, so a new minute never moves the page.
  const pen = document.createElement("canvas").getContext("2d"), LONGEST = "Twelve Twenty Seven", asked = new Set();
  function wordsSize(screen) {
    const css = getComputedStyle(screen);
    pen.font = `${css.getPropertyValue("--p-clock-weight").trim()} 100px ${css.getPropertyValue("--p-font").trim()}`;
    // Measured again once the real font is in. Each font is asked for by name: Safari never says when its fonts are done.
    if (!asked.has(pen.font)) { asked.add(pen.font); document.fonts?.load(pen.font, LONGEST).then(() => phones.forEach((p) => p.fit()), () => {}); }
    return Math.min(34, (256 * 96) / pen.measureText(LONGEST).width).toFixed(2);
  }

  // One ticker for every phone on the page.
  const phones = new Set();
  let minute = new Date().getMinutes();
  setInterval(() => {
    const next = new Date().getMinutes(), turned = next !== minute;
    minute = next;
    for (const p of phones) {
      if (p.host.isConnected) p.seen = true;
      else if (p.seen) { phones.delete(p); continue; }
      p.tick(turned);
    }
  }, 1000);

  return function createPhone(host, options = {}) {
    const state = { ...structuredClone({ ...DEFAULTS, ...options }), ...FRESH };
    const live = state.live;
    let focusEndsAt = 0, gateEndsAt = 0;

    host.classList.add("phone-host");
    host.innerHTML = `<div class="phone-chassis"><div class="phone-bezel"><div class="phone-screen">
      <div class="p-top"><div class="p-camera-hole"></div><div class="p-top-actions"></div></div>
      <div class="p-screen-body"><div class="p-viewport no-bar"></div><div class="p-dock"></div><div class="p-sheets"></div></div>
      <div class="p-toast" role="status"></div>
      <div class="p-navbar">${[["recents", "Recent apps"], ["home", "Home"], ["back", "Back"]].map(([id, name]) => `<button class="p-nav-btn" type="button" data-do="${id}" aria-label="${name}">${icon(13, I[id], 2.2)}</button>`).join("")}</div>
    </div></div></div>`;
    const chassis = host.firstElementChild;
    const $ = (sel) => chassis.querySelector(sel);
    const screen = $(".phone-screen"), topBar = $(".p-top-actions"), viewport = $(".p-viewport"), dock = $(".p-dock"), sheets = $(".p-sheets"), navbar = $(".p-navbar"), toastEl = $(".p-toast");
    if (live) chassis.setAttribute("role", "group");
    else { chassis.inert = true; chassis.setAttribute("aria-hidden", "true"); }
    screen.tabIndex = -1;

    /* ---------- state helpers ---------- */
    const now = () => new Date(state.fixedNow ?? Date.now());
    const secondsLeft = () => !state.focusLeft ? 0 : live ? Math.max(0, (focusEndsAt - Date.now()) / 1000) : state.focusLeft * 60;
    const focusOn = () => secondsLeft() > 0;
    const isBlocked = (name) => focusOn() && state.blocked.includes(name);
    const eInk = () => state.grayscale && state.mode === "minimal";
    const delayName = (s) => DELAYS.find(([, n]) => n === s)?.[0] ?? duration(s);
    const beginFocus = (minutes) => { state.focusLeft = minutes; focusEndsAt = Date.now() + minutes * 60000; };
    const closeAll = () => { stopGate(); Object.assign(state, { overlay: null, picker: null, taskMenu: null, editing: false }); };

    let toastTimer = 0;
    function toast(text) { if (!live) return; toastEl.textContent = text; toastEl.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("on"), 2400); }

    /* ---------- clock and home ---------- */
    function clock(style = state.clockStyle) {
      const d = now(), h = d.getHours(), m = d.getMinutes();
      const hh = pad(state.use24Hour ? h : h % 12 || 12), ampm = state.use24Hour ? "" : `<span class="ampm">${h < 12 ? "AM" : "PM"}</span>`;
      if (style === "words") return `<div class="p-clock words">${SMALL[h % 12 || 12]} <span class="accent">${minuteWords(m)}</span></div>`;
      if (style === "split") return `<div class="p-clock split"><span>${hh}:${pad(m)}</span>${ampm}</div>`;
      return `<div class="p-clock">${hh}<span class="accent">:</span>${pad(m)}${ampm}</div>`;
    }
    const dateText = (length) => now().toLocaleDateString("en-US", length === "long" ? { weekday: "long", month: "long", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
    // One line under the clock. Tap it to change it, as in the app.
    const note = () => state.editing ? `<input class="p-note" aria-label="Today's intention" maxlength="160" value="${esc(state.intention)}" data-in="intention" />` : `<button class="p-note ${state.intention.trim() ? "" : "blank"}" type="button" data-do="edit">${esc(state.intention.trim() || "Tap to set today's intention...")}</button>`;
    function chrome() {
      const line = `<div class="p-battery-line"><div class="p-battery-fill" style="width:${state.battery}%"></div></div>`;
      const meta = [state.showDate && dateText("short"), state.showTemp && "16° Clear", state.showScreenTime && state.mainPage === "style" && "41m used in the last 24h"].filter(Boolean);
      return `<div class="p-chrome">${state.batteryDisplay === "line-above" ? line : ""}${state.showTime ? clock() : ""}${state.batteryDisplay === "line-below" ? line : ""}${meta.length ? `<div class="p-meta">${meta.join(" · ")}</div>` : ""}${state.mode === "minimal" || state.mainPage === "focus" ? note() : ""}</div>`;
    }
    const tile = (name, size, cls = "p-app-icon") => `<span class="${cls}" style="background:${APPS[name]?.[0] ?? "#52525b"}">${icon(size, APPS[name]?.[1] ?? "", 2)}</span>`;
    const spoken = (name, off) => off ? `aria-label="${esc(name)}, locked"` : "";
    function appRow(name) {
      const off = isBlocked(name), left = state.alignment === "left";
      const side = off && left ? `<span class="p-app-usage locked">Locked</span>` : state.showAppUsage && left && USED[name] ? `<span class="p-app-usage">${USED[name]}m</span>` : "";
      return `<button class="p-app-row ${off ? "blocked" : ""}" type="button" data-app="${esc(name)}" ${spoken(name, off)}><span class="p-app-left">${state.showIcons ? tile(name, 15) : ""}<span class="p-name">${esc(name)}</span></span>${side}</button>`;
    }
    function appGrid(names) {
      return `<div class="p-icon-grid">${names.map((n) => { const off = isBlocked(n); return `<button class="p-grid-item ${off ? "blocked" : ""}" type="button" data-app="${esc(n)}" ${spoken(n, off)}>${state.showIcons ? tile(n, 19, "p-grid-tile") : ""}<span class="${state.showLabels ? "p-name" : "p-sr"}">${off ? "Locked" : esc(n.replace(" Timer", ""))}</span></button>`; }).join("")}</div>`;
    }
    const useGrid = () => state.mode === "normal" || !state.showLabels;
    // As in the app: hiding an app takes it off the home page too, and with nothing pinned the first six stand in.
    const shown = (names) => names.filter((n) => !state.hidden.includes(n));
    const pinned = () => { const some = shown(state.pinned); return some.length ? some : shown(ALL_APPS).slice(0, 6); };
    const styleBody = () => useGrid() ? appGrid(state.mode === "normal" ? shown(GRID_APPS) : pinned()) : `<div class="p-app-list">${pinned().map(appRow).join("")}</div>`;

    /* ---------- Focus page ---------- */
    const more = (attrs, label) => `<button class="p-more" type="button" ${attrs} aria-label="${esc(label)}">${icon(14, I.dots, 3)}</button>`;
    const widget = {
      intentions() {
        const rows = state.tasks.map((t, i) => `<div class="p-task-row"><button class="p-task" type="button" aria-pressed="${t.done}" data-do="task" data-a="${i}"><span class="p-checkbox ${t.done ? "checked" : ""}">${t.done ? icon(10, I.tick, 3.5) : ""}</span><span class="${t.done ? "done" : ""}">${esc(t.text)}</span></button>${more(`data-do="taskMenu" data-a="${i}"`, `Send ${t.text}`)}</div>${state.taskMenu === i ? `<div class="p-task-menu"><button type="button" data-do="taskEvent" data-a="${i}">Add to Calendar</button><button type="button" data-do="remind">Send to Reminders</button><button type="button" data-do="connected">Choose apps…</button></div>` : ""}`);
        if (state.removed) rows.splice(state.removed.index, 0, `<div class="p-undo"><span>Removed.</span><button type="button" data-do="undo">Undo</button></div>`);
        return `<section class="p-card"><div class="p-card-head"><span>Intentions</span>${state.googleTasks ? "<span>Google Tasks</span>" : ""}</div>${rows.join("")}<form class="p-task-row p-add"><input aria-label="Add intention" placeholder="Add intention..." maxlength="80" value="${esc(state.draft)}" data-in="draft" /><button class="p-more" type="submit" aria-label="Add">${icon(16, I.plus, 2.2)}</button></form></section>`;
      },
      notifications: () => `<section class="p-card"><div class="p-card-head"><span>Notification Filter</span></div>${state.notices.map((n) => `<div class="p-notice"><small class="${n.urgent ? "urgent" : ""}">${esc(n.app)} · ${n.urgent ? "Direct" : "Batched"}</small><strong>${esc(n.title)}</strong></div>`).join("") || `<div class="p-hint">No active notifications.</div>`}</section>`,
      scratchpad: () => `<section class="p-pad"><label>Scratchpad</label><textarea aria-label="Scratchpad" maxlength="300" data-in="notes">${esc(state.notes)}</textarea><div class="p-pad-row"><button type="button" data-do="lineEvent">Line → Event</button><button type="button" data-do="say" data-a="Opens your share menu">Share</button><button type="button" data-do="ai">AI</button><button type="button" class="${state.dictating ? "on" : ""}" data-do="dictate" aria-label="Dictate">${icon(14, I.mic, 2)}</button></div></section>`,
      calendar() {
        const d = now(), y = d.getFullYear(), m = d.getMonth(), lead = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
        return `<section class="p-card"><div class="p-card-head"><span>${d.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</span></div><div class="p-cal">${["M", "T", "W", "T", "F", "S", "S"].map((w) => `<i>${w}</i>`).join("")}${"<span></span>".repeat(lead)}${Array.from({ length: days }, (_, i) => i + 1 === d.getDate() ? `<b>${i + 1}</b>` : `<span>${i + 1}</span>`).join("")}</div></section>`;
      },
      screentime: () => `<section class="p-card"><div class="p-card-head"><span>Time Pulse</span><span>41m</span></div>${Object.entries(USED).slice(0, 3).map(([n, min]) => `<div class="p-pulse"><div><span>${n}</span><span>${min}m</span></div><i style="--w:${Math.round(min / 14 * 100)}%"></i></div>`).join("")}</section>`,
    };
    // "Automatic" (App 1 and 2) takes the next pinned app; an extra slot left at "None" stays empty.
    function focusApps() {
      const spare = pinned().filter((n) => !state.focusApps.includes(n));
      return [...new Set(state.focusApps.map((n, i) => n || (i < 2 && spare.shift())).filter(Boolean))];
    }
    function focusBody(isHome) {
      const apps = isHome && state.focusAppsOn ? focusApps() : [];
      const list = !apps.length ? "" : useGrid() ? appGrid(apps) : `<div class="p-app-list tight">${apps.map(appRow).join("")}</div>`;
      return `${isHome ? "" : `<div class="p-focus-title">Focus</div>`}${list}${state.widgets.map((id) => widget[id]?.() ?? "").join("") || `<p class="p-hint">No widgets yet. Pick up to three in Settings → Focus.</p>`}`;
    }
    function page(isHome) {
      const style = isHome === (state.mainPage === "style"), centered = state.alignment === "center" && state.mode === "minimal";
      return `<div class="p-home ${centered && (style || isHome) ? "centered" : ""}">${isHome ? chrome() : ""}${style ? styleBody() : focusBody(isHome)}</div>`;
    }

    /* ---------- all apps, lock, pauses ---------- */
    function drawerRows() {
      const q = state.query.trim().toLowerCase();
      const found = ALL_APPS.filter((n) => state.hidden.includes(n) === state.showHidden && n.toLowerCase().includes(q));
      if (!found.length) return `<p class="p-empty">${state.showHidden && !q ? "Nothing hidden" : "No matching apps"}</p>`;
      return found.map((n) => {
        const off = isBlocked(n), wait = state.mode === "minimal" ? state.delays[n] : 0;
        const sub = [off ? "Locked" : wait ? `${duration(wait)} Pause` : "", state.showAppUsage && USED[n] ? `${USED[n]}m` : ""].filter(Boolean).join(" · ");
        return `<div class="p-drawer-line" data-letter="${n[0]}"><button class="p-drawer-item ${off ? "blocked" : ""}" type="button" data-app="${n}">${state.showIcons ? tile(n, 15) : ""}<span><span class="title">${n}</span>${sub ? `<span class="sub">${sub}</span>` : ""}</span></button>${more(`data-do="menu" data-a="${n}"`, `Manage ${n}`)}</div>`;
      }).join("");
    }
    const drawer = () => `<div class="p-drawer"><div class="p-search"><input value="${esc(state.query)}" placeholder="${state.showHidden ? "Search hidden..." : `Search ${ALL_APPS.length} apps...`}" aria-label="Search apps" data-in="query" /><button type="button" data-do="flip" data-a="showHidden">${state.showHidden ? "Hidden" : "Visible"}</button></div><div class="p-drawer-body"><div class="p-drawer-list no-bar">${drawerRows()}</div><div class="p-rail">${[...new Set(ALL_APPS.map((n) => n[0]))].map((l) => `<button type="button" data-do="letter" data-a="${l}">${l}</button>`).join("")}</div></div></div>`;
    function lock() {
      const count = state.notices.length + 1;
      return `<div class="p-lock" data-do="home">${clock(state.lockClock === "home" ? undefined : state.lockClock)}${state.lockDate ? `<div class="p-lock-date">${dateText("long")}</div>` : ""}${state.lockBattery ? `<div class="p-lock-dim">${state.battery}%</div>` : ""}${state.lockNext ? `<div class="p-lock-next"><small>Next</small>Tomorrow 15:30 &nbsp;Dentist</div>` : ""}${state.lockCount ? `<div class="p-lock-count">${count} notifications</div>` : ""}<button class="p-unlock" type="button" data-do="home">${icon(13, I.up, 2.2)}Swipe up to unlock</button></div>`;
    }
    const gateLeft = () => live ? Math.max(0, Math.ceil((gateEndsAt - Date.now()) / 1000)) : state.gateSeconds;
    function pause() {
      const app = esc(state.gatedApp), stay = `<button class="p-ghost" type="button" data-do="home">Stay Focused</button>`;
      if (state.overlay === "locked") return `<div class="p-overlay"><div class="p-ov-mid"><div class="p-ov-tag">Focus Timer App Block</div><strong class="big">${app} is Locked</strong><p>Blocked for <span data-left>${duration(secondsLeft())}</span> remaining in Focus Timer.</p></div><div class="p-ov-actions">${stay.replace("Stay Focused", "Stay Focused · Return Home")}</div></div>`;
      const left = gateLeft();
      return `<div class="p-overlay"><div class="p-ov-mid"><div class="p-ov-tag">${focusOn() ? "Focus Timer · 30s Minimum Delay" : "Intentional Friction"}</div><div class="p-ov-big" data-gate>${left ? duration(left) : "Ready"}</div><strong>Pause before opening ${app}</strong></div><div class="p-ov-actions"><button class="p-cta" type="button" data-do="proceed" ${left ? "hidden" : ""}>Proceed to ${app}</button>${stay}</div></div>`;
    }
    // Android draws this screen, not StyleFocus. Only the picture behind it is a StyleFocus setting (Recents Background). Newest app first, older ones to its left.
    function recents() {
      const cards = state.recent.map((n) => `<button class="p-recent" type="button" aria-label="${esc(n)}" data-do="reopen" data-a="${esc(n)}" style="--c:${APPS[n][0]}">${tile(n, 15)}<span class="p-shot"><b>${esc(n)}</b>${SKETCH[APPS[n][2] ?? "feed"]}</span></button>`).join("");
      return `<div class="p-recents">${cards ? `<div class="p-cards no-bar" role="group" aria-label="Recent apps">${cards}</div><button class="p-close-all" type="button" data-do="closeRecent">Close all</button>` : "<p>No recent apps</p>"}</div>`;
    }

    /* ---------- settings ---------- */
    const cap = (t) => `<div class="p-sec-cap">${t}</div>`;
    const hint = (t) => `<p class="p-hint">${t}</p>`;
    const chip = (label, on, attrs) => `<button class="p-chip ${on ? "active" : ""}" type="button" aria-pressed="${on}" ${attrs}>${label}</button>`;
    const PHOTO = `data-do="say" data-a="On your phone you pick a photo here"`;
    // Rows of joined choices; `rows` says how many sit on each line.
    function chips(key, list, rows = [list.length]) {
      let from = 0;
      return rows.map((n) => `<div class="p-opts" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${list.slice(from, (from += n)).map(([id, label]) => chip(label, state[key] === id, `data-do="pick" data-a="${key}" data-b="${id}"`)).join("")}</div>`).join("");
    }
    const sw = (key, label, disabled) => `<button class="p-switch-row" type="button" role="switch" aria-checked="${state[key]}" ${disabled ? "disabled" : ""} data-do="flip" data-a="${key}"><span>${label}</span><span class="p-switch ${state[key] ? "on" : ""}"></span></button>`;
    const picker = (id, title, value) => `<button class="p-pick" type="button" aria-haspopup="menu" data-do="picker" data-a="${id}"><small>${title}</small><span>${esc(value)}</span></button>`;
    const slider = (key, label) => `<label class="p-slide"><span>${label} · ${state[key]}%</span><input type="range" min="80" max="130" step="5" value="${state[key]}" style="--at:${(state[key] - 80) * 2}%" data-in="${key}" data-label="${label}" /></label>`;
    const nets = () => `<div class="p-nets" role="group" aria-label="Example backgrounds">${NETS.map(([id, label]) => `<button class="p-net ${state.recentsNet === id ? "active" : ""}" type="button" aria-label="${label}" aria-pressed="${state.recentsNet === id}" data-net="${id}" data-do="pick" data-a="recentsNet" data-b="${id}"><svg viewBox="0 0 44 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-2 9q12-7 24-1t24-2M-2 21q12-7 24 0t24-3M9-2q-5 16 2 34M23-2q-6 17 1 34M37-2q-5 15 1 34"/></svg></button>`).join("")}</div>`;
    const CLOCKS = [["editorial", "Editorial"], ["split", "Split"], ["words", "Words"]];
    const tabs = {
      layout: () => `<div><div class="p-pair"><div>${cap("Main Page")}${chips("mainPage", [["style", "Style"], ["focus", "Focus"]])}</div><div>${cap("Launcher Mode")}${chips("mode", [["minimal", "Minimal"], ["normal", "Normal"]])}</div></div>${hint("Your home screen. The other page sits to its left.")}</div>
        <div>${cap("Apps")}<div class="p-three">${sw("showIcons", "App Icons")}${sw("showLabels", "App Names")}${sw("showSettingsWheel", "Settings Wheel")}</div></div>
        <div>${cap("Text Size")}<div class="p-pair">${slider("homeScale", "Home")}${slider("drawerScale", "App List")}</div></div>
        <div class="p-pair mid">${cap("Minimal List Alignment")}<div>${chips("alignment", [["left", "Left"], ["center", "Center"]])}</div></div>
        <div>${cap("Dock &amp; Recents")}<div class="p-three">${sw("showDock", "Bottom Dock")}${state.showDock ? picker("dockLeft", "Left", state.dockLeft) + picker("dockRight", "Right", state.dockRight) : ""}</div></div>
        <div>${cap("Recents Background")}${chips("recentsBg", [["default", "Default"], ["black", "Black"], ["custom", "Custom"]])}${state.recentsBg === "custom" ? nets() : ""}${hint(`${state.recentsBg === "custom" ? "On your phone you pick a photo. These are examples: tap" : "Behind Android's recent apps. Tap"} <span role="img" aria-label="the Recent apps button">|||</span> to see ${state.recentsBg === "custom" ? "one" : "it"}.`)}</div>`,
      display() {
        const element = (key, label) => chip(label, state[key], `data-do="flip" data-a="${key}"`);
        return `<div class="p-pair"><div>${cap("Surface Theme")}${chips("theme", [["obsidian", "Obsidian"], ["graphite", "Graphite"], ["matte", "Matte"], ["ps2", "PS2"], ["ps1", "PS1"]], [2, 3])}</div><div>${cap("Text Style")}${chips("typo", [["clean", "Clean"], ["readable", "Readable"], ["retro", "Retro DOS"], ["bold", "Bold"]], [2, 2])}</div></div>
          ${state.theme === "matte" ? `<div class="p-pair mid">${cap("Matte Text Ink")}<div class="p-opts" style="grid-template-columns:1fr 1fr">${chip("White", !state.matteBlack, `data-do="ink" data-a=""`)}${chip("Black", state.matteBlack, `data-do="ink" data-a="1"`)}</div></div>` : ""}
          <div>${cap("Accent Color")}${chips("accent", [["orange", "Orange"], ["ps2_blue", "PS2 Blue"], ["amber", "Amber"], ["sage", "Sage"]])}</div>
          <div class="p-pair">${sw("grayscale", "E-Ink (Grayscale)")}${sw("use24Hour", "24-Hour Clock")}</div>
          <div class="p-pair p-snug" style="grid-template-columns:minmax(0,39fr) minmax(0,61fr)"><div>${cap("Elements")}<div class="p-opts" style="grid-template-columns:repeat(3,minmax(0,1fr))">${element("showTime", "Time")}${element("showDate", "Date")}${element("showTemp", "Temp")}</div></div><div>${cap("Clock Style")}${chips("clockStyle", CLOCKS)}</div></div>
          <div class="p-pair"><div>${cap("Battery Display")}${chips("batteryDisplay", [["normal", "Normal"], ["line-above", "Line Above"], ["line-below", "Line Below"]], [1, 2])}</div><div>${cap("Home Background")}<div class="p-opts" style="grid-template-columns:1fr 1fr">${chip("None", true, `data-do="none"`)}${chip("Photo", false, PHOTO)}</div><div class="p-opts">${chip("Choose photo", false, PHOTO)}</div></div></div>`;
      },
      focus: () => `<div>${cap("Home Layout")}<div class="p-three">${sw("focusAppsOn", "Apps")}${state.focusAppsOn ? picker("slot0", "App 1", state.focusApps[0] || "Automatic") + picker("slot1", "App 2", state.focusApps[1] || "Automatic") : ""}</div>${state.focusAppsOn ? `<div class="p-pair">${picker("slot2", "Extra 1", state.focusApps[2] || "None")}${picker("slot3", "Extra 2", state.focusApps[3] || "None")}</div>${hint("Shown when Focus is your Main Page.")}` : ""}</div>
        <div class="p-pair">${sw("showScreenTime", "Screen Time")}${sw("showAppUsage", "App Time")}</div>
        <div>${cap("Widgets")}${hint("Up to three widgets. One widget fills the page.")}<div class="p-slots">${[1, 2, 3].map((n) => `<span>Slot ${n}</span>`).join("")}${[...Object.entries(WIDGETS), ["", "Empty"]].map(([id, label]) => [0, 1, 2].map((slot) => chip(label, (state.widgets[slot] ?? "") === id, `data-do="widget" data-a="${slot}" data-b="${id}"`)).join("")).join("")}</div></div>
        <div data-connected>${cap("Connected Apps")}${hint("Where the scratchpad, calendar and intentions send things.")}<div class="p-pair" style="margin-top:calc(5 * var(--u))">${picker("calendarApp", "Calendar", state.calendarApp)}${picker("remindersApp", "Reminders", state.remindersApp)}</div><div class="p-pair">${picker("aiApp", "AI", state.aiApp)}<button class="p-pick" type="button" data-do="googleTasks"><small>Google Tasks</small><span>${state.googleTasks ? "My Tasks" : "Connect"}</span></button></div></div>`,
      system: () => `<div>${cap(`Emergency Passcode · ${state.pinSaved ? "Set" : "Not set"}`)}<form class="p-pin-row"><input type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="4–8 digit PIN" aria-label="Demo PIN" value="${esc(state.pin)}" data-in="pin" /><button type="submit">Save</button></form></div>
        <div>${cap("System &amp; Access")}${[["Default Home Launcher", "Active"], ["Screen Time Access", "Granted"], ["Notification Filter Access", "Granted"], ["Calendar Access", "Granted"]].map(([a, b]) => `<div class="p-link-row"><span>${a}</span><span>${b}</span></div>`).join("")}</div>${hint("StyleFocus 1.12")}`,
      lock: () => `<div>${sw("lockOn", "StyleFocus Lock Screen")}${hint("Shows your themed screen when the phone wakes. Swipe up for your normal PIN or fingerprint.")}</div>
        <div>${cap("Clock Style")}${chips("lockClock", [["home", "Same as Home"], ...CLOCKS], [2, 2])}</div>
        <div>${cap("Show")}<div class="p-pair">${sw("lockDate", "Date")}${sw("lockBattery", "Battery")}</div><div class="p-pair" style="margin-top:0">${sw("lockNext", "Next Event")}${sw("lockCount", "Notifications")}</div></div>
        <div>${cap("Background")}<div class="p-opts" style="grid-template-columns:repeat(3,minmax(0,1fr))">${chip("Theme", true, `data-do="none"`)}${["Home photo", "Own photo"].map((l) => chip(l, false, PHOTO)).join("")}</div></div>
        ${state.lockOn ? `<button class="p-act" type="button" data-do="go" data-a="lock">Preview the lock screen</button>` : ""}`,
    };
    const TABS = [["layout", "Layout"], ["display", "Display"], ["focus", "Focus"], ["system", "System"], ["lock", "Lock Screen"]];
    // One half-height, two-column menu for every app choice.
    function pickerList() {
      const id = state.picker;
      if (id.startsWith("slot")) { const n = +id.slice(4), blank = n < 2 ? "Automatic" : "None"; return { now: state.focusApps[n] || blank, list: [blank, ...ALL_APPS], set: (v) => (state.focusApps[n] = v === blank ? "" : v) }; }
      const list = { calendarApp: ["Phone default", "Google Calendar", "Outlook", "Calendar"], remindersApp: ["Ask each time", "Google Tasks", "Keep", "Todoist"], aiApp: ["ChatGPT", "Claude", "Gemini", "Copilot", "Perplexity"] }[id] ?? ALL_APPS;
      return { now: state[id], list, set: (v) => (state[id] = v) };
    }
    function settingsSheet(root) {
      const before = root.querySelector(".p-sheet-scroll")?.scrollTop ?? 0, same = state.tab === state.settingsTab;
      root.querySelector(".p-sheet-body").innerHTML = `<div class="p-sheet-tabs">${TABS.map(([id, l]) => `<button class="p-sheet-tab ${state.settingsTab === id ? "active" : ""}" type="button" aria-pressed="${state.settingsTab === id}" data-do="tab" data-a="${id}">${l}</button>`).join("")}</div><div class="p-sheet-scroll no-bar">${tabs[state.settingsTab]()}</div>`;
      if (same) root.querySelector(".p-sheet-scroll").scrollTop = before;
      state.tab = state.settingsTab;
      let menu = "";
      if (state.picker) { const { now, list } = pickerList(); menu = `<div class="p-menu-wrap" data-do="shade"><div class="p-menu no-bar" role="menu">${list.map((o) => `<button type="button" role="menuitem" class="${o === now ? "on" : ""}" data-do="choose" data-a="${esc(o)}"><span>${esc(o)}</span>${o === now ? icon(13, I.tick, 2.4) : ""}</button>`).join("")}</div></div>`; }
      root.querySelector(".p-menu-host").innerHTML = menu;
    }

    /* ---------- the other sheets ---------- */
    const focusStatus = () => focusOn() ? `Active · ${duration(secondsLeft())} left · 30s minimum breath delay enforced` : "Enforces 30s minimum breath delay and locks selected apps.";
    function timerSheet() {
      const on = focusOn(), off = on ? "disabled" : "";
      return `<div class="p-tray no-bar"><h4>Focus Timer</h4><p class="tint" data-status>${focusStatus()}</p>
        <div class="p-chips">${[15, 25, 45, 60, 90].map((m) => chip(`${m}m`, state.focusMinutes === m, `${off} data-do="minutes" data-a="${m}"`)).join("")}</div>
        ${sw("advancedLock", `Advanced Lock Mode<br/><span class="dim">Lock entire phone until timer ends</span>`, on)}
        <button class="p-cta" type="button" data-do="${on ? "endFocus" : "startFocus"}">${on ? "End Focus Timer" : "Start Focus Session"}</button>
        <p class="dim">Blocked Apps During Focus (${state.blocked.length})</p>
        <div class="p-block-grid">${ALL_APPS.filter((n) => n !== "Focus Timer" && n !== "Phone" && n !== "Camera").map((n) => { const hit = state.blocked.includes(n); return `<button class="p-block ${hit ? "on" : ""}" type="button" role="checkbox" aria-checked="${hit}" aria-label="${n}" title="${n}" ${off} data-do="toggle" data-a="blocked" data-b="${n}">${tile(n, 15)}${hit ? `<i>${icon(8, I.tick, 3.5)}</i>` : ""}</button>`; }).join("")}</div></div>`;
    }
    function menuSheet() {
      const n = esc(state.menuApp), wait = state.delays[state.menuApp] || 0, pinned = state.pinned.includes(state.menuApp), hidden = state.hidden.includes(state.menuApp);
      const act = (label, attrs, bad) => `<button class="p-act ${bad ? "bad" : ""}" type="button" ${attrs}>${label}</button>`;
      return `<div class="p-tray no-bar"><h4>${n}</h4>
        ${act(pinned ? "Unpin from Home" : "Pin to Home", `data-do="keep" data-a="pinned" data-b="${pinned ? "Unpinned" : "Pinned"}"`)}
        <p class="dim">App Delay (${delayName(wait)}) · Max 24h</p>
        <div class="p-chips">${DELAYS.map(([label, s]) => chip(label, wait === s, `data-do="delay" data-a="${s}"`)).join("")}</div>
        ${act(hidden ? "Unhide from Drawer" : "Hide from Drawer", `data-do="keep" data-a="hidden" data-b="${hidden ? "Back in the drawer" : "Hidden from the drawer"}"`)}
        ${act("Open on Google Play", `data-do="say" data-a="Opens Google Play"`)}${act("App Info", `data-do="say" data-a="Opens Android app info"`)}${act("Uninstall App", `data-do="say" data-a="Android asks before uninstalling"`, true)}</div>`;
    }
    function drawSheet() {
      const kind = SHEETS.includes(state.overlay) ? state.overlay : null;
      let root = sheets.lastElementChild;
      if (root && (root.dataset.kind !== kind || root.classList.contains("leaving"))) {
        if (!root.classList.contains("leaving")) {
          const gone = root;
          gone.classList.remove("open"); gone.classList.add("leaving"); gone.inert = true;
          gone.querySelector(".p-menu-host").innerHTML = ""; gone.querySelector(".p-sheet").style.transform = "";
          setTimeout(() => gone.remove(), 180);
        }
        root = null;
      }
      if (!kind) { state.tab = null; return; }
      const opening = !root;
      if (opening) {
        state.tab = null; toastEl.classList.remove("on");
        const name = { settings: "Settings", focus: "Focus Timer", menu: state.menuApp }[kind];
        sheets.insertAdjacentHTML("beforeend", `<div class="p-sheet-root" data-kind="${kind}"><button class="p-scrim" type="button" tabindex="-1" aria-label="Close" data-do="back"></button><div class="p-sheet" role="dialog" tabindex="-1" aria-label="${esc(name)}"><button class="p-sheet-handle" type="button" aria-label="Close ${esc(name)}" data-do="closeSheet"></button><div class="p-sheet-body"></div></div><div class="p-menu-host"></div></div>`);
        root = sheets.lastElementChild;
      }
      if (kind === "settings") settingsSheet(root);
      else {
        const top = root.querySelector(".p-tray")?.scrollTop ?? 0;
        root.querySelector(".p-sheet-body").innerHTML = kind === "focus" ? timerSheet() : menuSheet();
        root.querySelector(".p-tray").scrollTop = top;
      }
      // A picture of a phone starts with its sheet already open.
      if (opening) { if (!live || !drawn) root.querySelector(".p-sheet").style.transition = "none"; root.getBoundingClientRect(); root.classList.add("open"); if (live) setTimeout(() => { const s = root.querySelector(".p-sheet"); if (s) s.style.transition = ""; }, 30); return root.querySelector(".p-sheet"); }
    }

    /* ---------- drawing ---------- */
    let drawn = false;
    function drawTop() {
      // The battery belongs to the home page and to All Apps, never to the page beside home.
      const percent = state.batteryDisplay === "normal" && (state.screen === "home" || state.screen === "drawer");
      topBar.innerHTML = `${percent ? `<span class="p-batt-pct">${state.battery}%</span>` : ""}${focusOn() ? `<button class="p-icon-btn p-count" type="button" aria-label="Focus Timer, running" data-do="timer"><span data-left>${duration(secondsLeft())}</span></button>` : `<button class="p-icon-btn ${state.overlay === "focus" ? "on" : ""}" type="button" aria-label="Focus Timer" data-do="timer">${icon(16, I.timer, 2)}</button>`}${state.showSettingsWheel ? `<button class="p-icon-btn ${state.overlay === "settings" ? "on" : ""}" type="button" aria-label="Settings" data-do="settings">${icon(16, I.gear, 2)}</button>` : ""}`;
    }
    const same = (el) => { const d = el?.dataset; return !d ? null : el.matches(".p-note") ? ".p-note" : el.matches(".p-pin-row button") ? ".p-pin-row button" : d.app ? `[data-app="${CSS.escape(d.app)}"]` : d.do ? `[data-do="${d.do}"]${d.a !== undefined ? `[data-a="${CSS.escape(d.a)}"]` : ""}${d.b !== undefined ? `[data-b="${CSS.escape(d.b)}"]` : ""}` : d.in ? `[data-in="${d.in}"]` : null; };
    function render(top = false) {
      const { overlay } = state, sheet = SHEETS.includes(overlay), isLock = state.screen === "lock" && !overlay, pages = state.screen === "home" || state.screen === "left";
      const active = document.activeElement, held = live && chassis.contains(active) && { same: same(active), sheet: active.closest(".p-sheet-root")?.dataset.kind };
      Object.assign(screen.dataset, { theme: state.theme === "matte" && state.matteBlack ? "paper" : state.theme, accent: state.accent, typo: state.typo });
      screen.className = `phone-screen${overlay === "recents" ? ` recents bg-${state.recentsBg}` : eInk() ? " eink" : ""}${overlay === "focus" || overlay === "menu" ? " dimmed" : ""}${isLock ? " locked" : ""}`;
      if (overlay === "recents" && state.recentsBg === "custom") { screen.dataset.net = state.recentsNet; screen.style.setProperty("--net", net(state.recentsNet === "light" ? "#000" : "#fff")); } else delete screen.dataset.net;
      screen.style.setProperty("--p-scale", state.homeScale / 100); screen.style.setProperty("--p-drawer-scale", state.drawerScale / 100);
      host.dataset.swipe = state.swipe ? "on" : "off";
      if (live) chassis.setAttribute("aria-label", `${state.label}: live StyleFocus preview`);
      drawTop();
      const iconDock = state.showIcons || !state.showLabels;
      dock.style.display = pages && state.showDock && (!overlay || sheet) ? "" : "none";
      dock.classList.toggle("text", !iconDock);
      dock.innerHTML = [state.dockLeft, state.dockRight].map((n) => `<button class="p-dock-btn" type="button" data-app="${esc(n)}" aria-label="${esc(n)}">${!iconDock ? esc(n.slice(0, 10)) : n === "Phone" || n === "Camera" ? icon(21, APPS[n][1], 1.9) : tile(n, 15)}</button>`).join("");
      navbar.style.display = isLock ? "none" : "";
      navbar.classList.toggle("over-sheet", sheet);
      const drawnSheet = drawSheet();
      const keep = top ? 0 : viewport.scrollTop, listTop = top ? 0 : $(".p-drawer-list")?.scrollTop ?? 0;
      viewport.innerHTML = overlay === "gate" || overlay === "locked" ? pause() : overlay === "recents" ? recents() : state.screen === "drawer" ? drawer() : state.screen === "lock" ? lock() : page(state.screen === "home");
      viewport.scrollTop = keep;
      if (listTop && $(".p-drawer-list")) $(".p-drawer-list").scrollTop = listTop;
      topBar.inert = viewport.inert = dock.inert = sheet;
      fit();
      if (held) refocus(held, drawnSheet);
      drawn = true;
      phone.onchange?.(phone);
    }
    // A redraw replaces the buttons. Put the focus back on the same one, else on what opened the sheet, else on the phone, so Tab carries on from there.
    function refocus({ same: sel, sheet }, opened) {
      if (opened) return opened.focus({ preventScroll: true });
      const lost = () => { const a = document.activeElement; return !chassis.contains(a) || a.closest("[inert]"); };
      for (const s of [sel, sheet && lastPick, { settings: '[data-do="settings"]', focus: '[data-do="timer"]', menu: `[data-app="${CSS.escape(state.menuApp)}"]` }[sheet]]) {
        if (s && lost()) [...chassis.querySelectorAll(s)].find((el) => !el.closest("[inert]"))?.focus({ preventScroll: true });
      }
      if (lost()) screen.focus({ preventScroll: true });
    }
    let fitted = "", lastPick = "";
    function fit() { if (chassis.querySelector(".words")) { const size = wordsSize(screen); if (size !== fitted) screen.style.setProperty("--p-words", (fitted = size)); } }

    /* ---------- moving around ---------- */
    function go(name) {
      if (name === "lock" && !state.lockOn) name = "home"; // switched off: the phone has its own
      const step = PAGES.includes(name) && PAGES.includes(state.screen) ? PAGES.indexOf(name) - PAGES.indexOf(state.screen) : 0;
      closeAll(); state.query = ""; state.screen = name; render(true);
      if (step && live) { const el = viewport.firstElementChild; el.style.setProperty("--from", step > 0 ? "45%" : "-45%"); el.classList.add("p-turn"); }
    }
    function back() {
      if (state.picker) { state.picker = null; return render(); }
      if (state.taskMenu !== null) { state.taskMenu = null; return render(); }
      if (state.overlay) { closeAll(); return render(); }
      if (state.screen !== "home") go("home");
    }
    let gateTimer = 0;
    function stopGate() { clearInterval(gateTimer); gateTimer = 0; }
    function openGate(app, seconds) {
      closeAll(); state.gatedApp = app; state.gateSeconds = seconds; state.overlay = "gate"; gateEndsAt = Date.now() + seconds * 1000; render(true);
      if (live) gateTimer = setInterval(() => {
        const left = gateLeft(), el = $("[data-gate]");
        if (el) el.textContent = left ? duration(left) : "Ready";
        if (!left) { stopGate(); const cta = $('[data-do="proceed"]'); if (cta) cta.hidden = false; }
      }, 250);
    }
    function open(kind, app) {
      if (state.screen === "lock") state.screen = "home";
      if (kind === "gate") return openGate(app ?? state.gatedApp, options.gateSeconds ?? 5);
      closeAll();
      if (kind === "menu" && app) state.menuApp = app;
      if (kind === "locked" && app) state.gatedApp = app;
      state.overlay = kind; render(kind === "locked" || kind === "recents");
    }
    const toggle = (kind) => state.overlay === kind ? (closeAll(), render()) : open(kind);
    function launch(name) {
      if (name === "Focus Timer") return toggle("focus");
      if (isBlocked(name)) return open("locked", name);
      // A running Focus session asks for at least 30 seconds before a delayed app, like on the phone.
      const base = state.mode === "minimal" ? state.delays[name] || 0 : 0, wait = base && focusOn() ? Math.max(base, 30) : base;
      if (wait) openGate(name, wait); else opens(name);
    }
    function opens(name) { state.recent = [name, ...state.recent.filter((n) => n !== name)].slice(0, 6); toast(`Opens ${name}`); }
    function lineToEvent(text) {
      const line = (text ?? state.notes.split("\n").find((l) => l.trim()) ?? "").trim();
      const m = line.match(/^(.+?)\s+(today|tomorrow)\s+([01]?\d|2[0-3]):([0-5]\d)$/i);
      const cal = state.calendarApp === "Phone default" ? "" : state.calendarApp;
      if (!m) return toast(line ? `Opens ${cal || "your calendar"} with this line filled in` : "Write a line first");
      const d = now(); if (m[2].toLowerCase() === "tomorrow") d.setDate(d.getDate() + 1);
      toast(`${cal || "New event"}: ${m[1]} · ${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", "")} · ${pad(m[3])}:${m[4]}`);
    }
    let undoTimer = 0;
    function removeTask(i) {
      clearTimeout(undoTimer);
      state.removed = { index: i, task: state.tasks[i] }; state.tasks.splice(i, 1); state.taskMenu = null; render();
      undoTimer = setTimeout(() => { state.removed = null; $(".p-undo")?.remove(); }, 6000);
    }

    /* ---------- what each button does ---------- */
    const acts = {
      none() {}, back, home: () => { closeAll(); state.screen = "home"; render(true); }, recents: () => toggle("recents"), timer: () => toggle("focus"), settings: () => toggle("settings"),
      closeSheet() { closeAll(); render(); }, go, menu: (n) => open("menu", n),
      shade: (a, b, el, target) => { if (target === el) back(); },
      say(text) { if (state.taskMenu !== null) { state.taskMenu = null; render(); } else if (state.overlay === "menu") { closeAll(); render(); } toast(text); },
      pick(key, value) { state[key] = value; render(); },
      // Android opens the app straight away: pauses and blocks are StyleFocus's own.
      reopen(name) { closeAll(); render(true); opens(name); }, closeRecent() { state.recent = []; acts.home(); },
      flip(key) {
        state[key] = !state[key];
        // Icons and names can't both be off, or there would be nothing to tap.
        if (key === "showIcons" && !state.showIcons) state.showLabels = true;
        if (key === "showLabels" && !state.showLabels) state.showIcons = true;
        render();
      },
      edit() { state.editing = true; render(); const el = $("input.p-note"); el.focus({ preventScroll: true }); el.select(); },
      ink(v) { state.matteBlack = !!v; render(); }, tab(id) { state.settingsTab = id; state.picker = null; render(); }, picker(id) { state.picker = id; lastPick = `[data-do="picker"][data-a="${id}"]`; render(); if (chassis.contains(document.activeElement)) $(".p-menu button")?.focus({ preventScroll: true }); },
      choose(v) { pickerList().set(v); state.picker = null; render(); },
      widget(slot, id) { const slots = [0, 1, 2].map((i) => state.widgets[i] === id ? undefined : state.widgets[i]); slots[slot] = id || undefined; state.widgets = slots.filter(Boolean); render(); },
      googleTasks() { state.googleTasks = !state.googleTasks; render(); toast(state.googleTasks ? "Demo: intentions now sync both ways" : "Disconnected"); },
      minutes(m) { state.focusMinutes = +m; render(); },
      startFocus() { beginFocus(state.focusMinutes); closeAll(); render(); toast(state.advancedLock ? `Demo: your phone would lock for ${state.focusMinutes}m` : `Focus on for ${state.focusMinutes}m`); },
      endFocus() { state.focusLeft = 0; render(); },
      toggle(key, name) { state[key] = state[key].includes(name) ? state[key].filter((n) => n !== name) : [...state[key], name]; render(); },
      keep(key, said) { const n = state.menuApp; closeAll(); acts.toggle(key, n); toast(said); },
      delay(s) { state.delays[state.menuApp] = +s; render(); },
      task(i) { state.tasks[i].done = !state.tasks[i].done; render(); if (state.googleTasks) toast("Google Tasks updated too"); },
      taskMenu(i) { state.taskMenu = state.taskMenu === +i ? null : +i; render(); }, taskEvent(i) { state.taskMenu = null; render(); lineToEvent(state.tasks[i].text); },
      remind() { state.taskMenu = null; render(); toast(state.remindersApp === "Ask each time" ? "Opens your share menu" : `Opens ${state.remindersApp} with this filled in`); },
      undo() { clearTimeout(undoTimer); if (state.removed) state.tasks.splice(state.removed.index, 0, state.removed.task); state.removed = null; render(); },
      connected() { state.settingsTab = "focus"; open("settings"); const s = $(".open .p-sheet-scroll"); s.scrollTop = s.scrollHeight; },
      lineEvent: () => lineToEvent(), ai: () => toast(`Opens ${state.aiApp} with your note`),
      dictate() { state.dictating = !state.dictating; render(); if (state.dictating) toast("Speak, and it types here"); },
      proceed() { const app = state.gatedApp; acts.home(); opens(app); },
      letter(l) { const list = $(".p-drawer-list"), row = list.querySelector(`[data-letter="${l}"]`); if (row) list.scrollTo({ top: row.offsetTop - list.firstElementChild.offsetTop, behavior: "smooth" }); },
    };

    if (live) {
      let start = null, press = null, dragged = false, pull = null;
      const settle = () => setTimeout(() => (dragged = false), 60);
      const endPress = () => { if (press) clearTimeout(press.timer); press = null; };

      screen.addEventListener("click", (e) => {
        if (dragged) { dragged = false; e.preventDefault(); return; }
        const el = e.target.closest("[data-app],[data-do]");
        if (!el || el.disabled) return;
        if (el.dataset.app) launch(el.dataset.app); else acts[el.dataset.do]?.(el.dataset.a, el.dataset.b, el, e.target);
      });
      screen.addEventListener("submit", (e) => {
        e.preventDefault();
        if (e.target.matches(".p-pin-row")) { state.pinSaved = state.pin.length >= 4; toast(state.pinSaved ? "Saved (demo only)" : "Enter 4–8 digits"); if (state.pinSaved) state.pin = ""; return render(); }
        const text = state.draft.trim().slice(0, 80);
        if (!text) return;
        state.tasks.push({ text, done: false }); state.draft = ""; render(); $(".p-add input")?.focus({ preventScroll: true });
        if (state.googleTasks) toast("Added to Google Tasks too");
      });
      screen.addEventListener("input", (e) => {
        const el = e.target, key = el.dataset.in;
        if (!key) return;
        if (key === "pin") el.value = el.value.replace(/\D/g, "");
        state[key] = el.type === "range" ? +el.value : el.value;
        if (key === "query") $(".p-drawer-list").innerHTML = drawerRows();
        if (el.type === "range") {
          el.style.setProperty("--at", `${(el.value - 80) * 2}%`); el.previousElementSibling.textContent = `${el.dataset.label} · ${el.value}%`;
          screen.style.setProperty(key === "homeScale" ? "--p-scale" : "--p-drawer-scale", el.value / 100);
        }
      });
      // A card reached by keyboard slides to the middle: browsers leave one alone as soon as its edge is in sight.
      screen.addEventListener("focusin", (e) => { if (!e.target.matches(".p-recent:focus-visible")) return; const card = e.target.getBoundingClientRect(), strip = viewport.getBoundingClientRect(); e.target.parentElement.scrollBy({ left: card.left + card.width / 2 - strip.left - strip.width / 2 }); });
      const doneEditing = () => { if (state.editing) { state.editing = false; render(); } };
      screen.addEventListener("focusout", (e) => { if (state.editing && e.target.matches("input.p-note")) setTimeout(doneEditing); });
      screen.addEventListener("keydown", (e) => { if (state.editing && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); e.stopPropagation(); return doneEditing(); } if (e.key === "Escape" && (state.overlay || state.taskMenu !== null)) { e.stopPropagation(); back(); } });
      screen.addEventListener("contextmenu", (e) => {
        const app = e.target.closest("[data-app]");
        if (app || e.target.closest(".p-task")) e.preventDefault();
        if (!app) return;
        // Some phones report a long press before our own timer does. The finger is still down, so letting go must not count as a tap.
        if (press) { endPress(); start = null; dragged = true; }
        if (state.overlay !== "menu") open("menu", app.dataset.app);
      });

      // Hold an app for its menu, hold an intention to remove it, drag sideways to turn the page, pull a sheet down to close it.
      screen.addEventListener("pointerdown", (e) => {
        dragged = false; endPress(); start = null;
        if (e.button !== 0) return;
        const handle = e.target.closest(".p-sheet-handle");
        if (handle) { pull = { y: e.clientY, by: 0, sheet: handle.parentElement }; handle.setPointerCapture(e.pointerId); return; }
        const app = e.target.closest("[data-app]"), task = e.target.closest(".p-task");
        if (app || task) press = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { press = start = null; dragged = true; app ? open("menu", app.dataset.app) : removeTask(+task.dataset.a); }, app ? 450 : 550) };
        // Fingers slide the recent-apps cards by themselves; a mouse needs help.
        if ((!state.overlay || (e.pointerType === "mouse" && e.target.closest(".p-cards"))) && viewport.contains(e.target) && !(e.pointerType === "mouse" && e.target.closest("input,textarea"))) start = { x: e.clientX, y: e.clientY };
      });
      screen.addEventListener("pointermove", (e) => {
        if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) endPress();
        if (pull) { pull.by = Math.max(0, e.clientY - pull.y); pull.sheet.style.transition = "none"; pull.sheet.style.transform = `translateY(${pull.by}px)`; }
      });
      const release = (e) => {
        endPress();
        if (dragged) settle();
        if (pull) {
          const { by, sheet } = pull; pull = null; sheet.style.transition = ""; sheet.getBoundingClientRect(); sheet.style.transform = "";
          if (by > 6) { dragged = true; settle(); }
          if (by > screen.clientHeight * 0.09) acts.closeSheet();
          return;
        }
        if (!start) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y, far = screen.clientWidth * 0.17; start = null;
        if (state.screen === "lock") { if (dy < -far && Math.abs(dy) > Math.abs(dx)) { dragged = true; settle(); acts.home(); } return; }
        const sideways = Math.abs(dx) >= far && Math.abs(dx) >= Math.abs(dy) * 1.4;
        if (state.overlay) {
          if (Math.hypot(dx, dy) > 9) { dragged = true; settle(); } // a drag never opens the card
          if (sideways) $(".p-cards")?.scrollBy({ left: -Math.sign(dx) * $(".p-recent").offsetWidth });
          return;
        }
        if (!state.swipe || !sideways) return;
        const next = PAGES[PAGES.indexOf(state.screen) + (dx < 0 ? 1 : -1)];
        if (next) { dragged = true; settle(); go(next); }
      };
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", () => { endPress(); start = null; if (dragged) settle(); if (pull) { pull.sheet.style.transition = pull.sheet.style.transform = ""; pull = null; } });
    }

    /* ---------- the shared ticker calls this once a second ---------- */
    function tick(newMinute) {
      if (live && state.focusLeft) {
        if (!focusOn()) { state.focusLeft = 0; if (state.overlay === "locked") closeAll(); render(); toast("Focus session done"); }
        else { const left = duration(secondsLeft()); chassis.querySelectorAll("[data-left]").forEach((el) => (el.textContent = left)); const s = $("[data-status]"); if (s) s.textContent = focusStatus(); }
      }
      if (!newMinute || state.fixedNow !== null) return;
      // Only the time and date are swapped, so nothing you are typing in or have selected is touched.
      const next = document.createElement("div");
      next.innerHTML = $(".p-chrome") ? chrome() : $(".p-lock") ? lock() : "";
      next.querySelectorAll(".p-clock,.p-meta,.p-lock-date").forEach((el) => $(`.${el.classList[0]}`)?.replaceWith(el));
      fit();
    }

    const phone = {
      host, el: screen, state, onchange: null, tick, fit, go, open,
      set(patch, { home = false } = {}) {
        Object.assign(state, structuredClone(patch));
        if ("focusLeft" in patch) beginFocus(state.focusLeft);
        if (home) { closeAll(); state.screen = "home"; }
        // A new look can't be seen on Android's own screen, so that one makes way.
        else if (state.overlay === "recents" && !("recentsBg" in patch || "recentsNet" in patch)) closeAll();
        render(home);
        return phone;
      },
    };
    if (state.focusLeft) beginFocus(state.focusLeft);
    if (state.overlay === "gate" && live) openGate(state.gatedApp, state.gateSeconds); else render();
    phones.add(phone);
    return phone;
  };
})();
