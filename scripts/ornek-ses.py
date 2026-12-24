# Dinleme denemesi için ses dosyaları: konusma.wav (pete seslenme, sonra sıradan cümle), kisik.wav (aynısının çok kısık hali) ve sessiz.wav
import os, random, subprocess, sys, wave
from array import array

def soyle(metin):
    subprocess.run([sys.executable, '-m', 'piper', '-m', 'tr_TR-dfki-medium', '-f', 'x.wav'], input=metin.encode(), check=True, env={**os.environ, 'PYTHONUTF8': '1'})
    with wave.open('x.wav') as w:
        return w.getframerate(), array('h', w.readframes(w.getnframes()))

hiz, siradan = soyle('Bugün hava çok güzel.')
seslen = [soyle('Pati, saat kaç?')[1] for _ in range(4)]  # yapay ses her seferinde biraz farklı söyler
sus = lambda sn: array('h', (int(random.gauss(0, 12)) for _ in range(int(hiz * sn))))
konusma = sum((sus(8) + s for s in seslen), sus(3) + siradan) + sus(4)
kisik = array('h', (int(v * .04 + random.gauss(0, 2)) for v in konusma))
for ad, ses in (('konusma', konusma), ('kisik', kisik), ('sessiz', sus(20))):
    with wave.open(ad + '.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(hiz); w.writeframes(ses.tobytes())
