# usage: drive.py sid "js1;;js2" steps width
import sys
from playwright.sync_api import sync_playwright
sid=sys.argv[1]; js=sys.argv[2].split(';;') if len(sys.argv)>2 and sys.argv[2] else []; steps=int(sys.argv[3]) if len(sys.argv)>3 else 0; width=int(sys.argv[4]) if len(sys.argv)>4 else 1400
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':width,'height':900}); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file:///home/sprite/net-sim/index.html#/'+sid); pg.wait_for_timeout(400)
    for j in js:
        pg.evaluate(j); pg.wait_for_timeout(300)
    for k in range(steps):
        pg.locator('button:has-text("Step ▶")').first.click(); pg.wait_for_timeout(100)
    pg.wait_for_timeout(1000)
    print(sid,'wire',pg.evaluate('NET.wireCheck()')[:5],'errs',errs[:5], 'expl:', pg.evaluate("(document.querySelector('.explain')||{}).innerText||''")[:300].replace('\n',' | '))
    pg.screenshot(path=f'/tmp/d_{sid}.png', full_page=True); b.close()
