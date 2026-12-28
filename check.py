"""Browser checks, using the installed Edge. Each part is independent, so run them side by side:
uv run --no-project --with playwright python check.py turret   (or table, rail, page, home, case)
"""
import atexit, pathlib, socket, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).parent
SHOTS = ROOT / "shots"; SHOTS.mkdir(exist_ok=True)
part = sys.argv[1]

with socket.socket() as k: k.bind(("127.0.0.1", 0)); port = k.getsockname()[1]
srv = subprocess.Popen(["node", str(ROOT / "serve.mjs"), str(port)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
atexit.register(srv.kill)
for _ in range(50):
    try: socket.create_connection(("127.0.0.1", port), .2).close(); break
    except OSError: time.sleep(.1)
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", args=["--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width": 1440, "height": 860})
    pg.set_default_timeout(12000)
    pg.on("pageerror", lambda e: errors.append(f"{e}\n{e.stack}"))
    pg.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") and "GPU stall" not in m.text else None)
    pending = set()
    pg.on("request", lambda r: pending.add(r.url))
    pg.on("requestfinished", lambda r: pending.discard(r.url))
    # Old links redirect, which cancels whatever the home page had started loading
    pg.on("requestfailed", lambda r: None if "ERR_ABORTED" in str(r.failure) and part in ("turret", "table", "rail") else errors.append(f"failed {r.url} {r.failure}"))
    try:
        pg.goto(f"http://127.0.0.1:{port}/{ {'page': '3d/#turret', 'home': '', 'case': 'rail/'}.get(part, '#' + part) }", wait_until="domcontentloaded")
        if part not in ("home", "case"): pg.wait_for_function("window.__app")  # "/#rail" also tests the redirect from old links
    except Exception:
        sys.exit("page did not start: " + "\n".join(errors) + f"\nstill loading: {pending}")
    state = lambda: pg.evaluate("__app.state()")
    def setv(i, v): pg.eval_on_selector(i, "(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))}", v)
    def shot(n, **k): pg.wait_for_timeout(1500); pg.screenshot(path=str(SHOTS / f"{n}.png"), **k)
    pg.wait_for_timeout(2500)
    if part in ("home", "case"):
        if part == "home":
            shot("home"); pg.locator("#cell").scroll_into_view_if_needed(); pg.wait_for_selector("#cell[data-ready]"); pg.wait_for_timeout(1500)
        else:
            assert pg.inner_text("#verdict").startswith("Pass"), pg.inner_text("#verdict")
            pg.click("[data-set=bad]"); pg.wait_for_timeout(4000); pg.screenshot(path=str(SHOTS / "case-bad.png"), full_page=True, clip={"x": 0, "y": 420, "width": 1440, "height": 1150})
            assert pg.inner_text("#verdict").startswith("Fail"), pg.inner_text("#verdict")
            print("bad data:", pg.inner_text(".read").replace("\n", " "))
            pg.click("[data-set=clean]"); pg.wait_for_timeout(4000)
            print("clean data:", pg.inner_text(".read").replace("\n", " "))
        for w, name in ((1440, ""), (390, "-phone")):
            pg.set_viewport_size({"width": w, "height": 860}); pg.evaluate("scrollTo(0, document.body.scrollHeight)"); pg.wait_for_timeout(900)
            pg.evaluate("scrollTo(0, 0)"); shot(part + name + "-full", full_page=True)
            assert pg.evaluate("document.documentElement.scrollWidth") <= w, f"sideways scroll at {w}"
        base = f"http://127.0.0.1:{port}"
        for u in set(pg.eval_on_selector_all("a[href], img[src], video[src]", "a => a.map(x => x.href || x.src)")):
            if not u.startswith(base): continue
            assert pg.request.get(u).ok, f"broken link {u}"
            if "#" in u and "/3d/" not in u:
                q = b.new_page(); q.goto(u); assert q.locator("#" + u.split("#")[1]).count(), f"missing section {u}"; q.close()
    elif part == "page":
        for t, key, want in (("show table", "id", "table"), ("show legs", "picked", "leg"), ("run", "playing", True),
                             ("stop", "playing", False), ("show turret", "id", "turret"), ("show rail", "id", "rail")):
            pg.fill("#say", t); pg.press("#say", "Enter"); assert state()[key] == want, (t, state())
        pg.set_viewport_size({"width": 390, "height": 844}); shot("phone", full_page=True)
        assert pg.evaluate("document.getElementById('view').clientHeight") > 300, "3D view collapsed on phone"
        assert pg.evaluate("document.documentElement.scrollWidth") <= 390, "sideways scroll on phone"
    else:
        pg.click("#spin"); shot(part)
        n = pg.locator("#parts button").count()
        for i in range(n):
            pg.locator("#parts button").nth(i).click(); assert state()["picked"], i
        setv("#explode", 1); shot(part + "-apart")
        pg.locator("#parts button").nth(n - 1).click(); setv("#explode", 0)
        for v in ((.25, .75, 1) if part == "table" else (.2,) if part == "turret" else (1,)):
            setv("#motion", v); shot(f"{part}-m{int(v * 100)}")
        print(part, n, "parts |", pg.inner_text("#readout").replace("\n", " "))
    b.close()
print(part, "errors:", errors); sys.exit(bool(errors))
