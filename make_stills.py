"""Remakes assets/turret.jpg and assets/table.jpg from the 3D page: start `node serve.mjs`, then
uv run --no-project --with playwright python make_stills.py
"""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", args=["--enable-unsafe-swiftshader"])
    for name in ("turret", "table"):
        pg = b.new_page(viewport={"width": 1780, "height": 960}); pg.goto(f"http://127.0.0.1:8000/3d/#{name}"); pg.wait_for_function("window.__app")
        pg.add_style_tag(content=".readout,.note,.leader,.tag{display:none!important} #view{flex:none!important;width:1200px!important;height:720px!important}")
        pg.click("#spin"); pg.wait_for_timeout(3000)
        pg.locator("#view").screenshot(path=f"assets/{name}.jpg", type="jpeg", quality=82); pg.close()
    b.close()
