# PetPi

Windows ekranında yaşayan, sesli konuşan, seni tanıyan ve bilgisayarda iş yapan masaüstü asistanı.

## Kullanım
1. `PetPi-Kurulum-<sürüm>.exe` dosyasını [son sürümden](https://github.com/dondurmaci63/petpi/releases/latest) indirip çalıştır. Uygulama imzasız olduğu için Windows uyarı gösterebilir.
2. Masaüstündeki PetPi kısayolunu aç, karakterini, adını ve sesini seç.
3. **Zekâ** sekmesinden ücretsiz [Gemini anahtarını](https://aistudio.google.com/apikey) ekle.
4. **Çalıştır**'a bas.

Ctrl+Alt+Boşluk konuşmayı başlatır, Ctrl+Alt+S yaptığı her şeyi durdurur, Ctrl+Alt+G gizlilik modunu açıp kapatır.

## Seslenince cevap
Pet bilgisayarın ve kulaklığın mikrofonunu sürekli dinler. Adını duyduğu anda dinleme moduna geçer: "Pati, saat kaç?" dersen cevap verir, yalnızca adını söylersen "Efendim?" der ve sıradaki cümleni adını tekrar etmeden dinler. Konuşma, [Vosk](https://alphacephei.com/vosk/) küçük Türkçe modeliyle bu bilgisayarda yazıya dökülür ve kaydedilmez. Google'a yalnızca pete seslenilen cümleler ve adı duyar gibi olduğu cümleler gider. Seni duymuyorsa **Kişilik ve ses** sekmesindeki **Mikrofonu dene** düğmesi sesinin gelip gelmediğini ve ne duyduğunu gösterir. Adını duymakta zorlanırsa sağ tık menüsündeki **Adını sesinden öğret** ile üç kez seslen. Dinleme aynı menüden ya da **Kişilik ve ses** sekmesinden kapatılır.

## Ekran okuma ve güvenlik
**İzinler** sekmesinde ekrana bakma kapalı, her seferinde sor ya da açık olarak seçilir. "Ekranıma bak" ya da "seçili yazıyı oku" demen o iş için izin sayılır.
- Başlığında gizli listedeki sözlerden biri geçen pencereler görüntüde karartılır, yazıları okunmaz ve içlerine tıklanmaz.
- Gizlilik modunda ekrana ve kopyalanan yazıya bakamaz, fareyi ve klavyeyi kullanamaz.
- Silme, var olan dosyanın üzerine yazma, onay istenen düğmeler, mesaj gönderme ve riskli komutlar her izin seviyesinde sorulur.
- Yaptığı işler **Neler yaptı?** günlüğünde görünür. Günlük yalnızca bu bilgisayarda durur.

Yapay zekâ yine de yanılabilir, önemli işlerde ekrana göz at.

## Asistan
Hava durumu, sabah özeti, mola hatırlatması, yapılacaklar, tekrarlayan hatırlatıcılar, odak sayacı, hesap, müzik kontrolü, küçük oyunlar ve rutinler. Rutin, tek sözle birkaç uygulama ve siteyi birlikte açar. Hava için şehir adı [Open-Meteo](https://open-meteo.com/) servisine gider.

## Öğrenme modu
Ayarlar > Hafıza > **Beni öğren** ya da “öğrenme modunu aç”. Kurulu programların adlarına bakar, klasörlerde dosya türlerini sayar ve hakkında tahminler yapar. Program rehberlerini `veri-seti/rehberler` klasörüne indirir, sorularını oradan cevaplar. Dosyaların içi okunmaz. Program adları ve sayılar Gemini'ye gider. Banka, şifre, sağlık gibi hassas programlar ve gizli pencere listesindekiler elenir. Yanlış tahmini silersen bir daha yazmaz.

## Veriler
Ayarlar, hafıza, sohbetler ve petin veri seti `C:\Users\<adın>\PetPi` klasöründe durur. Sohbet, ses kaydı ve iş yaparken alınan ekran görüntüleri cevap üretmek için Google Gemini'ye gönderilir. Ücretsiz kullanımda Google bunları ürünlerini geliştirmek için kullanabilir.

## Güncelleme
Ayarlar ekranındaki **Güncelle** düğmesi yeni sürümü indirir, kurar ve uygulamayı yeniden açar. Veri klasörü kurulumun dışındadır ve güncelleme ona dokunmaz. Her güncellemeden önce `yedekler` klasörüne kopyası alınır, son 3 yedek saklanır.

## Geliştirme
`npm ci`, `npm start`, `npm test`. Seslenmeyi denemek için dinleme modeli `dinleme/model.tar.gz` olarak gerekir, nasıl indirildiği `.github/workflows/kurulum.yml` içindedir. Kurulum dosyası: `npm run kur`. GitHub Actions her gönderimde Windows'ta dener ve kurulum dosyasını üretir. Yeni sürüm yayınlamak için `package.json` içindeki sürümü artırıp gönder: testler ve gerçek güncelleme denemesi geçerse sürüm GitHub'da yayınlanır. Güncellemenin çalışması için depo herkese açık kalmalı.
