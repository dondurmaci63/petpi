# PetPi

Windows ekranında yaşayan, sesli konuşan, seni tanıyan ve bilgisayarda iş yapan masaüstü asistanı.

## Kullanım
1. `PetPi-Kurulum-1.0.0.exe` dosyasını çalıştır. Uygulama imzasız olduğu için Windows uyarı gösterebilir.
2. Masaüstündeki PetPi kısayolunu aç, karakterini, adını ve sesini seç.
3. **Zekâ** sekmesinden ücretsiz [Gemini anahtarını](https://aistudio.google.com/apikey) ekle.
4. **Çalıştır**'a bas.

Ctrl+Alt+Boşluk konuşmayı başlatır, Ctrl+Alt+S yaptığı her şeyi durdurur.

## Veriler
Ayarlar, hafıza, sohbetler ve petin veri seti `C:\Users\<adın>\PetPi` klasöründe durur. Sohbet, ses kaydı ve iş yaparken alınan ekran görüntüleri cevap üretmek için Google Gemini'ye gönderilir. Ücretsiz kullanımda Google bunları ürünlerini geliştirmek için kullanabilir.

## Geliştirme
`npm ci`, `npm start`, `npm test`. Kurulum dosyası: `npm run kur`. GitHub Actions her gönderimde Windows'ta dener ve kurulum dosyasını üretir.
