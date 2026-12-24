# Geçici: ad duyma denemeleri için örnek sesler
import json, os, random, subprocess, sys
adlar = 'Pati|Minnoş|Boncuk|Luna|Zeus|Umay|Miko|Asena|Ejder|Karabaş|Şila|Yuki|Tulpar|Leo|Jarvis|Sakura'.split('|')
kalip = ['{}', '{}!', '{}, saat kaç?', 'Hey {}, bugün hava nasıl?', '{} not defterini aç']
duz = '''Bugün hava çok güzel.|Akşam yemekte ne var?|Hadi gidelim artık.|Ben birazdan geliyorum.|Kapıyı kapatır mısın?|Yarın toplantı saat üçte.|Annem aradı, eve dönüyormuş.|Bu film çok uzun sürdü.|Parti dün gece bitti.|Batı tarafında yağmur var.|Fatih bize gelecek mi?|Baktım ama bulamadım.|Tamam, sonra konuşuruz.|Evet, aynen öyle.|Hayır, istemiyorum.|Çayı demledin mi?|Patates aldın mı?|Kedi yine koltuğa çıktı.|Maç kaç kaç bitti?|Arabayı otoparka bıraktım.|Telefonum nerede acaba?|Müziğin sesini biraz kıs.|Bana bir bardak su verir misin?|Okuldan yeni geldim.|İnternet yine çok yavaş.|Hafta sonu ne yapıyoruz?|Bence bu renk daha iyi.|Merhaba, nasılsın?|Günaydın, iyi uyudun mu?|Oyunu kapatıp yatacağım.|Mikrofon açık mı bakar mısın?|Buna gerek yok ki.|Paket bugün gelecekmiş.|Katı bir kural değil bu.|Aynı şeyi bana da söyledi.|Yeni bir bilgisayar almak istiyorum.|Kaç para tuttu?|Şimdi değil, sonra bakarız.|Uzun zamandır görüşmedik.|Bir şey soracağım.'''.split('|')
os.makedirs('cikti', exist_ok=True); liste = []
subprocess.run([sys.executable, '-m', 'piper.download_voices'])
subprocess.run([sys.executable, '-m', 'piper.download_voices', 'tr_TR-dfki-medium'], check=True)
for s, kat in [('dfki', 1), ('tiz', 1.2), ('pes', .84)]:
    from piper import PiperVoice, SynthesisConfig
    import wave
    v = PiperVoice.load('tr_TR-dfki-medium.onnx')
    for ad, metin in [(a, k.format(a)) for a in adlar for k in kalip] + [('', d) for d in duz]:
        for t in range(2 if ad else 1):
            f = f'cikti/{len(liste):04}.wav'
            with wave.open(f, 'wb') as w: v.synthesize_wav(metin, w, syn_config=SynthesisConfig(length_scale=random.uniform(.75, 1.15), noise_scale=.8, noise_w_scale=.9))
            with wave.open(f) as w: h, b = w.getframerate(), w.readframes(w.getnframes())
            with wave.open(f, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(int(h * kat)); w.writeframes(b)
            liste.append(dict(dosya=f, ses=s, ad=ad, metin=metin))
json.dump(liste, open('cikti/liste.json', 'w'), ensure_ascii=False)
