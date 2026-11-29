"""Prove di voce maschile per il narratore, con modelli di sintesi vocale liberi.
Ogni motore è provato a parte: se uno fallisce, gli altri continuano.
Uscita: assets/voice/prove/<nome>.mp3"""
import os, subprocess, traceback, wave, urllib.request
OUT='assets/voice/prove'; os.makedirs(OUT, exist_ok=True)
TESTO=("Susa, la fortezza del re Artasèrse di Persia. È il mese di chislèv, nel ventesimo anno del re. "
       "Tu sei uno scriba al servizio di Neemia, il coppiere del re. "
       "Sono arrivati uomini da Giuda con notizie di Gerusalemme: le mura sono abbattute e le porte sono state bruciate.")
def to_mp3(wav, name):
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',wav,'-af','highpass=f=70,loudnorm=I=-18:TP=-2','-ar','44100','-ac','1','-b:a','96k',f'{OUT}/{name}.mp3'],check=True)
    print('ok',name)
def write_wav(path, audio, sr):
    import numpy as np
    a=np.clip(np.asarray(audio,dtype='float32'),-1,1); a=(a*32767).astype('int16')
    with wave.open(path,'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(a.tobytes())

def kokoro(speed):
    import numpy as np
    from kokoro import KPipeline
    pipe=KPipeline(lang_code='i')
    parts=[a for _,_,a in pipe(TESTO, voice='im_nicola', speed=speed)]
    write_wav('/tmp/k.wav', np.concatenate([p.numpy() if hasattr(p,'numpy') else p for p in parts]), 24000)
    to_mp3('/tmp/k.wav', f'kokoro_nicola_{int(speed*100)}')

def piper():
    base='https://huggingface.co/rhasspy/piper-voices/resolve/main/it/it_IT/riccardo/x_low/it_IT-riccardo-x_low.onnx'
    for ext in ['','.json']: urllib.request.urlretrieve(base+ext,'/tmp/riccardo.onnx'+ext)
    from piper import PiperVoice
    v=PiperVoice.load('/tmp/riccardo.onnx')
    with wave.open('/tmp/p.wav','wb') as w:
        if hasattr(v,'synthesize_wav'): v.synthesize_wav(TESTO,w)
        else: v.synthesize(TESTO,w)
    to_mp3('/tmp/p.wav','piper_riccardo')

def coqui(model, name):
    from TTS.api import TTS
    TTS(model).tts_to_file(text=TESTO, file_path='/tmp/c.wav')
    to_mp3('/tmp/c.wav', name)

for fn,args in [(kokoro,(0.92,)),(kokoro,(1.0,)),(piper,()),(coqui,('tts_models/it/mai_male/vits','coqui_mai_male_vits')),(coqui,('tts_models/it/mai_male/glow-tts','coqui_mai_male_glow'))]:
    try: fn(*args)
    except Exception: print('ERRORE', fn.__name__, args); traceback.print_exc()
