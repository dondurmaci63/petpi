# Dinleme denemesi için ses dosyaları: konusma.wav (sıradan cümle, sonra pete seslenme) ve sessiz.wav
import random, subprocess, sys, wave
from array import array

def soyle(metin):
    subprocess.run([sys.executable, '-m', 'piper', '-m', 'tr_TR-dfki-medium', '-f', 'x.wav'], input=metin.encode(), check=True)
    with wave.open('x.wav') as w:
        return w.getframerate(), array('h', w.readframes(w.getnframes()))

hiz, siradan = soyle('Bugün hava çok güzel.')
_, seslen = soyle('Pati, saat kaç?')
sus = lambda sn: array('h', (int(random.gauss(0, 12)) for _ in range(int(hiz * sn))))
for ad, ses in (('konusma', sus(3) + siradan + sus(2) + seslen + sus(8)), ('sessiz', sus(20))):
    with wave.open(ad + '.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(hiz); w.writeframes(ses.tobytes())
