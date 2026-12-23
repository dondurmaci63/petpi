# PetPi

Windows ekranında yaşayan, sesli konuşan, seni tanıyan ve bilgisayarda iş yapan masaüstü asistanı.

## Kullanım
1. `PetPi-Kurulum-<sürüm>.exe` dosyasını [son sürümden](https://github.com/dondurmaci63/petpi/releases/latest) indirip çalıştır. Uygulama imzasız olduğu için Windows uyarı gösterebilir.
2. Masaüstündeki PetPi kısayolunu aç, karakterini, adını ve sesini seç.
3. **Zekâ** sekmesinden ücretsiz [Gemini anahtarını](https://aistudio.google.com/apikey) ekle.
4. **Çalıştır**'a bas.

Ctrl+Alt+Boşluk konuşmayı başlatır, Ctrl+Alt+S yaptığı her şeyi durdurur.

## Veriler
Ayarlar, hafıza, sohbetler ve petin veri seti `C:\Users\<adın>\PetPi` klasöründe durur. Sohbet, ses kaydı ve iş yaparken alınan ekran görüntüleri cevap üretmek için Google Gemini'ye gönderilir. Ücretsiz kullanımda Google bunları ürünlerini geliştirmek için kullanabilir.

## Güncelleme
Ayarlar ekranındaki **Güncelle** düğmesi yeni sürümü indirir, kurar ve uygulamayı yeniden açar. Veri klasörü kurulumun dışındadır ve güncelleme ona dokunmaz. Her güncellemeden önce `yedekler` klasörüne kopyası alınır, son 3 yedek saklanır.

## Geliştirme
`npm ci`, `npm start`, `npm test`. Kurulum dosyası: `npm run kur`. GitHub Actions her gönderimde Windows'ta dener ve kurulum dosyasını üretir. Yeni sürüm yayınlamak için `package.json` içindeki sürümü artırıp gönder: testler ve gerçek güncelleme denemesi geçerse sürüm GitHub'da yayınlanır. Güncellemenin çalışması için depo herkese açık kalmalı.
