"""Genera con Kokoro (voce «im_nicola», licenza Apache 2.0) la voce del narratore per le introduzioni degli atti.
Uso: python tools/voice_build.py kokoro:im_nicola:0.92
I testi e i nomi dei file vengono da tools/voice_lines.mjs, che usa le stesse funzioni di js/game.js.
Uscita: assets/voice/narratore/<impronta>.mp3 e assets/voice/narratore/index.json"""
import os, sys, json, subprocess, wave
import numpy as np
OUT='assets/voice/narratore'; os.makedirs(OUT,exist_ok=True)
lines=json.loads(subprocess.run(['node','tools/voice_lines.mjs'],capture_output=True,text=True,check=True).stdout)
eng=(sys.argv[1] if len(sys.argv)>1 else 'kokoro:im_nicola:0.92').split(':')
from kokoro import KPipeline
pipe=KPipeline(lang_code='i'); voice=eng[1]; speed=float(eng[2]) if len(eng)>2 else 1.0
for f in os.listdir(OUT):
    if f.endswith('.mp3'): os.remove(f'{OUT}/{f}')
for k,text in lines.items():
    parts=[a.numpy() if hasattr(a,'numpy') else a for _,_,a in pipe(text,voice=voice,speed=speed)]
    pause=np.zeros(int(24000*.25),dtype='float32')
    audio=np.concatenate([x for p in parts for x in (np.asarray(p,dtype='float32'),pause)])
    a=(np.clip(audio,-1,1)*32767).astype('int16')
    with wave.open('/tmp/v.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(a.tobytes())
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i','/tmp/v.wav','-af','highpass=f=70,loudnorm=I=-18:TP=-2','-ar','44100','-ac','1','-b:a','80k',f'{OUT}/{k}.mp3'],check=True)
    print('ok',k,len(text))
json.dump({'voce':':'.join(eng),'battute':{k:1 for k in lines}},open(f'{OUT}/index.json','w'),ensure_ascii=False)
