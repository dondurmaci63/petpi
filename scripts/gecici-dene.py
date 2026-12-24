import json,sys,vosk,numpy as np,wave
from concurrent.futures import ProcessPoolExecutor
V={k:json.load(open(k+'.json')) for k in ('v12','v25','vy')}; L=json.load(open('cikti/liste.json')); M=None
def oku(i,f,g):
    with wave.open(f.replace('.wav','.16k.wav')) as w: a=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(float)
    a=a/np.abs(a).max()*8000; a=np.concatenate([np.zeros(8000),a,np.zeros(12000)]); r=np.random.default_rng(i); n=r.normal(0,1,len(a)); n=np.convolve(n,np.ones(6)/6,'same')
    return (a+n/n.std()*g).astype(np.int16).tobytes()
def bas():
    global M; vosk.SetLogLevel(-1); M=vosk.Model('vosk-model-small-tr-0.3')
def tani(ses,g=None):
    r=vosk.KaldiRecognizer(M,16000,json.dumps(g,ensure_ascii=False)) if g else vosk.KaldiRecognizer(M,16000)
    r.SetWords(True); o=[]
    for i in range(0,len(ses),2048):
        if r.AcceptWaveform(ses[i:i+2048]): o+=json.loads(r.Result()).get('result',[])
    o+=json.loads(r.FinalResult()).get('result',[]); return ' '.join('%s:%d:%.1f'%(x['word'].replace('[unk]','?'),round(x['conf']*100),x['start']) for x in o)
def is_(a):
    i,x=a; o=[]
    for g in (15,350):
        s=oku(i,x['dosya'],g); adlar=[x['ad']] if x['ad'] else list(V['v12'])
        o.append([tani(s),{k:{a:tani(s,V[k][a]) for a in adlar} for k in V}])
    return [x['ses'],x['ad'],x['metin'],o]
if __name__=='__main__':
    with ProcessPoolExecutor(initializer=bas) as p:
        for r in p.map(is_,enumerate(L),chunksize=8): print('SONUC'+json.dumps(r,ensure_ascii=False))
