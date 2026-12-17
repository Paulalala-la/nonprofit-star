# Browser checks for /volunteer.html (the cause-islands map). Needs Python Playwright and the local server:
#   npm run dev        (in another terminal)
#   python3 tests/volunteer-islands.py [output folder for screenshots]
# Prints one line per check and exits 1 if any fails.
import json, sys, os
from playwright.sync_api import sync_playwright

URL = os.environ.get("VI_URL", "http://localhost:8787/volunteer.html")
OUT = sys.argv[1] if len(sys.argv) > 1 else None
GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
results = []
def check(name, ok, note=""):
    results.append(ok); print(("PASS  " if ok else "FAIL  ") + name + (f"  [{note}]" if note else ""))
def shot(pg, name):
    if OUT: pg.screenshot(path=os.path.join(OUT, name))

with sync_playwright() as p:
    # ---- 3D, desktop ----
    b = p.chromium.launch(args=GL)
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, geolocation={"latitude": 33.4484, "longitude": -112.074}, permissions=["geolocation"])
    pg = ctx.new_page()
    errs, reqs, logs = [], [], []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: logs.append(m.text))
    pg.on("request", lambda r: reqs.append(r.url))
    pg.goto(URL, wait_until="networkidle"); pg.wait_for_timeout(2000)
    check("3D map starts, no script errors", pg.evaluate("document.body.classList.contains('vi-3d')") and not errs, "; ".join(errs))
    check("page does not scroll (1440)", pg.evaluate("document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth"))
    check("site header, navigation and footer are present", pg.evaluate("!!document.querySelector('header.site-head nav') && !!document.querySelector('footer.site-foot')") and pg.locator("header.site-head").is_visible())
    labels = pg.evaluate("[...document.querySelectorAll('.vi-lbl')].map(b=>b.textContent)")
    names = [i["name"] for i in json.loads(pg.evaluate("document.getElementById('vi-data').textContent"))["islands"]]
    check("one label per island, cause name only before a location is set", sorted(labels) == sorted(names), str(len(labels)))
    check("labels are buttons at least 44px tall", pg.evaluate("[...document.querySelectorAll('.vi-lbl')].every(b=>b.tagName==='BUTTON'&&b.getBoundingClientRect().height>=44)"))
    off = [u for u in reqs if not u.startswith("http://localhost")]
    check("nothing is requested from another host", not off, ", ".join(off[:3]))
    check("Three.js loads from this site", any("/js/vendor/three-r160/three.module.min.js" in u for u in reqs))
    shot(pg, "new-1440-home.png")
    # select by keyboard: focus goes into the panel, Escape returns it to the island's button
    pg.locator(".vi-lbl", has_text="Food security").focus(); pg.keyboard.press("Enter"); pg.wait_for_timeout(1500)
    check("selecting a cause opens its panel and moves focus to its heading", pg.evaluate("document.activeElement.id==='vi-ph' && document.activeElement.textContent==='Food security'"))
    check("selected cause is in the address", pg.evaluate("location.search") == "?cause=food")
    check("event cards carry the Sample label and no link", pg.evaluate("(()=>{const c=[...document.querySelectorAll('#vi-panel [data-event]')];return c.length>0&&c.every(x=>x.querySelector('.tag-sample')&&!x.querySelector('a'))})()"))
    check("multi-cause event says where else it appears", pg.evaluate("[...document.querySelectorAll('#vi-panel .also')].some(x=>/^Also under /.test(x.textContent))"))
    links = pg.evaluate("[...document.querySelectorAll('#vi-panel a[target=_blank]')].map(a=>[a.textContent,a.rel,a.href])")
    check("nonprofit cards: 'Visit website' opens a new tab with noopener noreferrer", len(links) > 0 and all(l[0].startswith("Visit website") and l[1] == "noopener noreferrer" for l in links), str(len(links)))
    check("Featured is capped at 3 per panel", pg.evaluate("document.querySelectorAll('#vi-panel .badge-sample').length") <= 3)
    shot(pg, "new-1440-selected.png")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(1200)
    check("Escape closes the panel and returns focus to the island button", pg.evaluate("document.getElementById('vi-panel').hidden && document.activeElement.classList.contains('vi-lbl') && document.activeElement.textContent==='Food security'"))
    # back button
    pg.locator(".vi-lbl", has_text="Animals").click(); pg.wait_for_timeout(300)
    pg.go_back(); pg.wait_for_timeout(300)
    check("Back returns to all causes", pg.evaluate("document.getElementById('vi-panel').hidden && location.search===''"))
    pg.go_forward(); pg.wait_for_timeout(300)
    check("Forward reopens the cause", pg.evaluate("location.search==='?cause=animals' && !document.getElementById('vi-panel').hidden"))
    # location
    pg.click("#vi-geo"); pg.wait_for_timeout(800)
    check("after 'Use my location', cards show miles, nearest first", pg.evaluate("(()=>{const d=[...document.querySelectorAll('#vi-panel .vi-cards:first-of-type .d')].map(x=>+x.textContent.match(/\\d+/)[0]);return d.length>0&&d.every((v,i)=>!i||v>=d[i-1])})()"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(1200)
    lab = pg.evaluate("[...document.querySelectorAll('.vi-lbl')].map(b=>b.textContent)")
    check("after a location, labels read 'N near you' and never 'N in Arizona'", all("near you" in t for t in lab) and not any("Arizona" in t for t in lab), lab[0])
    flags = pg.evaluate("document.getElementById('vi-status').textContent")
    pg.fill("#vi-near", "Tucson"); pg.keyboard.press("Enter"); pg.wait_for_timeout(400)
    pg.locator(".vi-lbl", has_text="Food security").click(); pg.wait_for_timeout(400)
    check("typed city works, with a 'Farther away' group beyond the radius", pg.evaluate("[...document.querySelectorAll('#vi-panel h3')].some(h=>h.textContent==='Farther away')"))
    pg.fill("#vi-near", "85001x"); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
    check("unknown place gives a plain message", "We don't have" in pg.evaluate("document.getElementById('vi-status').textContent"))
    stored = pg.evaluate("JSON.stringify([Object.keys(localStorage),Object.keys(sessionStorage),document.cookie,location.href])")
    check("no coordinates in storage, cookies, the address or the console", "33.4" not in stored and "112.0" not in stored and stored.startswith('[[],[],""') and not any("33.4" in l for l in logs), stored)
    posts = [u for u in reqs if "33.4" in u or "112.0" in u]
    check("no request carries the location", not posts)
    # past events drop out at view time (clock moved forward 3 days, then 20 days)
    def counts(days):
        c = b.new_context(viewport={"width": 1440, "height": 900}); q = c.new_page()
        q.add_init_script("const __n=Date.now;Date.now=()=>__n()+%d*864e5;" % days)
        q.goto(URL + "?cause=food", wait_until="networkidle"); q.wait_for_timeout(600)
        r = q.evaluate("[document.querySelectorAll('#vi-panel [data-event]').length, document.querySelector('#vi-panel .vi-empty')?.textContent||'', document.querySelectorAll('#vi-panel [data-org]').length]")
        c.close(); return r
    now, later, gone = counts(0), counts(3), counts(20)
    check("events that have ended are hidden at view time", later[0] < now[0] and gone[0] == 0, f"{now[0]} now, {later[0]} in 3 days, {gone[0]} in 20 days")
    check("empty cause says so and still lists its nonprofits", gone[1].startswith("No upcoming events here right now") and gone[2] > 0)
    ctx.close()

    # ---- 3D, phone ----
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); pg.goto(URL, wait_until="networkidle"); pg.wait_for_timeout(2000)
    check("page does not scroll (390)", pg.evaluate("document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth"))
    check("pixel ratio is capped at 2", pg.evaluate("document.getElementById('vi-canvas').width") <= 390 * 2)
    shot(pg, "new-390-home.png")
    pg.locator(".vi-lbl", has_text="Animals").tap(); pg.wait_for_timeout(1500)
    box = pg.evaluate("(()=>{const r=document.getElementById('vi-panel').getBoundingClientRect();return [r.left,r.bottom,innerHeight,r.width,innerWidth]})()")
    check("on a phone the panel is a bottom sheet", box[0] == 0 and abs(box[1] - box[2]) < 2 and box[3] == box[4])
    shot(pg, "new-390-selected.png")
    ctx.close()

    # ---- reduced motion ----
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    pg = ctx.new_page(); pg.goto(URL, wait_until="networkidle"); pg.wait_for_timeout(1500)
    a1 = pg.evaluate("document.querySelector('.vi-lbl').style.transform"); pg.wait_for_timeout(700)
    check("reduced motion: nothing moves on its own", a1 == pg.evaluate("document.querySelector('.vi-lbl').style.transform"))
    ctx.close(); b.close()

    # ---- no WebGL ----
    b = p.chromium.launch(args=["--disable-gpu", "--disable-webgl", "--disable-webgl2", "--disable-3d-apis"])
    for w, h in ((1440, 900), (390, 844)):
        pg = b.new_page(viewport={"width": w, "height": h}); reqs = []
        pg.on("request", lambda r: reqs.append(r.url))
        pg.goto(URL, wait_until="networkidle"); pg.wait_for_timeout(800)
        if w == 1440:
            check("no WebGL: plain page with a button per cause, Three.js not downloaded", not pg.evaluate("document.body.classList.contains('vi-3d')") and pg.locator(".vi-chip").count() == len(names) and not any("three" in u for u in reqs))
            pg.locator(".vi-chip", has_text="Food security").click(); pg.wait_for_timeout(300)
            check("no WebGL: a cause button opens the same panel", pg.evaluate("document.querySelector('#vi-ph')?.textContent") == "Food security" and pg.locator("#vi-panel [data-event]").count() > 0)
            check("no WebGL: footer is at the bottom of the page", pg.locator("footer.site-foot").is_visible())
        shot(pg, f"new-{w}-no-webgl.png")
        pg.close()
    b.close()

print(f"{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
