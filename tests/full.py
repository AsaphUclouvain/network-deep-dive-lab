import sys, json
from playwright.sync_api import sync_playwright
W=int(sys.argv[1]) if len(sys.argv)>1 else 1400
only=sys.argv[2].split(',') if len(sys.argv)>2 and sys.argv[2] else None
url='file:///home/sprite/net-sim/index.html'
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':W,'height':900}, color_scheme=(sys.argv[3] if len(sys.argv)>3 else 'light')); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(300)
    ids=pg.evaluate('NET.sims.map(s=>s.id)')
    print('sims:',len(ids))
    for sid in ids:
        if only and sid not in only: continue
        pg.goto(url+'#/'+sid); pg.wait_for_timeout(300)
        if pg.locator('button:has-text("⏮")').count(): pg.locator('button:has-text("⏮")').first.click() if pg.locator('button:has-text("⏮")').first.is_enabled() else None
        nohelp=pg.evaluate("""[...document.querySelectorAll('.simhost button, .simhost select, .simhost input')].filter(e=>!(e.title||e.getAttribute('data-help')||e.closest('[data-help]')||e.closest('[title]'))).map(e=>e.outerHTML.slice(0,80))""")
        # click every button once (except back), then step to end
        n=pg.evaluate("document.querySelectorAll('.simhost .controls button').length")
        for k in range(n):
            try:
                bt=pg.locator('.simhost .controls button').nth(k)
                t=bt.inner_text()
                if t.strip() in ('▶ Play','⏸ Pause') or not bt.is_enabled(): continue
                bt.click(timeout=1500); pg.wait_for_timeout(80)
            except Exception as e: errs.append('click fail '+str(e)[:80])
        # change each select to each option
        sels=pg.evaluate("document.querySelectorAll('.simhost .controls select').length")
        for k in range(sels):
            # a select can rebuild the controls (f-p2p's View menu), so re-find it each time
            if k >= pg.locator('.simhost .controls select').count(): break
            opts=pg.locator('.simhost .controls select').nth(k).locator('option').all_inner_texts()
            for o in opts:
                try:
                    pg.locator('.simhost .controls select').nth(k).select_option(label=o, timeout=1500); pg.wait_for_timeout(60)
                except Exception as e: break
        steps=0
        while steps<2000 and pg.locator('button:has-text("Step ▶"):visible').count() and pg.locator('button:has-text("Step ▶"):visible').first.is_enabled():
            pg.locator('button:has-text("Step ▶"):visible').first.click(); steps+=1
        pg.wait_for_timeout(900)
        wc=pg.evaluate('NET.wireCheck()')
        ov=pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        pg.screenshot(path=f'/tmp/f_{sid}_{W}.png', full_page=True)
        print(f'{sid:12} steps={steps:3} wire={wc[:3]} overflow={ov} nohelp={len(nohelp)} errs={errs[:3]}')
        if nohelp: print('   ', nohelp[:3])
        errs.clear()
    b.close()
