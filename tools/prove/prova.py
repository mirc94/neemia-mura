# Prova completa dei 12 enigmi (un atto alla volta, in una pagina nuova: la pagina resta leggera).
# uso: python3 tools/prove/prova.py [pc|telefono] [A|C|D|E|F]   (senza atto: tutti gli atti, uno dopo l'altro)
# Prima: python3 tools/prove/prepara.py, poi un server sulla copia: python3 -m http.server 8790 -d /tmp/neemia-prova
import asyncio,sys,json,time,os
from playwright.async_api import async_playwright
ver=sys.argv[1] if len(sys.argv)>1 else 'pc';SEGS=sys.argv[2:] or ['A','C','D','E','F'];ACTS={'A':'1','C':'2','D':'3','E':'4','F':'5'}
JS=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'prova_completa.js')).read();CH=os.environ.get('CHROME')
async def run(SEG):
  ACT=ACTS[SEG]
  async with async_playwright() as p:
    b=await p.chromium.launch(**({'executable_path':CH} if CH else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    vp={'width':900,'height':520} if ver=='pc' else {'width':400,'height':780}
    pg=await b.new_page(viewport=vp);pg.set_default_timeout(3000000);errs=[];pg.on('pageerror',lambda e:errs.append(str(e)+' '+str(getattr(e,'stack','') or '')[:600]));pg.on('console',lambda m:print(m.text[2:],flush=True) if m.text.startswith('§ ') else None)
    await pg.goto(f'http://localhost:{os.environ.get("PORTA","8790")}/index.html?nocine&v={ver}');await pg.wait_for_timeout(1500)
    await pg.add_init_script(f'window.__SEG="{SEG}";addEventListener("error",e=>console.log("§ STACK "+(e.error&&e.error.stack)));');await pg.reload();await pg.wait_for_timeout(1500);await pg.click('#bStart' if ACT=='1' else f'[data-a="{ACT}"]');await pg.wait_for_timeout(15000)
    for i in range(12):
      await pg.evaluate("(()=>{const b=document.getElementById('nx');if(b&&b.offsetParent)b.click();})()"); await pg.wait_for_timeout(300)
    await pg.evaluate('window.__norender=1');t=time.time();r=json.loads(await pg.evaluate(JS))
    print(f"--- {ver}: {r['fails']} errori, {len(errs)} errori della pagina, {time.time()-t:.0f} s");[print('PAGINA:',e) for e in errs[:8]]
    await b.close()
    return r['fails']+len(errs)
async def main():
  bad=0
  for s in SEGS:bad+=await run(s)
  print('TOTALE:', 'nessun errore' if not bad else f'{bad} errori');sys.exit(1 if bad else 0)
asyncio.run(main())
