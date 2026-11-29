"""Genera la voce del narratore per tutte le battute del narratore del gioco.
Uso: python tools/voice_build.py motore:voce:velocità   (es. kokoro:im_nicola:0.92)
Estrae da js/game.js: battute N('…'), G('','…'), schede di fine atto card(…), introduzioni BRIEF e speak({who:'Narratore',t:'…'}).
Il nome di ogni file è l'impronta FNV-1a del testo normalizzato, calcolata come in js/game.js (voiceKey).
Uscita: assets/voice/narratore/<impronta>.mp3 e assets/voice/narratore/index.json"""
import re, os, sys, json, subprocess, wave
SRC=open('js/game.js',encoding='utf-8').read()
OUT='assets/voice/narratore'; os.makedirs(OUT,exist_ok=True)
STR=r"'((?:\\.|[^'\\])*)'"
def unesc(s): return re.sub(r"\\(.)",r"\1",s)
ORD=['','primo','secondo','terzo','quarto','quinto','sesto','settimo','ottavo','nono','decimo','undicesimo','dodicesimo','tredicesimo','quattordicesimo','quindicesimo','sedicesimo','diciassettesimo','diciottesimo','diciannovesimo','ventesimo']
def spoken(t):  # stessa normalizzazione di spoken() in js/game.js
    t=re.sub(r"\s*\((?:Ne|Est|De|Nu) [^)]*\)","",t)
    t=re.sub(r"[\[\]]","",t)
    t=re.sub(r"\b(\d+)°",lambda m: ORD[int(m.group(1))] if int(m.group(1))<len(ORD) else m.group(0),t)
    t=re.sub(r"\s*·\s*",". ",t).replace('–',' ')
    return t.strip()
def key(s):
    h=0x811c9dc5; b=s.encode('utf-16-le')
    for i in range(0,len(b),2):
        h^=b[i]|(b[i+1]<<8); h=(h*0x01000193)&0xffffffff
    return f"{h:08x}"
texts=[]
texts+= [unesc(m) for m in re.findall(r"\bN\("+STR,SRC)]
texts+= [unesc(m) for m in re.findall(r"\bG\(''\s*,\s*"+STR,SRC)]
texts+= [unesc(m) for m in re.findall(r"speak\(\{who:'Narratore',t:"+STR+r"\}\)",SRC)]
for title,body in re.findall(r"card\("+STR+r",\[(.*?)\]\s*,",SRC,re.S):
    parts=[unesc(m) for m in re.findall(r"\b[NG]\((?:''\s*,\s*)?"+STR,body)]
    texts.append(unesc(title)+'. '+' '.join(parts))
acts=dict(re.findall(r"(\w+):\"([^\"]*)\"",re.search(r"const ACTS=\{([^}]*)\}",SRC).group(1)))
for k,dove,cosa in re.findall(r"\b(A|C|D|E|D2):\{dove:"+STR+r",\s*cosa:"+STR,SRC):
    texts.append(acts[k]+'. '+unesc(dove)+' '+unesc(cosa))
uniq={}
for t in texts:
    s=spoken(t)
    if s and '${' not in s: uniq[key(s)]=s
print(len(uniq),'battute del narratore')
eng=(sys.argv[1] if len(sys.argv)>1 else 'kokoro:im_nicola:0.92').split(':')
def write_wav(path,audio,sr):
    import numpy as np
    a=(np.clip(np.asarray(audio,dtype='float32'),-1,1)*32767).astype('int16')
    with wave.open(path,'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(a.tobytes())
if eng[0]=='kokoro':
    import numpy as np
    from kokoro import KPipeline
    pipe=KPipeline(lang_code='i'); voice=eng[1]; speed=float(eng[2]) if len(eng)>2 else 1.0
    def synth(text,path):
        parts=[a for _,_,a in pipe(text,voice=voice,speed=speed)]
        write_wav(path,np.concatenate([p.numpy() if hasattr(p,'numpy') else p for p in parts]),24000)
elif eng[0]=='coqui':
    from TTS.api import TTS
    tts=TTS(':'.join(eng[1:]) if len(eng)>1 else 'tts_models/it/mai_male/vits')
    def synth(text,path): tts.tts_to_file(text=text,file_path=path)
else: raise SystemExit('motore sconosciuto')
old=set(f[:-4] for f in os.listdir(OUT) if f.endswith('.mp3'))
for k,s in uniq.items():
    if k in old: continue
    synth(s,'/tmp/v.wav')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i','/tmp/v.wav','-af','highpass=f=70,loudnorm=I=-18:TP=-2','-ar','44100','-ac','1','-b:a','64k',f'{OUT}/{k}.mp3'],check=True)
for k in old-set(uniq):   # battute non più presenti nel gioco
    os.remove(f'{OUT}/{k}.mp3')
json.dump({'voce':':'.join(eng),'battute':{k:1 for k in uniq}},open(f'{OUT}/index.json','w'),ensure_ascii=False)
json.dump(uniq,open('tools/voice_lines.json','w'),ensure_ascii=False,indent=0)
print('fatto')
