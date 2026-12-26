// Opens the site in Safari's own engine (the WebKit inside this Mac), out of sight and with nothing to install.
//   swiftc tools/safari.swift -o /tmp/sf-safari && /tmp/sf-safari .
import Cocoa
import WebKit

let site = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "."), pictures = NSTemporaryDirectory() + "sf-shots/"
let sizes: [(String, CGFloat, CGFloat)] = [("iphone-320", 320, 568), ("iphone-390", 390, 844), ("fold-700", 700, 900), ("ipad-820", 820, 1180), ("mac-1440", 1440, 900)]
let watch = "window.__errors = []; addEventListener('error', (e) => __errors.push(e.message || 'could not load ' + (e.target.src || e.target.href)), true); addEventListener('unhandledrejection', (e) => __errors.push(String(e.reason)));"
let checks = #"""
const out = [], check = (what, ok, more = "") => out.push(`${ok ? "PASS" : "FAIL"}  ${what}${ok ? "" : `: ${more}`}`), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (s, root = document) => root.querySelector(s), all = (s, root = document) => [...root.querySelectorAll(s)], small = innerWidth < 760, row = $("#phones");
const offCentre = () => { const u = $(".unit.selected").getBoundingClientRect(); return small ? Math.round(u.left + u.width / 2 - innerWidth / 2) : 0; };
const words = (id) => getComputedStyle(phones[id].el).getPropertyValue("--p-words");
const spills = () => all("#phones .phone-screen").flatMap((s) => { const b = s.getBoundingClientRect(); return all(".p-clock, .p-note, .p-app-row, .p-dock, .p-navbar, .p-card", s).filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(); return t.width && (t.right > b.right + 1 || t.left < b.left - 1 || t.bottom > b.bottom + 1); }).map((e) => e.className); });
check("opens on the Home phone, in the middle", $(".unit.selected").dataset.phone === "home" && Math.abs(offCentre()) < 4, `${offCentre()}px off`);
check("page fits the window", document.documentElement.scrollWidth <= innerWidth, `${document.documentElement.scrollWidth}px wide`);
check("three phones in shape", all("#phones .phone-chassis").length === 3 && all("#phones .phone-chassis").every((c) => Math.abs(c.offsetHeight / c.offsetWidth - 660 / 322) < 0.02));
const first = words("focus"); phones.focus.set({}); check("the clock in words has its real font from the start", first === words("focus"), `${first}, should be ${words("focus")}`);
for (const typo of ["clean", "readable", "retro", "bold"]) for (const clockStyle of ["editorial", "split", "words"]) {
  for (const p of Object.values(phones)) p.set({ typo, clockStyle, fixedNow: new Date(2026, 0, 5, 12, 27).getTime() }, { home: true });
  await wait(120); if (spills().length) check(`${typo} text with the ${clockStyle} clock`, false, spills().join(", "));
}
check("every text and clock style tried at 12:27", true);
$('#phone-tabs [data-phone="minimal"]').click(); await wait(1000); check("a tab brings its phone to the middle", $(".unit.selected").dataset.phone === "minimal" && Math.abs(offCentre()) < 4, `${offCentre()}px off`);
$('#phone-tabs [data-phone="home"]').click(); await wait(900); $('#phone-tabs [data-phone="home"]').focus({ preventScroll: true }); all(".p-navbar button", phones.focus.el).pop().focus(); await wait(900);
check("the controls follow the keyboard into another phone", $(".unit.selected").dataset.phone === "focus" && Math.abs(offCentre()) < 4, `controls on ${$(".unit.selected").dataset.phone}, ${offCentre()}px off`);
$('#phone-tabs [data-phone="minimal"]').click(); await wait(900);
$("#shuffle").click(); await wait(900); check("the mood button dresses all three", ["ps2", "ps1", "matte"].every((t) => Object.values(phones).some((p) => p.state.theme === t)));
phones.minimal.open("settings"); await wait(500); check("settings open inside the phone", !!$('[data-phone="minimal"] .p-sheet-root.open')); phones.minimal.go("home");
{
  phones.minimal.open("recents"); await wait(600);
  const phone = phones.minimal.el, strip = $(".p-cards", phone), cards = all(".p-recent", strip), off = (c) => { const s = phone.getBoundingClientRect(), r = c.getBoundingClientRect(); return Math.round(r.left + r.width / 2 - s.left - s.width / 2); };
  check("recent apps opens on the newest card", Math.abs(off(cards[0])) < 4, `${off(cards[0])}px off the middle`);
  strip.scrollBy({ left: -cards[0].offsetWidth, behavior: "instant" }); await wait(500); check("an older card slides into the middle", Math.abs(off(cards[1])) < 4, `${off(cards[1])}px off`);
  strip.scrollBy({ left: -9999, behavior: "instant" }); await wait(500); check("so does the oldest", Math.abs(off(cards.at(-1))) < 4, `${off(cards.at(-1))}px off`);
  phones.minimal.go("home");
}
$("#does").scrollIntoView({ behavior: "instant" }); await wait(700); check("every tile is drawn", all(".tile").length > 0 && all(".tile").every((t) => $(".phone-screen", t)));
$('[data-mood="terminal"]').click(); await wait(1300); check("a mood card goes on the chosen phone", phones.minimal.state.accent === "sage" && row.getBoundingClientRect().bottom > 0);
check("no script errors", !__errors.length, __errors.join(" | "));
return out.join("\n");
"""#

var failed = false, left = sizes.count
final class Window: NSObject, WKNavigationDelegate {
  let name: String, page: WKWebView, window: NSWindow
  init(_ name: String, _ w: CGFloat, _ h: CGFloat) {
    let setup = WKWebViewConfiguration(); setup.websiteDataStore = .nonPersistent()
    setup.userContentController.addUserScript(WKUserScript(source: watch, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    self.name = name; page = WKWebView(frame: NSRect(x: 0, y: 0, width: w, height: h), configuration: setup)
    page.setValue(false, forKey: "windowOcclusionDetectionEnabled")  // or it sleeps, being out of sight
    window = NSWindow(contentRect: NSRect(x: -9000, y: -9000, width: w, height: h), styleMask: [.borderless], backing: .buffered, defer: false)
    super.init()
    window.contentView = page; window.orderBack(nil); page.navigationDelegate = self
    page.loadFileURL(site.appendingPathComponent("index.html"), allowingReadAccessTo: site)
  }
  func webView(_ view: WKWebView, didFinish _: WKNavigation!) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { view.takeSnapshot(with: nil) { image, _ in
      if let data = image?.tiffRepresentation, let png = NSBitmapImageRep(data: data)?.representation(using: .png, properties: [:]) { try? png.write(to: URL(fileURLWithPath: "\(pictures)safari-\(self.name).png")) }
      view.callAsyncJavaScript(checks, arguments: [:], in: nil, in: .page) { result in
        var text = ""
        switch result { case .success(let value): text = value as? String ?? "FAIL  no answer"; case .failure(let error): text = "FAIL  stopped: \((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error)" }
        for line in text.split(separator: "\n") { print("\(self.name)  \(line)"); if line.hasPrefix("FAIL") { failed = true } }
        left -= 1; if left == 0 { print(failed ? "\nSafari checks FAILED." : "\nAll Safari checks passed. Pictures: \(pictures)"); exit(failed ? 1 : 0) }
      } } }
  }
}
try? FileManager.default.createDirectory(atPath: pictures, withIntermediateDirectories: true)
NSApplication.shared.setActivationPolicy(.prohibited)
let windows = sizes.map { Window($0.0, $0.1, $0.2) }
DispatchQueue.main.asyncAfter(deadline: .now() + 60) { print("FAIL  timed out"); exit(1) }
NSApplication.shared.run()
