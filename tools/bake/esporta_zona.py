import asyncio,sys,json,base64
from playwright.async_api import async_playwright
act=sys.argv[1];out=sys.argv[2];pre=sys.argv[3] if len(sys.argv)>3 else ''
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':800,'height':450});pg.set_default_timeout(300000)
    await pg.goto('http://localhost:8790/index.html?nocine&v=telefono');await pg.wait_for_timeout(1500)
    await pg.click('#bStart' if act=='1' else f'[data-a="{act}"]');await pg.wait_for_timeout(15000)
    for i in range(10):
      await pg.evaluate("(()=>{const b=document.getElementById('nx');if(b&&b.offsetParent)b.click();})()"); await pg.wait_for_timeout(300)
    if pre: await pg.evaluate(pre)
    r=await pg.evaluate(open('/home/claude/bake/export.js').read())
    open(out+'.json','w').write(json.dumps(r['meta']));open(out+'.bin','wb').write(base64.b64decode(r['bin']))
    m=r['meta'];print(len(m['objs']),sum(o['cnt'] for o in m['objs']),sum(1 for o in m['objs'] if o['occ']),len(m['lights']),m['zone'])
    await b.close()
asyncio.run(main())
