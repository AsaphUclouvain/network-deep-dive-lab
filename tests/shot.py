import sys, json, asyncio
from playwright.sync_api import sync_playwright
url = 'file:///home/sprite/net-sim/index.html'
ids = sys.argv[1].split(',') if len(sys.argv)>1 else []
steps = int(sys.argv[2]) if len(sys.argv)>2 else 0
width = int(sys.argv[3]) if len(sys.argv)>3 else 1400
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width':width,'height':900})
    errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
    for sid in ids:
        pg.goto(url+('#/'+sid if sid!='board' else ''))
        pg.wait_for_timeout(400)
        for k in range(steps):
            btn = pg.locator('button:has-text("Step ▶")')
            if btn.count(): btn.first.click(); pg.wait_for_timeout(120)
        pg.wait_for_timeout(1000)
        bad = pg.evaluate('NET.wireCheck()')
        ov = pg.evaluate('document.documentElement.scrollWidth > window.innerWidth')
        pg.screenshot(path=f'/tmp/shot_{sid}_{width}.png', full_page=True)
        print(sid, 'wire:', bad[:5], 'hoverflow:', ov, 'errs:', errs[:5]); errs.clear()
    b.close()
