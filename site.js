// The page around the phones: which phone is selected, its controls, and the moods.
(() => {
  // Every mood is a real mix of StyleFocus settings.
  const PLAIN = {
    theme: "obsidian", accent: "orange", typo: "clean", clockStyle: "editorial", use24Hour: false, mode: "minimal", mainPage: "style",
    grayscale: false, matteBlack: false, showIcons: true, showLabels: true, showDock: true, showTime: true, showDate: true, showTemp: true,
    batteryDisplay: "normal", alignment: "left", focusLeft: 0, focusApps: ["WhatsApp", "Calendar", "", ""],
  };
  const MOODS = {
    home: { name: "Home" },
    focus: { name: "Focus", mainPage: "focus", clockStyle: "words", batteryDisplay: "line-below", focusApps: ["Instagram", "Calendar", "", ""], focusLeft: 25 },
    minimal: { name: "Minimal", intention: "Deep work first", grayscale: true, showIcons: false, typo: "retro", use24Hour: true, batteryDisplay: "line-below" },
    dusk: { name: "Dusk", theme: "ps1", accent: "amber", clockStyle: "words", batteryDisplay: "line-below" },
    midnight: { name: "Midnight", theme: "ps2", accent: "ps2_blue", clockStyle: "split", batteryDisplay: "line-below" },
    paper: { name: "Paper", theme: "matte", matteBlack: true, grayscale: true, showIcons: false, clockStyle: "words", batteryDisplay: "line-below" },
    terminal: { name: "Terminal", intention: "Deep work first", accent: "sage", typo: "retro", showIcons: false, use24Hour: true, batteryDisplay: "line-above" },
    fog: { name: "Fog", theme: "graphite", accent: "sage", showIcons: false, alignment: "center", batteryDisplay: "line-below" },
    arcade: { name: "Arcade", theme: "ps1", accent: "ps2_blue", typo: "retro", mode: "normal", clockStyle: "split", batteryDisplay: "line-above" },
    ember: { name: "Ember", typo: "bold", clockStyle: "words", showIcons: false, batteryDisplay: "line-below" },
    blank: { name: "Blank", grayscale: true, showIcons: false, alignment: "center", use24Hour: true, showDate: false, showTemp: false, showDock: false, batteryDisplay: "line-below", intention: "" },
  };
  // "Change the mood" steps through these, left to right.
  const SETS = [["focus", "home", "minimal"], ["midnight", "dusk", "paper"], ["terminal", "arcade", "fog"]];
  const GLOW = { orange: "#f97316", ps2_blue: "#4f7df3", amber: "#fbbf24", sage: "#34d399" };
  const INTENTION = "Finish deep work before checking feeds";
  const look = (id) => { const { name, ...rest } = MOODS[id]; return { ...PLAIN, label: `${name} phone`, intention: INTENTION, ...rest }; };
  const glow = (s) => (s.grayscale ? "#d4d4d8" : GLOW[s.accent]);

  const $ = (sel, root = document) => root.querySelector(sel);
  const all = (sel, root = document) => [...root.querySelectorAll(sel)];
  const row = $("#phones"), units = all(".unit", row), tabs = all("#phone-tabs button");
  const small = matchMedia("(max-width: 759px)"), still = matchMedia("(prefers-reduced-motion: reduce)");
  const phones = (window.phones = {});
  let selected = "home", set = 0;

  /* ---------- controls ---------- */
  const mark = (b, on) => { b.classList.toggle("active", on); b.setAttribute("aria-pressed", on); };
  function sync() {
    const s = phones[selected].state;
    units.forEach((u) => u.classList.toggle("selected", u.dataset.phone === selected));
    tabs.forEach((b) => mark(b, b.dataset.phone === selected));
    // A pause or Android's recent apps fills the phone: then it is on none of the four screens.
    const away = ["gate", "locked", "recents"].includes(s.overlay);
    all("[data-control]").forEach((group) => all("button", group).forEach((b) => mark(b, s[group.dataset.control] === b.dataset.value && !(away && group.dataset.control === "screen"))));
    all("[data-toggle]").forEach((b) => mark(b, !!s[b.dataset.toggle]));
    $('[data-control="accent"]').parentElement.classList.toggle("off", s.grayscale);
    // The page beside the main one is whichever of the two isn't the main page, as in the app.
    const beside = $('[data-control="screen"] [data-value="left"]'), name = s.mainPage === "style" ? "Focus" : "Style";
    beside.textContent = name; beside.title = `${name} page`; beside.setAttribute("aria-label", `${name} page`);
    $('[data-control="screen"] [data-value="lock"]').hidden = !s.lockOn;
  }
  function select(id) { if (id !== selected) { selected = id; sync(); } }

  units.forEach((unit) => {
    const id = unit.dataset.phone;
    const phone = (phones[id] = createPhone($(".phone-host", unit), { live: true, swipe: !small.matches, battery: 76, blocked: ["Instagram", "X"], ...look(id) }));
    phone.onchange = () => { unit.style.setProperty("--glow", glow(phone.state)); if (id === selected) sync(); };
    unit.style.setProperty("--glow", glow(phone.state));
    unit.addEventListener("pointerdown", () => { if (!small.matches) select(id); });
    // The controls follow the Tab key too, also into a phone that only peeks in from the side. (Nothing "related" means the phone put its own focus back after a redraw.)
    // The slide starts a moment later, because Safari scrolls to the button itself first and would stop it.
    unit.addEventListener("focusin", (e) => { if (id !== selected && (!small.matches || e.relatedTarget)) { select(id); setTimeout(() => show(id)); } });
    // On a phone, tapping one that peeks in from the side slides it to the middle (site.css switches its own buttons off).
    unit.addEventListener("click", () => { if (small.matches && id !== selected) show(id); });
  });

  function wear(id, mood, wait = 0) {
    const unit = units.find((u) => u.dataset.phone === id);
    phones[id].set(look(mood), { home: true });
    $(".unit-name", unit).textContent = MOODS[mood].name;
    tabs.find((b) => b.dataset.phone === id).textContent = MOODS[mood].name;
    // The screen goes dark and lights up in its new mood.
    if (!still.matches) phones[id].el.animate([{ opacity: 0, easing: "ease" }, { opacity: 0.08, offset: 0.35, easing: "ease" }, { opacity: 1 }], { duration: 600, delay: wait, fill: "backwards" });
  }

  all("[data-control] button").forEach((b) => b.addEventListener("click", () => {
    const key = b.parentElement.dataset.control, patch = { [key]: b.dataset.value };
    if (key === "screen") return phones[selected].go(b.dataset.value);
    if (key === "theme") patch.matteBlack = false;
    if (key === "accent") patch.grayscale = false;
    if (key === "clockStyle") patch.showTime = true;
    if (b.dataset.value === "split") patch.use24Hour = false;
    phones[selected].set(patch, { home: key === "clockStyle" || key === "batteryDisplay" });
  }));
  all("[data-toggle]").forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.toggle, on = !phones[selected].state[key];
    // As in the app: icons and names can't both be off, and E-Ink belongs to the Minimal list.
    phones[selected].set({ [key]: on, ...(key === "showIcons" && !on && { showLabels: true }), ...(key === "grayscale" && on && { mode: "minimal" }) });
  }));
  $("#shuffle").addEventListener("click", () => {
    set = (set + 1) % SETS.length;
    // All three change at once and light up one after another, so nothing can overwrite what you press next.
    units.forEach((u, i) => wear(u.dataset.phone, SETS[set][i], i * 110));
  });

  // On a phone only one setting shows at a time, so the phone you are changing stays in sight. Theme is open first.
  const rows = all(".control-row").slice(1), picks = document.createElement("div");
  picks.className = "control-picks";
  const openRow = (at) => { rows.forEach((r, i) => r.classList.toggle("open", i === at)); all("button", picks).forEach((b, i) => mark(b, i === at)); };
  rows.forEach((r, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = $(".control-label", r).textContent;
    b.addEventListener("click", () => openRow(i));
    picks.append(b);
  });
  rows[0].before(picks);
  openRow(1);

  /* ---------- on a phone: swipe between the three ---------- */
  const centre = (unit) => unit.offsetLeft - (row.clientWidth - unit.offsetWidth) / 2;
  let steering = 0;
  function show(id, smooth = true) {
    select(id);
    if (!small.matches) return;
    clearTimeout(steering);
    steering = setTimeout(() => (steering = 0), smooth ? 600 : 80);
    row.scrollTo({ left: centre(units.find((u) => u.dataset.phone === id)), behavior: smooth && !still.matches ? "smooth" : "instant" });
  }
  tabs.forEach((b) => b.addEventListener("click", () => show(b.dataset.phone)));
  let queued = false;
  row.addEventListener("scroll", () => {
    if (queued || steering || !small.matches) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      select(units.reduce((a, b) => (Math.abs(centre(b) - row.scrollLeft) < Math.abs(centre(a) - row.scrollLeft) ? b : a)).dataset.phone);
    });
  }, { passive: true });
  small.addEventListener("change", () => { units.forEach((u) => phones[u.dataset.phone].set({ swipe: !small.matches })); show(selected, false); });
  // A phone's address bar sliding away counts as a resize too, so never pull the row from under a finger.
  let touched = false, lifted = 0;
  row.addEventListener("touchstart", () => { clearTimeout(lifted); clearTimeout(steering); touched = true; steering = 0; }, { passive: true });
  for (const end of ["touchend", "touchcancel"]) row.addEventListener(end, () => { lifted = setTimeout(() => (touched = false), 500); }, { passive: true });
  addEventListener("resize", () => { if (!touched) show(selected, false); });

  /* ---------- tiles: small phones, drawn only when they come near the screen ---------- */
  const draw = new IntersectionObserver((seen) => seen.forEach((e) => {
    if (!e.isIntersecting) return;
    draw.unobserve(e.target);
    createPhone($(".phone-host", e.target), { live: false, battery: 76, blocked: ["Instagram", "X"], ...e.target.setup });
  }), { rootMargin: "500px" });
  function tile(host, kind, name, setup) {
    const el = document.createElement("div");
    el.className = `tile ${kind}`;
    el.innerHTML = `<div class="tile-view"><div class="phone-host"></div></div><span class="tile-name">${name}</span>`;
    el.style.setProperty("--glow", glow(setup));
    el.setup = setup;
    host.append(el);
    draw.observe(el);
    return el;
  }
  for (const id of ["dusk", "midnight", "paper", "terminal", "fog", "arcade", "ember", "blank"]) {
    const el = tile($(".moods"), "mood", MOODS[id].name, look(id));
    const hit = document.createElement("button");
    hit.type = "button"; hit.className = "mood-hit"; hit.dataset.mood = id; hit.setAttribute("aria-label", `Try ${MOODS[id].name}`);
    hit.addEventListener("click", () => { wear(selected, id); row.scrollIntoView({ block: "center", behavior: still.matches ? "auto" : "smooth" }); });
    el.append(hit);
  }
  const SHOWS = [
    ["Pause first", { ...look("home"), overlay: "gate", gatedApp: "Instagram", gateSeconds: 24 }, "-14%"],
    ["Block it", { ...look("dusk"), overlay: "focus" }],
    ["Quiet lock", { ...look("midnight"), screen: "lock" }],
    ["Tick it off", { ...look("fog"), mainPage: "focus", alignment: "left", showIcons: true, clockStyle: "words" }],
  ];
  SHOWS.forEach(([name, setup, top]) => tile($(".shows"), "show", name, setup).style.setProperty("--top", top ?? "10%"));

  sync();
  show("home", false);
})();
