// Opens the site at every common screen size and tries everything a visitor can do. See tools/README.md.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_DIR || "playwright");
const ROOT = process.argv[2] || fileURLToPath(new URL("..", import.meta.url));
const SHOTS = process.env.SHOTS_DIR || join(tmpdir(), "sf-shots");
await mkdir(SHOTS, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^\/+/, "") || "index.html";
  if (path === "favicon.ico") return res.writeHead(204).end();
  try {
    const type = TYPES[extname(path)] || "application/octet-stream", body = await readFile(join(ROOT, path));
    const zip = type.startsWith("text/");
    res.writeHead(200, { "content-type": type, ...(zip && { "content-encoding": "gzip" }) }).end(zip ? gzipSync(body) : body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const URL_ = `http://127.0.0.1:${server.address().port}/`;

const SIZES = [
  ["phone-320", 320, 568, 1], ["phone-360", 360, 740, 1], ["phone-390", 390, 844, 1], ["phone-412", 412, 915, 1], ["phone-430", 430, 932, 1],
  ["foldable-600", 600, 960, 1], ["tablet-768", 768, 1024, 1], ["tablet-820", 820, 1180, 1], ["tablet-1024", 1024, 768, 1],
  ["laptop-1280", 1280, 720, 0], ["laptop-1440", 1440, 900, 0], ["desktop-1920", 1920, 1080, 0], ["landscape-844", 844, 390, 1],
];
const NAMES = ["home", "focus", "minimal"];
let failed = 0;
// Jobs run side by side; each one's lines are kept together and printed when it is done.
const lines = {};
const say = (where, text) => (lines[where] ||= []).push(text);
const flush = (where) => { console.log((lines[where] || []).join("\n")); delete lines[where]; };
async function together(jobs, atOnce = 4) { const queue = [...jobs]; await Promise.all(Array.from({ length: atOnce }, async () => { while (queue.length) { const [where, run] = queue.shift(); const began = Date.now(); try { await run(); } catch (e) { report(where, "ran to the end", String(e.message).split("\n")[0].slice(0, 160)); } say(where, `      ${where.padEnd(14)} took ${((Date.now() - began) / 1000).toFixed(0)} s`); flush(where); } })); }
const report = (where, what, problems, note = "") => {
  const list = [].concat(problems || []).filter(Boolean);
  if (list.length) failed++;
  say(where, `${list.length ? "FAIL" : "PASS"}  ${where.padEnd(14)} ${what}${note ? ` (${note})` : ""}${list.length ? `: ${list.slice(0, 6).join(" | ")}${list.length > 6 ? ` | +${list.length - 6} more` : ""}` : ""}`);
};
// A check that crashes is a failed check, not a skipped one.
const check = async (where, what, run) => {
  try { const out = await run(); Array.isArray(out) || typeof out === "string" || !out ? report(where, what, out) : report(where, what, out.problems, out.note); }
  catch (e) { report(where, what, `check stopped: ${String(e.message).split("\n")[0].slice(0, 160)}`); }
};

const part = process.env.PART, runs = (name) => !part || part === name;
const browser = await chromium.launch();
async function open(w, h, touch, extra = {}) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: 2, ...extra });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.problems = [];
  page.on("console", (m) => m.type() === "error" && page.problems.push(`console: ${m.text().slice(0, 120)}`));
  page.on("pageerror", (e) => page.problems.push(`script: ${e.message.slice(0, 120)}`));
  page.on("requestfailed", (r) => page.problems.push(`failed: ${r.url().slice(0, 90)}`));
  page.on("response", (r) => r.status() >= 400 && page.problems.push(`${r.status()}: ${r.url().slice(0, 90)}`));
  await page.goto(URL_, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  return page;
}
const states = (page) => page.evaluate((names) => Object.fromEntries(names.map((n) => [n, JSON.parse(JSON.stringify(window.phones[n].state))])), NAMES);
const host = (page, name) => page.locator(`#phones .unit[data-phone="${name}"] .phone-host`);
const tab = (page, name) => page.locator(`#phone-tabs button[data-phone="${name}"]`);
const activeTab = (page) => page.evaluate(() => [...document.querySelectorAll("#phone-tabs button")].filter((b) => b.classList.contains("active") || b.getAttribute("aria-pressed") === "true" || b.getAttribute("aria-selected") === "true").map((b) => b.dataset.phone).join("+"));
const pick = async (page, name) => { await tab(page, name).click(); await page.waitForTimeout(650); };

/* ---------- every size ---------- */
const sizeJob = async ([name, w, h, touch]) => {
  const page = await open(w, h, touch);
  await check(name, "no sideways overflow", () => page.evaluate(() => {
    const wide = document.documentElement.scrollWidth, out = [];
    if (wide > innerWidth) out.push(`page is ${wide}px wide in a ${innerWidth}px window`);
    // Things cut off by the window edge, unless they sit in a row that is meant to scroll sideways.
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(".phone-host, .phone-screen, .phone-chassis, svg, [aria-hidden=true]")) continue;
      let p = el, scrolls = false; while ((p = p.parentElement)) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) { scrolls = true; break; }
      const r = el.getBoundingClientRect();
      if (!scrolls && r.width && r.height && (r.right > innerWidth + 1 || r.left < -1)) out.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${String(el.className).split(" ")[0]} ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    return out;
  }));
  await check(name, "three phones with a clock", () => page.evaluate((names) => names.map((n) => {
    const el = document.querySelector(`#phones .unit[data-phone="${n}"] .phone-host`);
    if (!el) return `${n}: missing`;
    const c = el.querySelector(".p-clock"), r = el.getBoundingClientRect(), s = getComputedStyle(el.closest(".unit"));
    if (!c || !c.textContent.trim()) return `${n}: no clock`;
    if (r.width < 150 || Math.abs(r.height / r.width - 660 / 322) > 0.06) return `${n}: odd size ${Math.round(r.width)}x${Math.round(r.height)}`;
    return s.visibility !== "visible" || +s.opacity < 0.5 ? `${n}: hidden or faded (opacity ${s.opacity})` : "";
  }), NAMES));
  await check(name, "phone text fits", () => page.evaluate((names) => names.flatMap((n) => {
    const out = [], screen = document.querySelector(`#phones .unit[data-phone="${n}"] .phone-screen`), box = screen.getBoundingClientRect();
    const walk = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const text = walk.currentNode.textContent.trim(), el = walk.currentNode.parentElement;
      if (!text || el.closest(".sr, .p-toast, [hidden], textarea") || !el.getClientRects().length) continue;
      const range = document.createRange(); range.selectNodeContents(walk.currentNode); const r = range.getBoundingClientRect();
      if (r.right > box.right - 4 || r.left < box.left + 4) out.push(`${n}: "${text.slice(0, 28)}" runs off the side`);
      let p = el; while (p && p !== screen) { const s = getComputedStyle(p), b = p.getBoundingClientRect(); if (s.overflowX === "hidden" && (r.right > b.right + 1.5 || r.left < b.left - 1.5)) { out.push(`${n}: "${text.slice(0, 28)}" cut by .${String(p.className).split(" ")[0]}`); break; } p = p.parentElement; }
    }
    // A text field's words have no box of their own, so ask the field whether they fit.
    screen.querySelectorAll("textarea").forEach((t) => { if (t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1) out.push(`${n}: text field cuts "${t.value.slice(0, 28)}"`); });
    const view = screen.querySelector(".p-viewport"); if (view && view.scrollHeight > view.clientHeight + 2) out.push(`${n}: page is ${Math.round((view.scrollHeight / view.clientHeight - 1) * 100)}% taller than its screen`);
    return out;
  }), NAMES));
  const smallest = await page.evaluate(() => { const px = {}; document.querySelectorAll("#phones .phone-screen *").forEach((el) => { if ([...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && el.getClientRects().length) px[parseFloat(getComputedStyle(el).fontSize).toFixed(1)] = 1; }); return Math.min(...Object.keys(px)); });
  if (touch) await check(name, "page buttons are 44px", async () => ({ note: `smallest phone text ${smallest}px`, problems: await page.evaluate(() => {
    const out = {}, seen = new Set(), picks = [...document.querySelectorAll(".control-picks button")].filter((b) => b.getClientRects().length);
    // On phones the settings show one row at a time: open each in turn, so every button is measured.
    for (const pick of picks.length ? picks : [null]) { pick?.click(); for (const el of document.querySelectorAll("a[href], button, input, select, summary, [role=switch], [role=tab]")) {
      if (seen.has(el) || el.closest(".phone-host, .phone-screen, .phone-chassis") || !el.getClientRects().length) continue;
      seen.add(el); el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // A button may look smaller than its touch area, so ask what a finger would really hit.
      const hits = (x, y) => { const t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t)); };
      const tall = r.height >= 43.5 || (hits(cx, cy - 21) && hits(cx, cy + 21)), wide = r.width >= 43.5 || (hits(cx - 21, cy) && hits(cx + 21, cy));
      if (!tall || !wide) { const k = `${el.id ? "#" + el.id : (el.parentElement.id ? "#" + el.parentElement.id + " " : "") + el.tagName.toLowerCase() + "." + (String(el.className).split(" ")[0] || "-")} ${Math.round(r.width)}x${Math.round(r.height)}`; out[k] = 1; }
    } }
    picks[0]?.click();
    document.querySelectorAll("[data-control] button, [data-toggle]").forEach((b) => { if (!seen.has(b)) out[`never shown: ${b.dataset.toggle || b.parentElement.dataset.control + "=" + b.dataset.value}`] = 1; });
    scrollTo({ top: 0, behavior: "instant" });
    return Object.keys(out);
  }) }));
  if (w < 760) await check(name, "tabs and swiping agree", async () => {
    const out = [], centred = () => page.evaluate(() => { const row = document.querySelector("#phones").getBoundingClientRect(), mid = row.left + row.width / 2; return [...document.querySelectorAll("#phones .unit")].map((u) => { const r = u.getBoundingClientRect(); return [u.dataset.phone, Math.abs(r.left + r.width / 2 - mid)]; }).sort((a, b) => a[1] - b[1])[0]; });
    for (const n of ["minimal", "focus", "home"]) { await pick(page, n); const [at, off] = await centred(); if (at !== n || off > 12) out.push(`tab ${n} shows ${at}, ${Math.round(off)}px off centre`); const on = await activeTab(page); if (on !== n) out.push(`tab ${n} pressed, "${on}" marked`); }
    for (const n of ["focus", "minimal"]) {
      await page.evaluate((x) => { const row = document.querySelector("#phones"), u = row.querySelector(`[data-phone="${x}"]`); row.scrollTo({ left: u.offsetLeft - row.offsetLeft - (row.clientWidth - u.offsetWidth) / 2, behavior: "smooth" }); }, n);
      await page.waitForTimeout(900); const on = await activeTab(page), [at] = await centred(); if (on !== at || at !== n) out.push(`swiped to ${n}: shows ${at}, "${on}" marked`);
    }
    // A finger that takes over while a tab press is still sliding the row.
    await page.evaluate(() => { const row = document.querySelector("#phones"); document.querySelector('#phone-tabs [data-phone="home"]').click(); row.dispatchEvent(new Event("touchstart")); row.scrollTo({ left: 0, behavior: "instant" }); row.dispatchEvent(new Event("touchend")); });
    await page.waitForTimeout(900); const on = await activeTab(page), [at] = await centred(); if (on !== at) out.push(`tab, then a swipe at once: shows ${at}, "${on}" marked`);
    return out;
  });
  if (w < 760) await check(name, "tapping a phone at the edge brings it to the middle", async () => {
    await pick(page, "home");
    const at = await page.evaluate(() => { const r = document.querySelector('#phones [data-phone="focus"] .phone-host').getBoundingClientRect(); return { x: Math.max(2, r.right - 20), y: Math.max(70, r.top + r.width * 0.1) }; });
    await page.touchscreen.tap(at.x, at.y); await page.waitForTimeout(900);
    const [on, sheet] = await page.evaluate(() => [document.querySelector("#phones .selected").dataset.phone, window.phones.focus.state.overlay]);
    return [on !== "focus" && `still on ${on}`, sheet && `it pressed something inside it (${sheet})`];
  });
  if (w < 760) await check(name, "a finger swipe on a phone does one thing", async () => {
    await pick(page, "home");
    const before = await page.evaluate(() => [document.querySelector("#phones").scrollLeft, window.phones.home.state.screen]);
    await host(page, "home").scrollIntoViewIfNeeded();
    const b = await host(page, "home").boundingBox(), cdp = await page.context().newCDPSession(page);
    const y = Math.min(h - 60, Math.max(60, b.y + b.height * 0.42)), x = b.x + b.width * 0.8, touchAt = (type, px) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: px, y }] });
    let jump = 0; // the address bar sliding away in the middle of a swipe must not move the row
    await touchAt("touchStart", x); for (let i = 1; i <= 12; i++) { await touchAt("touchMove", x - (i / 12) * Math.max(200, w * 0.5)); if (i === 8) jump = await page.evaluate(() => { const row = document.querySelector("#phones"), was = row.scrollLeft; dispatchEvent(new Event("resize")); return Math.round(Math.abs(row.scrollLeft - was)); }); await page.waitForTimeout(16); } await touchAt("touchEnd", x);
    await page.waitForTimeout(1000);
    const after = await page.evaluate(() => [document.querySelector("#phones").scrollLeft, window.phones.home.state.screen]);
    const row = Math.abs(after[0] - before[0]) > 40, turned = after[1] !== before[1];
    return { note: row && !turned ? "moves to the next phone" : turned && !row ? "turns the page inside the phone" : "", problems: [jump > 2 && `the row jumps ${jump}px under the finger when the window resizes`, row === turned && (row ? "it turns the page AND moves to the next phone" : "nothing happens")] };
  });
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => setTimeout(r, 60)); } scrollTo({ top: 0, behavior: "instant" }); });
  if (w < 760) await pick(page, "home").catch(() => {});
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SHOTS, `${name}-top.png`) });
  await page.screenshot({ path: join(SHOTS, `${name}-full.png`), fullPage: true });
  if (w < 760) await check(name, "the chosen phone is still in the middle after a resize", async () => { await page.waitForTimeout(200); const off = await page.evaluate(() => { const u = document.querySelector("#phones .selected"), r = u.getBoundingClientRect(); return [u.dataset.phone, Math.round(r.left + r.width / 2 - innerWidth / 2)]; }); return off[0] === "home" && Math.abs(off[1]) < 4 ? [] : [off.join(" ") + "px off"]; });
  await check(name, "no errors or failed requests", () => page.problems);
  const [long, screens] = await page.evaluate(() => [document.documentElement.scrollHeight, (document.documentElement.scrollHeight / innerHeight).toFixed(1)]);
  say(name, `      ${name.padEnd(14)} page length ${long}px, ${screens} screens`);
  await page.context().close();
};

/* ---------- everything you can press, on a phone and on a laptop ---------- */
// On phones a setting's row has to be opened first, the way a visitor would.
const reveal = (page, selector) => page.evaluate((sel) => {
  const row = document.querySelector(sel).closest(".control-row"); if (row.getClientRects().length) return;
  const rows = [...document.querySelectorAll(".control-picks ~ .control-row")]; document.querySelectorAll(".control-picks button")[rows.indexOf(row)].click();
}, selector);
const pressJob = async ([name, w, h, touch]) => {
  const page = await open(w, h, touch), at = name;
  await check(at, "controls change only the chosen phone", async () => {
    const out = [];
    for (const phone of NAMES) {
      await pick(page, phone);
      const controls = await page.evaluate(() => [...document.querySelectorAll("[data-control]")].flatMap((g) => [...g.querySelectorAll("button[data-value]")].map((b) => [g.dataset.control, b.dataset.value])));
      const switches = await page.evaluate(() => [...document.querySelectorAll("[data-toggle]")].map((b) => b.dataset.toggle));
      if (!controls.length) out.push("no control buttons found");
      const act = async (label, key, selector, want) => {
        await reveal(page, selector); const before = await states(page); await page.locator(selector).first().click(); await page.waitForTimeout(90); const after = await states(page);
        const goal = want ?? !before[phone][key];
        if (after[phone][key] !== goal) out.push(`${phone}: ${label} gave ${after[phone][key]}`);
        for (const other of NAMES) if (other !== phone && after[other][key] !== before[other][key]) out.push(`${label} on ${phone} also changed ${other}`);
      };
      for (const [key, value] of controls) await act(`${key}=${value}`, key, `[data-control="${key}"] button[data-value="${value}"]`, value);
      for (const key of switches) { await act(key, key, `[data-toggle="${key}"]`); await act(key, key, `[data-toggle="${key}"]`); }
    }
    return out;
  });
  const look = (s) => JSON.stringify(NAMES.map((n) => ["theme", "accent", "typo", "clockStyle", "grayscale", "showIcons", "showLabels", "batteryDisplay", "mode", "alignment", "mainPage", "use24Hour"].map((k) => s[n][k])));
  await check(at, "mood button", async () => {
    const out = [], seen = new Set([look(await states(page))]);
    for (let i = 0; i < 4; i++) { const before = look(await states(page)); await page.locator("#shuffle").click(); await page.waitForTimeout(900); const after = look(await states(page)); if (after === before) out.push(`press ${i + 1} changed nothing`); seen.add(after); }
    const kept = await page.evaluate(async () => { document.querySelector("#shuffle").click(); document.querySelector('[data-control="theme"] [data-value="matte"]').click(); await new Promise((ok) => setTimeout(ok, 500)); return window.phones[document.querySelector("#phones .selected").dataset.phone].state.theme; });
    if (kept !== "matte") out.push(`a theme pressed right after it is overwritten by ${kept}`);
    return { note: `${seen.size - 1} different looks in 4 presses`, problems: out };
  });
  await check(at, "mood cards", async () => {
    const out = [], moods = await page.evaluate(() => [...document.querySelectorAll("#moods button[data-mood]")].map((b) => b.dataset.mood)), looks = new Set();
    if (!moods.length) out.push("no mood cards");
    for (const m of moods) { const b = page.locator(`#moods button[data-mood="${m}"]`); await b.scrollIntoViewIfNeeded(); const before = look(await states(page)); await b.click(); await page.waitForTimeout(1100); const after = look(await states(page)); looks.add(after); if (after === before) out.push(`${m}: nothing changed`); const [name, read] = await page.evaluate(() => { const u = document.querySelector("#phones .selected"); return [u.querySelector(".unit-name").textContent, u.querySelector(".phone-chassis").getAttribute("aria-label")]; }); if (!read.startsWith(name)) out.push(`${name} is still read out as "${read}"`); }
    return { note: `${moods.length} moods, ${looks.size} looks`, problems: out };
  });
  await check(at, "pictures can't be tabbed into", () => page.evaluate(() => [...document.querySelectorAll("#moods .phone-screen, #does .phone-screen")].filter((s) => !s.closest("[inert]") && s.querySelector("button, input, textarea, a[href]")).map((s) => `${s.closest("[data-mood]")?.dataset.mood || ".show"} has live buttons inside`)));
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500);
  for (const phone of NAMES) {
    const root = host(page, phone);
    if (w < 760) await pick(page, phone);
    await check(at, `${phone}: sheets, app menu`, async () => {
      const out = [], sheet = root.locator(".p-sheet-root.open"), gone = async (what) => { await page.waitForTimeout(450); if (await root.locator(".p-sheet-root").count()) out.push(`${what} did not close`); };
      await page.evaluate((n) => window.phones[n].el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" }), phone);
      for (const label of ["Settings", "Focus Timer"]) {
        await root.locator(`.p-top-actions button[aria-label*="${label}"]`).click(); await page.waitForTimeout(400);
        if (!(await sheet.count())) { out.push(`${label} did not open`); continue; }
        if (label === "Settings") for (const t of await root.locator(".p-sheet-tab").all()) await t.click();
        const box = await sheet.locator(".p-sheet").boundingBox(), screen = await root.locator(".phone-screen").boundingBox();
        if (box.y < screen.y || box.x < screen.x - 1 || box.y + box.height > screen.y + screen.height + 1) out.push(`${label} sheet leaves the phone`);
        await root.locator(".p-sheet-handle").click(); await gone(label);
      }
      const app = await root.locator(".p-viewport [data-app]").first().boundingBox();
      if (!app) return [...out, "no app to hold"];
      const x = app.x + Math.min(app.width / 2, 60), y = app.y + app.height / 2;
      if (touch) { const cdp = await page.context().newCDPSession(page); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await page.waitForTimeout(700); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); }
      else { await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up(); }
      await page.waitForTimeout(400);
      if (!(await root.locator('.p-sheet-root.open[data-kind="menu"]').count())) out.push("holding an app opened no menu");
      else { await root.locator(".p-nav-btn").last().click(); await gone("app menu"); }
      if (touch) {
        const cdp = await page.context().newCDPSession(page); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await page.waitForTimeout(150);
        await page.evaluate(([a, b]) => document.elementFromPoint(a, b).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), [x, y]); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(400);
        if (!(await root.locator('.p-sheet-root.open[data-kind="menu"]').count())) out.push("letting go after an early long press closed the menu again"); else { await root.locator(".p-nav-btn").last().click(); await gone("app menu"); }
      }
      return out;
    });
  }
  await check(at, "delay counts down before a distracting app", async () => {
    if (w < 760) await pick(page, "home");
    await page.evaluate(() => { window.phones.home.go("drawer"); }); await page.waitForTimeout(400);
    await host(page, "home").locator('.p-viewport [data-app="Instagram"]').click(); await page.waitForTimeout(300);
    const big = host(page, "home").locator(".p-ov-big"), a = await big.textContent(); await page.waitForTimeout(2200); const b = await big.textContent();
    return { note: `${a} to ${b}`, problems: a !== b && parseInt(b) < parseInt(a) ? [] : [`stuck at ${a}`] };
  });
  await check(at, "phones don't disturb each other", async () => { const s = await states(page); return NAMES.filter((n) => n !== "home" && s[n].overlay).map((n) => `${n} opened ${s[n].overlay} too`); });
  await check(at, "no errors after all that", () => page.problems);
  await page.context().close();
};

// On a phone the browser's own bars leave about 660px. Whatever you press, you should see it happen.
const seeJob = async () => {
  const page = await open(390, 664, 1);
  await check("phone-390x664", "the clock is on screen while you press each control", () => page.evaluate(() => {
    const out = [], bar = document.querySelector("header"), top = bar && /sticky|fixed/.test(getComputedStyle(bar).position) ? bar.offsetHeight : 0;
    for (const b of document.querySelectorAll("#shuffle, #phone-tabs button:first-child, [data-control] button:first-child, [data-toggle]")) {
      const rows = [...document.querySelectorAll(".control-picks ~ .control-row")], at = rows.indexOf(b.closest(".control-row")); if (at >= 0) document.querySelectorAll(".control-picks button")[at].click();
      if (!b.getClientRects().length) { out.push(`${b.id || b.dataset.toggle || b.parentElement.dataset.control} can't be shown`); continue; }
      scrollTo({ top: 0, behavior: "instant" }); const low = b.getBoundingClientRect().bottom + 12 - innerHeight; if (low > 0) scrollTo({ top: low, behavior: "instant" });
      const c = document.querySelector("#phones .selected .p-clock").getBoundingClientRect();
      if (c.top < top - 2 || c.bottom > innerHeight) out.push(`${b.id || b.dataset.toggle || b.parentElement.dataset.control || b.parentElement.id} (clock ${Math.round(top - c.top)}px out of view)`);
    }
    return out;
  }));
  await page.context().close();
};

/* ---------- keyboard and reduced motion ---------- */
const keyboardJob = async () => {
  const page = await open(1440, 900, 0);
  await check("keyboard", "every page control reachable and visible", async () => {
    const out = [], reached = new Set(), want = await page.evaluate(() => { const list = [...document.querySelectorAll("#phone-tabs button, #shuffle, [data-control] button, [data-toggle], #moods button[data-mood]")]; list.forEach((b, i) => (b.dataset.k = i)); return list.length; });
    let presses = 0;
    for (; presses < 400; presses++) {
      await page.keyboard.press("Tab");
      const f = await page.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; const s = getComputedStyle(a); return { k: a.dataset.k, ring: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== "none", id: a.id || a.textContent.trim().slice(0, 20) }; });
      if (!f) { if (presses > 5) break; continue; }
      if (f.k !== undefined) { if (!f.ring && !reached.has(f.k)) out.push(`no focus ring on "${f.id}"`); reached.add(f.k); }
    }
    if (reached.size < want) out.push(`${want - reached.size} of ${want} controls can't be reached with Tab`);
    return { note: `${reached.size} controls, ${presses} Tab presses for the whole page`, problems: out };
  });
  await check("keyboard", "Enter and Space work", async () => {
    const out = [], before = await states(page);
    await tab(page, "minimal").focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(500);
    await page.locator('[data-control="theme"] button[data-value="ps1"]').first().focus(); await page.keyboard.press("Space"); await page.waitForTimeout(200);
    const after = await states(page); if (after.minimal.theme !== "ps1") out.push("theme not changed"); if (after.home.theme !== before.home.theme) out.push("wrong phone changed");
    return out;
  });
  await check("keyboard", "the focus never gets lost in a phone", async () => {
    const out = [], root = host(page, "home"), where = () => page.evaluate(() => { const a = document.activeElement; return !a.closest('#phones [data-phone="home"]') ? "outside the phone" : a.getAttribute("aria-label") || a.dataset.app || a.className; });
    const want = async (what, goal) => { await page.waitForTimeout(350); const at = await where(); if (!goal.test(at)) out.push(`${what}: now on "${at}"`); };
    for (const label of ["Settings", "Focus Timer"]) {
      await root.locator(`.p-top-actions [aria-label="${label}"]`).focus(); await page.keyboard.press("Enter"); await want(`${label} opened`, new RegExp(label));
      await root.locator(".p-sheet-root.open .p-chip").first().focus(); await page.keyboard.press("Enter"); await want(`${label}: a choice pressed`, /p-chip/);
      await page.keyboard.press("Escape"); await want(`${label} left with Escape`, new RegExp(label));
    }
    // An option menu takes the focus and gives it back to the button that opened it.
    await root.locator('.p-top-actions [aria-label="Settings"]').focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(350); await root.locator('.p-sheet-tab[data-a="focus"]').focus(); await page.keyboard.press("Enter");
    await root.locator('.p-pick[data-a="slot1"]').focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(200); if (!(await page.evaluate(() => !!document.activeElement.closest(".p-menu")))) out.push("a menu opened without taking the focus");
    await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); await want("an option chosen", /p-pick/);
    await root.locator('.p-sheet-tab[data-a="system"]').focus(); await page.keyboard.press("Enter"); await root.locator(".p-pin-row input").focus(); await page.keyboard.type("1234"); await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); await page.waitForTimeout(200);
    if (!(await page.evaluate(() => document.activeElement.matches(".p-pin-row button")))) out.push("the PIN saved and the focus left the sheet");
    await page.evaluate(() => window.phones.home.go("home")); await root.locator("button.p-note").focus(); await page.evaluate(() => window.phones.home.tick(true)); await want("a minute passed", /p-note/);
    await page.keyboard.press("Enter"); await page.keyboard.type("Write first"); await page.keyboard.press("Enter"); await want("the intention changed", /p-note/);
    if ((await root.locator("button.p-note").textContent()) !== "Write first") out.push("the intention wasn't kept");
    await root.locator('[data-app="WhatsApp"]').focus(); await page.keyboard.press("Enter"); await want("an app opened", /./);
    return out;
  });
  await page.context().close();
  for (const w of [390, 700]) {
    const page = await open(w, 900, 0);
    await check("keyboard", `the controls follow Tab from phone to phone, ${w}px wide`, async () => {
      const out = [];
      for (const [key, at] of [["Tab", ".p-navbar button:last-child"], ["Shift+Tab", ".p-top-actions button"]]) {
        await pick(page, "home"); await host(page, "home").locator(at).first().evaluate((b) => b.focus({ preventScroll: true })); await page.keyboard.press(key); await page.waitForTimeout(800);
        const [on, inside, off] = await page.evaluate(() => { const u = document.activeElement.closest("#phones .unit"), r = u.getBoundingClientRect(); return [document.querySelector("#phones .selected").dataset.phone, u.dataset.phone, Math.round(r.left + r.width / 2 - innerWidth / 2)]; });
        if (inside === "home" || on !== inside || Math.abs(off) > 4) out.push(`${key}: in ${inside}, ${off}px off the middle, controls on ${on}`);
      }
      return out;
    });
    await page.context().close();
  }
};
// Every setting inside the phone has to change something you can look at, or say something, on one home page or the other.
const insideJob = async () => {
  const page = await open(1440, 900, 0);
  await check("phone settings", "every one changes something", () => page.evaluate(() => {
    const box = document.createElement("div"); box.style.width = "322px"; document.body.append(box);
    const bases = [{}, { mainPage: "focus", theme: "matte", accent: "sage", typo: "bold", clockStyle: "split", lockClock: "words", batteryDisplay: "line-below", alignment: "center", recentsBg: "custom", widgets: ["scratchpad", "calendar", "intentions"] }];
    const make = (base) => { box.innerHTML = "<div></div>"; return createPhone(box.firstChild, { fixedNow: new Date(2026, 0, 5, 17, 42).getTime(), ...base }); };
    const press = (p, sel) => { const b = p.el.querySelector(sel), said = p.el.querySelector(".p-toast"); said.textContent = ""; b?.click(); return said.textContent; };
    const settings = (p, tab) => { p.state.settingsTab = tab; p.open("settings"); return [...p.el.querySelectorAll(".p-sheet-scroll [data-do]")]; };
    const tour = (p) => {
      const seen = [], look = () => seen.push([p.el.className, JSON.stringify(p.el.dataset), ...[".p-top-actions", ".p-viewport", ".p-dock"].map((s) => p.el.querySelector(s).outerHTML)].join("").replaceAll(' style=""', ""));
      for (const at of ["home", "left", "drawer", "lock"]) { p.go(at); look(); }
      p.open("recents"); look(); p.go(p.state.mainPage === "focus" ? "home" : "left");
      seen.push(press(p, '[data-do="lineEvent"]'), press(p, '[data-do="ai"]'), press(p, '[data-do="taskMenu"]'), press(p, '[data-do="remind"]')); p.go("home");
      return seen.join("\n");
    };
    const pressed = new Set(), works = new Set();
    for (const base of bases) {
      const p = make(base), before = tour(p); settings(p, "system"); if (tour(p) !== before) return "the check itself isn't steady";
      for (const tab of ["layout", "display", "focus", "system", "lock"]) for (let i = 0, n = settings(make(base), tab).length; i < n; i++) {
        const p = make(base), b = settings(p, tab)[i], { do: act, a = "", b: value = "" } = b.dataset, id = `${tab} ${a} ${value}`.trim(), said = p.el.querySelector(".p-toast");
        if (act === "go" || b.matches(".active")) continue;
        said.textContent = ""; b.click(); [...p.el.querySelectorAll(".p-menu button")].pop()?.click();
        pressed.add(id); if (said.textContent || tour(p) !== before) works.add(id);
      }
    }
    box.remove();
    return { note: `${pressed.size} settings`, problems: [...pressed].filter((id) => !works.has(id)) };
  }));
  await check("phone settings", "one very long word stays inside", () => page.evaluate(() => {
    const word = "W".repeat(80), out = [], fits = (what, el, edge) => { const r = document.createRange(); r.selectNodeContents(el); const by = Math.round(r.getBoundingClientRect().right - edge); if (by > 0) out.push(`${what} runs ${by}px too far`); };
    window.phones.focus.set({ mainPage: "focus", tasks: [{ text: word, done: false }] }, { home: true }); const el = window.phones.focus.el;
    fits("an intention", el.querySelector(".p-task span:last-child"), el.querySelector(".p-task-row .p-more").getBoundingClientRect().left);
    for (const alignment of ["left", "center"]) { window.phones.home.set({ mode: "minimal", alignment, intention: word + word }, { home: true }); fits(`the line under the clock (${alignment})`, window.phones.home.el.querySelector(".p-note"), window.phones.home.el.getBoundingClientRect().right); }
    return out;
  }));
  await page.context().close();
};
// How many dots of two pictures differ clearly. `lab` is an empty page to compare them in.
const differ = (lab, a, b, by = 24) => lab.evaluate(async ([list, by]) => {
  const [x, y] = await Promise.all(list.map(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; }));
  let n = 0; for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > by) n++; return n;
}, [[a, b], by]);
/* ---------- the ||| button: Android's recent apps, with the chosen background behind them ---------- */
const recentsJob = async ([size, w, h, touch]) => {
  const page = await open(w, h, touch), name = `recents ${w}`, lab = await (await browser.newContext()).newPage();
  const press = async (locator, wait = 450) => { await (touch ? locator.tap() : locator.click()); await page.waitForTimeout(wait); };
  const at = (phone) => ({ root: host(page, phone), button: host(page, phone).locator('.p-navbar [data-do="recents"]'), state: () => page.evaluate((n) => { const { screen, overlay, recent, theme } = window.phones[n].state; return { screen, overlay, recent, theme }; }, phone) });
  // Where the card of an app sits, in pixels from the middle of its phone.
  const off = (phone, app) => page.evaluate(([n, a]) => { const s = window.phones[n].el.getBoundingClientRect(), r = window.phones[n].el.querySelector(`.p-recent[data-a="${a}"]`).getBoundingClientRect(); return Math.round(r.left + r.width / 2 - s.left - s.width / 2); }, [phone, app]);
  await check(name, "it is Android's screen, on every phone", async () => {
    const out = [];
    for (const phone of NAMES) {
      const { root, button, state } = at(phone);
      if (w < 760) await pick(page, phone);
      await page.evaluate((n) => window.phones[n].go("drawer"), phone); await press(button);
      const seen = await page.evaluate((n) => {
        const el = window.phones[n].el, box = el.getBoundingClientRect(), view = el.querySelector(".p-viewport"), hidden = (s) => { const e = el.querySelector(s), c = getComputedStyle(e); return c.display === "none" || c.visibility === "hidden"; };
        const wide = [...el.querySelectorAll(".p-recent:first-child b, .p-close-all")].filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(); return !t.width || t.right > box.right - 4 || t.left < box.left + 4 || t.bottom > box.bottom; }).map((e) => e.textContent);
        return { menu: /switch screen/i.test(el.textContent + el.innerHTML), own: [".p-top-actions", ".p-dock"].filter((s) => !hidden(s)), wide, tall: view.scrollHeight > view.clientHeight + 2, cards: el.querySelectorAll(".p-recent").length };
      }, phone);
      const { recent } = await state(), middle = await off(phone, recent[0]);
      if (seen.menu) out.push(`${phone}: the invented menu is back`);
      if (seen.own.length) out.push(`${phone}: StyleFocus's own ${seen.own.join(" and ")} on Android's screen`);
      if (seen.wide.length || seen.tall) out.push(`${phone}: doesn't fit (${seen.wide.join(", ") || "too tall"})`);
      if (seen.cards !== recent.length || Math.abs(middle) > 3) out.push(`${phone}: ${seen.cards} cards, the newest ${middle}px off the middle`);
      await press(button); const back = await state(); if (back.overlay || back.screen !== "drawer") out.push(`${phone}: a second press leaves you on ${back.overlay || back.screen}`);
      await page.evaluate((n) => window.phones[n].go("home"), phone);
    }
    return out;
  });
  const { root, button, state } = at("home");
  if (w < 760) await pick(page, "home");
  await check(name, "each Recents Background is a different picture", async () => {
    const shots = {}, out = [];
    for (const value of ["custom", "black", "default"]) {
      await press(root.locator('[data-do="settings"]')); await press(root.locator(`[data-a="recentsBg"][data-b="${value}"]`), 150);
      if (!(await root.locator(`[data-a="recentsBg"][data-b="${value}"]`).getAttribute("class")).includes("active")) out.push(`${value} can't be chosen`);
      if (value === "custom" && !/you pick a photo.*example/.test(await root.locator(".p-sheet-scroll .p-hint").last().textContent())) out.push("nothing says that Custom is an example here");
      await press(button, 700); shots[value] = (await root.locator(".phone-screen").screenshot()).toString("base64"); await press(root.locator('[data-do="home"].p-nav-btn'));
    }
    const all = await lab.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); return i.width * i.height * 4; }, shots.black), changed = [];
    for (const [a, b] of [["custom", "black"], ["custom", "default"], ["black", "default"]]) { const part = (await differ(lab, shots[a], shots[b])) / all; changed.push(`${Math.round(part * 100)}%`); if (part < 0.12) out.push(`${a} and ${b} look alike`); }
    return { note: `${changed.join(", ")} of the picture changes`, problems: out };
  });
  await check(name, "each example for Custom is its own picture, with readable buttons", async () => {
    const out = [], shots = {}, nets = root.locator(".p-net"); let least = 9;
    await press(root.locator('[data-do="settings"]')); if (await nets.count()) out.push("the examples show without Custom");
    await press(root.locator('[data-a="recentsBg"][data-b="custom"]'), 150); const ids = await nets.evaluateAll((all) => all.map((b) => b.dataset.b)); if (ids.length < 4) out.push(`only ${ids.length} examples`);
    for (const id of ids) { const b = root.locator(`.p-net[data-b="${id}"]`); await press(b, 120); if ((await b.getAttribute("aria-pressed")) !== "true" || (await root.locator('.p-net[aria-pressed="true"]').count()) !== 1) out.push(`${id} can't be chosen`); }
    // On every background, with cards and without: whatever lies on it can be read. Held still, so the picture and the places in it agree.
    await press(button); const still = await page.addStyleTag({ content: ".phone-screen, .phone-screen * { animation: none !important; transition: none !important; }" });
    for (const id of ["default", "black", ...ids]) for (const recent of [["Spotify", "WhatsApp", "Notes"], []]) {
      await page.evaluate((v) => window.phones.home.set(v), { ...(ids.includes(id) ? { recentsBg: "custom", recentsNet: id } : { recentsBg: id }), recent }); await page.waitForTimeout(80);
      const parts = await page.evaluate(() => {
        const el = window.phones.home.el, s = el.getBoundingClientRect();
        return [...el.querySelectorAll(".p-nav-btn svg, .p-close-all, .p-recents p")].map((e) => { const text = document.createRange(), drawn = e.matches("svg"); text.selectNodeContents(e); const r = (drawn ? e : text).getBoundingClientRect(); return { what: drawn ? e.parentElement.getAttribute("aria-label") : e.textContent, need: drawn ? 3 : 4.5, at: [(r.left - s.left) / s.width, (r.top - s.top) / s.height, r.width / s.width, r.height / s.height] }; });
      });
      const shot = (await root.locator(".phone-screen").screenshot()).toString("base64"); if (recent.length && ids.includes(id)) shots[id] = shot;
      const got = await lab.evaluate(async ([d, parts]) => {
        const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0);
        const lum = (px, k) => [0.2126, 0.7152, 0.0722].reduce((t, part, n) => { const v = px[k + n] / 255; return t + part * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
        return parts.map(({ at: [x, y, w, h] }) => { const px = g.getImageData(Math.round(x * i.width), Math.round(y * i.height), Math.round(w * i.width), Math.round(h * i.height)).data, all = []; for (let k = 0; k < px.length; k += 4) all.push(lum(px, k)); return (Math.max(...all) + 0.05) / (Math.min(...all) + 0.05); });
      }, [shot, parts]);
      if (parts.length !== 4) out.push(`${id}: ${parts.length} things to read instead of 4`);
      parts.forEach(({ what, need }, n) => { least = Math.min(least, got[n] / need); if (got[n] < need) out.push(`${id}: "${what}" is too faint (${got[n].toFixed(1)})`); });
    }
    const all = await lab.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); return i.width * i.height * 4; }, shots[ids[0]]); let change = 1;
    for (const [i, a] of ids.entries()) for (const b of ids.slice(i + 1)) { const part = (await differ(lab, shots[a], shots[b], 10)) / all; change = Math.min(change, part); if (part < 0.08) out.push(`${a} and ${b} look alike`); }
    await still.evaluate((e) => e.remove()); await press(button); await page.evaluate(() => window.phones.home.set({ recentsBg: "default", recent: ["Spotify", "WhatsApp", "Calendar", "Notes"] }));
    return { note: `${ids.length} examples, at least ${Math.round(change * 100)}% of the picture changes, the faintest thing has ${least.toFixed(2)}x the contrast it needs`, problems: out };
  });
  await check(name, "cards open apps, slide, and close", async () => {
    const out = [], said = () => root.locator(".p-toast").textContent();
    await press(root.locator('.p-viewport [data-app="Notes"]')); await press(button);
    let s = await state(); if (s.recent[0] !== "Notes" || Math.abs(await off("home", "Notes")) > 3) out.push(`opened Notes, but ${s.recent[0]} comes first`);
    // One slide shows an older card, and never moves the row of phones as well.
    const box = await root.locator(".p-cards").boundingBox(), y = box.y + box.height / 2, from = box.x + box.width * 0.3, to = from + box.width * 0.45, row = () => page.evaluate(() => document.querySelector("#phones").scrollLeft), before = await row();
    if (touch) { const cdp = await page.context().newCDPSession(page), t = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] }); await t("touchStart", from); for (let i = 1; i <= 10; i++) { await t("touchMove", from + ((to - from) * i) / 10); await page.waitForTimeout(16); } await t("touchEnd"); }
    else { await page.mouse.move(from, y); await page.mouse.down(); await page.mouse.move(to, y, { steps: 8 }); await page.mouse.up(); }
    await page.waitForTimeout(900); s = await state();
    const middle = await page.evaluate(() => { const el = window.phones.home.el, s = el.getBoundingClientRect(), from = (e) => { const r = e.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - s.left - s.width / 2); }; return [...el.querySelectorAll(".p-recent")].sort((a, b) => from(a) - from(b)).map((e) => e.dataset.a)[0]; });
    if (s.overlay !== "recents") out.push("sliding the cards opened something"); else if (middle === s.recent[0] || Math.abs(await off("home", middle)) > 3) out.push(`after a slide ${middle} is ${await off("home", middle)}px off the middle`);
    if (await page.locator('[data-control="screen"] [aria-pressed="true"]').count()) out.push("the page says the phone is on one of its own screens");
    if (Math.abs((await row()) - before) > 2) out.push("the phones move along with the cards");
    // Pauses are StyleFocus's own: from here Android opens the app at once.
    // WhatsApp has a pause on the home page.
    if (s.overlay) await press(button); await page.evaluate(() => window.phones.home.set({ recent: ["Notes", "WhatsApp", "Spotify"] })); await press(button);
    await press(root.locator('.p-recent[data-a="WhatsApp"]')); s = await state(); if (s.overlay || s.recent[0] !== "WhatsApp" || (await said()) !== "Opens WhatsApp") out.push(`a tap on WhatsApp: "${await said()}", ${s.overlay} open`);
    // A drag down the screen neither slides the cards nor opens one.
    if (!touch) { await press(button); await page.mouse.move(from, y); await page.mouse.down(); await page.mouse.move(from + box.width * 0.25, y + box.height * 0.4, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(600); if ((await state()).overlay !== "recents") { out.push("a drag down the screen opens the card"); await press(button); } else if (Math.abs(await off("home", "WhatsApp")) > 3) out.push("a drag down the screen slides the cards"); await press(button); }
    await press(button); await press(root.locator(".p-close-all")); s = await state(); if (s.overlay || s.screen !== "home" || s.recent.length) out.push("Close all doesn't close them and go home");
    await press(button); if (!/No recent apps/.test(await root.locator(".p-recents").textContent())) out.push("nothing says there are no recent apps");
    // A new look can't be seen on Android's screen, so the launcher comes back.
    await reveal(page, '[data-control="theme"] [data-value="ps1"]'); await press(page.locator('[data-control="theme"] [data-value="ps1"]')); s = await state(); if (s.overlay || s.theme !== "ps1") out.push("a theme pressed now shows nothing");
    for (const full of ["gate", "locked"]) { await page.evaluate((o) => window.phones.home.open(o, "WhatsApp"), full); if ((await state()).overlay !== full || (await page.locator('[data-control="screen"] [aria-pressed="true"]').count())) out.push(`the page marks a screen during "${full}"`); }
    await page.evaluate(() => window.phones.home.go("home"));
    return out;
  });
  if (!touch) await check(name, "the keyboard opens it and picks a card", async () => {
    const out = []; await page.evaluate(() => window.phones.home.set({ recent: ["Notes", "Gmail", "Spotify", "Calendar"] }, { home: true }));
    await button.focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(400); if ((await state()).overlay !== "recents") out.push("Enter on ||| does nothing");
    await page.keyboard.press("Shift+Tab");
    // From the oldest card to the newest and one back: each comes to the middle.
    for (const [key, app] of [["Shift+Tab", "Calendar"], ["Shift+Tab", "Spotify"], ["Shift+Tab", "Gmail"], ["Shift+Tab", "Notes"], ["Tab", "Gmail"]]) {
      await page.keyboard.press(key); await page.waitForTimeout(700);
      const on = await page.evaluate(() => document.activeElement.dataset.a), by = await off("home", app); if (on !== app || Math.abs(by) > 3) out.push(`${key}: on ${on}, and ${app} is ${by}px off the middle`);
    }
    await page.keyboard.press("Enter"); await page.waitForTimeout(300); const s = await state(); if (s.overlay || s.recent[0] !== "Gmail") out.push("Enter doesn't open the card");
    return out;
  });
  await check(name, "every screen can be reached from the page itself", async () => {
    const out = [];
    for (const phone of NAMES) {
      await pick(page, phone);
      for (const [value, sign] of [["left", phone === "focus" ? ".p-home:not(:has(.p-chrome)) .p-app-list" : ".p-focus-title"], ["drawer", ".p-drawer"], ["lock", ".p-lock"], ["home", ".p-chrome"]]) {
        const pill = page.locator(`[data-control="screen"] [data-value="${value}"]`); await reveal(page, `[data-control="screen"] [data-value="${value}"]`); await press(pill);
        if (!(await host(page, phone).locator(sign).count()) || (await pill.getAttribute("aria-pressed")) !== "true") out.push(`${phone}: ${value}`);
      }
      const label = await page.locator('[data-control="screen"] [data-value="left"]').textContent(); if (label !== (phone === "focus" ? "Style" : "Focus")) out.push(`${phone}: the page beside the main one is called ${label}`);
    }
    await page.evaluate(() => window.phones.minimal.set({ lockOn: false })); if (await page.locator('[data-control="screen"] [data-value="lock"]').isVisible()) out.push("Lock is offered with the lock screen switched off");
    return out;
  });
  await check(name, "no errors after all that", () => page.problems);
  await page.context().close(); await lab.context().close();
};
// Presses every control in every mood and compares pictures of the phone: a button that seems to do nothing is a fault.
const deadJob = async (moods) => {
  const page = await open(1440, 1000, 0, { reducedMotion: "reduce", deviceScaleFactor: 1 }), screen = host(page, "home").locator(".phone-screen"), name = `moods ${moods[0]}`, noon = new Date(2026, 0, 5, 17, 42).getTime();
  await page.addStyleTag({ content: "* { caret-color: transparent !important; }" });
  const lab = await (await browser.newContext()).newPage(), shot = async () => (await screen.screenshot()).toString("base64");
  await check(name, `every button changes the phone (${moods.join(", ")})`, async () => {
    const out = []; let pressed = 0;
    for (const mood of moods) {
      const wear = () => page.evaluate(([m, t]) => { document.querySelector(`[data-mood="${m}"]`).click(); window.phones.home.set({ fixedNow: t }); scrollTo({ top: 0, behavior: "instant" }); }, [mood, noon]);
      await wear(); const base = await shot(); await wear(); const idle = await differ(lab, base, await shot()); if (idle > 25) out.push(`${mood}: the pictures aren't steady (${idle})`);
      const buttons = await page.evaluate(() => [...document.querySelectorAll("[data-control] button, [data-toggle]")].map((b, i) => { b.dataset.nr = i; return [b.dataset.toggle || `${b.parentElement.dataset.control}=${b.dataset.value}`, !!b.dataset.toggle || !b.classList.contains("active")]; }));
      // Graphite and PS1 are nearly the same colour in the app too.
      for (const [i, [label, use]] of buttons.entries()) { if (!use || /graphite|ps1/.test(label)) continue; await wear(); await page.locator(`[data-nr="${i}"]`).click(); pressed++; if ((await differ(lab, base, await shot())) <= 25) out.push(`${mood}: ${label}`); }
    }
    return { note: `${pressed} presses`, problems: out };
  });
  await page.context().close(); await lab.context().close();
};
// People who set bigger text in their browser still get every button, inside its panel.
const bigTextJob = async () => {
  for (const [w, h] of [[320, 568], [390, 844], [820, 1180], [1440, 900]]) for (const size of [125, 150, 200]) {
    const page = await open(w, h, 0);
    await page.addStyleTag({ content: `html { font-size: ${size}% !important; }` }); await page.waitForTimeout(200);
    await check("large text", `${w}px wide at ${size}%`, () => page.evaluate(() => {
      const out = new Set(document.documentElement.scrollWidth > innerWidth ? [`page is ${document.documentElement.scrollWidth}px wide`] : []);
      const picks = [...document.querySelectorAll(".control-picks button")].filter((b) => b.getClientRects().length);
      for (const pick of picks.length ? picks : [null]) { pick?.click(); for (const e of document.querySelectorAll("header a, h1, h2, .eyebrow, .btn, .pill, .swatch, .control-picks button, .tile-name, footer span")) {
        if (!e.getClientRects().length) continue;
        const r = e.getBoundingClientRect(), edge = e.closest(".demo-controls")?.getBoundingClientRect().right ?? innerWidth;
        if (r.right > edge + 1 || r.left < -1 || (e.matches("button, .btn") && e.scrollWidth > e.clientWidth + 1)) out.add(`"${e.textContent.trim().slice(0, 18) || e.title}" doesn't fit`);
      } }
      return [...out];
    }));
    await page.context().close();
  }
};
const calmJob = async () => {
  const calm = await open(390, 844, 1, { reducedMotion: "reduce" });
  await check("reduced motion", "still, visible and working", async () => {
    const out = await calm.evaluate(() => { const o = []; const n = document.getAnimations().filter((a) => a.playState === "running").length; if (n) o.push(`${n} animations running`); document.querySelectorAll("#phones .unit, #moods button, #does .show").forEach((e) => { if (+getComputedStyle(e).opacity < 0.5) o.push(`${e.dataset.phone || e.dataset.mood || e.className} is invisible`); }); return o; });
    const before = await states(calm); await calm.locator("#shuffle").click(); await calm.waitForTimeout(300); if (JSON.stringify(before) === JSON.stringify(await states(calm))) out.push("mood button changed nothing");
    out.push(...await calm.evaluate(async () => { const o = [], phone = window.phones.home; phone.open("recents"); await new Promise((r) => requestAnimationFrame(r)); if (document.getAnimations().some((a) => a.playState === "running")) o.push("recent apps moves in"); const strip = phone.el.querySelector(".p-cards"), was = strip.scrollLeft; strip.scrollBy({ left: -strip.firstElementChild.offsetWidth }); if (Math.abs(strip.scrollLeft - was) < 50) o.push("the cards glide"); return o; }));
    return [...out, ...calm.problems];
  });
  await calm.context().close();
};
const sizes = SIZES.map((size) => [size[0], () => sizeJob(size)]);
const controls = [["phone-390", () => pressJob(SIZES[2])], ["laptop-1440", () => pressJob(SIZES[10])], ["phone-390x664", seeJob], ["keyboard", keyboardJob], ["phone settings", insideJob], ...[SIZES[0], SIZES[2], SIZES[10]].map((size) => [`recents ${size[1]}`, () => recentsJob(size)]), ["reduced motion", calmJob], ["large text", bigTextJob], ...[["dusk", "midnight", "paper", "terminal"], ["fog", "arcade", "ember", "blank"]].map((m) => [`moods ${m[0]}`, () => deadJob(m)])];
await together([...(runs("controls") ? controls : []), ...(runs("sizes") ? sizes : [])]);

/* ---------- speed: one at a time, with nothing else running, or the numbers mean nothing ---------- */
for (const [name, w, h, touch, slow] of runs("speed") ? [["phone-390", 390, 844, 1, 4], ["laptop-1440", 1440, 900, 0, 1]] : []) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: 2 });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable"); await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
  let bytes = 0, own = 0; const from = {};
  cdp.on("Network.responseReceived", (e) => (from[e.requestId] = e.response.url));
  cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; if ((from[e.requestId] || "").startsWith(URL_)) own += e.encodedDataLength; });
  await page.addInitScript(() => {
    window.m = { shift: 0, shifts: [], long: [], lcp: 0, phones: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) { m.shift += e.value; m.shifts.push([Math.round(e.startTime), +e.value.toFixed(4), ...e.sources.slice(0, 2).map((s) => s.node?.id || s.node?.className || s.node?.nodeName)]); } })).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => m.long.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (m.lcp = Math.round(e.startTime)))).observe({ type: "largest-contentful-paint", buffered: true });
    const look = () => { if (document.querySelectorAll("#phones .p-clock").length >= 3) m.phones = Math.round(performance.now()); else requestAnimationFrame(look); }; requestAnimationFrame(look);
  });
  await page.goto(URL_, { waitUntil: "load" }); await page.waitForTimeout(3000);
  const quiet = await page.evaluate(() => ({ ...m, long: [...m.long], fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime || 0) }));
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 200) { scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => setTimeout(r, 80)); } }); await page.waitForTimeout(500);
  const all = await page.evaluate(() => m);
  report(name, "nothing jumps while loading", all.shift > 0.1 ? [`CLS ${all.shift.toFixed(3)} ${JSON.stringify(all.shifts.slice(0, 4))}`] : [], `CLS ${all.shift.toFixed(3)}`);
  say(name, `      ${name.padEnd(14)} CPU ${slow}x slower: first paint ${quiet.fcp} ms, three phones ${quiet.phones} ms, biggest paint ${quiet.lcp} ms; long tasks ${quiet.long.length} (longest ${Math.max(0, ...quiet.long)} ms, total ${quiet.long.reduce((a, b) => a + b, 0)} ms); download ${(bytes / 1024).toFixed(0)} KB, own files ${(own / 1024).toFixed(0)} KB, DOM ${await page.evaluate(() => document.querySelectorAll("*").length)} elements`);
  flush(name);
  await context.close();
}

Object.keys(lines).forEach(flush);
await browser.close(); server.close();
console.log(failed ? `\n${failed} checks FAILED. Pictures: ${SHOTS}` : `\nAll checks passed. Pictures: ${SHOTS}`);
process.exit(failed ? 1 : 0);
