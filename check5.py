from txpaths import APP, repo, tmp, fr, uri, NGSPICE
TUBE_JS = repo('tube.js')
import asyncio, json, math, subprocess
from playwright.async_api import async_playwright
def model(tube,g,vg2,vp):
    out=subprocess.run(['node','-e',f"const T=require('{TUBE_JS}');console.log(JSON.stringify(T.currents(T.PRESETS['{tube}'],{g},{vg2},{vp})))"],capture_output=True,text=True).stdout
    return json.loads(out)[0]*1e3
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':2400}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1000)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(800)
        await pg.click('button[data-ttab="fit"]'); await pg.wait_for_timeout(500)
        await pg.set_input_files('#fImg',repo('fittest/kt88.png')); await pg.wait_for_timeout(1500)
        bx=await pg.locator('#cFit').bounding_box(); pw=bx['width']-70; ph=bx['height']-50
        tox=lambda ix: bx['x']+58+ix/1000*pw; toy=lambda iy: bx['y']+10+iy/700*ph
        await pg.mouse.click(tox(80),toy(640)); await pg.wait_for_timeout(200)
        await pg.mouse.click(tox(960),toy(40)); await pg.wait_for_timeout(800)
        for k,v in [('V1','0'),('I1','0'),('V2','500'),('I2','400')]: await pg.fill(f'[data-fc="{k}"]',v)
        await pg.fill('[data-fs="vg2"]','250'); await pg.fill('[data-fa="count"]','5'); await pg.fill('[data-fa="step"]','-10'); await pg.fill('[data-fa="N"]','7')
        await pg.click('#fFam'); await pg.wait_for_timeout(800)
        bx=await pg.locator('#cFit').bounding_box(); pw=bx['width']-70; ph=bx['height']-50
        xl,xh=(0-80)/880*500,(1000-80)/880*500; yl,yh=(640-700)/600*400,(640-0)/600*400
        X=lambda v: bx['x']+58+(v-xl)/(xh-xl)*pw; Y=lambda i: bx['y']+10+(yh-i)/(yh-yl)*ph
        n=0
        for t,g in enumerate([0,-10,-20,-30,-40]):
            for j in range(7):
                u=j/6; xa=0; xb=xh; x=xa+(xb-xa)*(0.02+0.95*u**1.5)
                y0=min(max(model('EL34',g,250,x),yl),yl+0.95*(yh-yl)); y1=min(model('KT88',g,250,x),400)
                await pg.mouse.move(X(x),Y(y0)); await pg.mouse.down(); await pg.mouse.move(X(x),Y(y1),steps=3); await pg.mouse.up(); n+=1
        await pg.wait_for_timeout(300); await pg.screenshot(path=fr('check5_f3.png'))
        await pg.click('#fRun'); await pg.wait_for_timeout(3000)
        txt=await pg.inner_text('#fRead'); print(txt[:700])
        await pg.screenshot(path=fr('check5_f4.png'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
