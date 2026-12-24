import random, subprocess, sys, wave
from array import array
random.seed(1)
S=['Bugün hava çok güzel.','Pati, saat kaç?','Pati, saat kaç?','Pati, saat kaç?','Pati, bana bir şarkı aç.','Pati, yarın hava nasıl olacak?','Hey Pati, not al, süt alınacak.','Pati!']
def soyle(m):
    subprocess.run([sys.executable,'-m','piper','-m','tr_TR-dfki-medium','-f','x.wav'],input=m.encode(),check=True,stderr=subprocess.DEVNULL)
    with wave.open('x.wav') as w: return w.getframerate(), array('h',w.readframes(w.getnframes()))
t=array('h')
for i,m in enumerate(S):
    h,s=soyle(m); t+=array('h',(int(random.gauss(0,12)) for _ in range(int(h*(6 if i==0 else 3)))))+s
    with wave.open(f'deney/{i}.wav','wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(h);w.writeframes(s.tobytes())
t+=array('h',(int(random.gauss(0,12)) for _ in range(h*3)))
print(len(t)/h,'sn')
with wave.open('deney/hepsi.wav','wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(h);w.writeframes(t.tobytes())
