// İnternete ve yapay zekâya gitmeden, anında yapılan basit işler.
const { normalize, resolve } = require('../shared/moves');
const { hesapla, sonrakiSaat, EL } = require('./ekler');

const SITES = { youtube: 'https://www.youtube.com', google: 'https://www.google.com', gmail: 'https://mail.google.com', instagram: 'https://www.instagram.com', twitter: 'https://x.com', netflix: 'https://www.netflix.com', whatsapp: 'https://web.whatsapp.com', github: 'https://github.com' };
const NUM = { bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, on: 10, 'on beş': 15, yirmi: 20, otuz: 30, kırk: 40, elli: 50, yarım: 0.5 };
const UNIT = { saniye: 1e3, dakika: 60e3, saat: 3600e3 };

// "yarın saat 9:30'da ...", "her gün saat 22:00'de ..." Saat ham metinden okunur.
function saatliHatirlatma(ham, now) {
  const m = ham.match(/^(?:bana\s+)?(?:(her gün|hafta içi(?: her gün)?|yarın|bugün)\s+)?(saat\s+)?(\d{1,2})(?:[:.](\d{2}))?(\s*['’]?\s*[dt][ea])?\s+(?:bana\s+)?(.+?)\s*(?:hatırlat|hatırlatır mısın|hatırlatsana)[.!?]*$/iu);
  if (!m || !(m[2] || m[5])) return null; // "10 dakika sonra" saat değildir
  m.splice(2, 1); m.splice(4, 1);
  if (+m[2] > 23 || +(m[3] || 0) > 59) return null;
  const gun = (m[1] || '').toLocaleLowerCase('tr'), tekrar = gun.startsWith('her') ? 'gun' : gun.startsWith('hafta') ? 'haftaici' : undefined;
  const metin = m[4].replace(/ (diye|bana)$/i, ''), dk = m[3] || '00', saat = +m[2], kesin = m[2].startsWith('0') || saat > 12 || saat === 0;
  const yap = s => sonrakiSaat(`${s}:${dk}`, { tekrar, yarin: gun === 'yarın', now });
  // "saat 3'te" öğleden sonra söylendiyse 15:00 demektir; ertesi gün için 1-6 arası öğleden sonra sayılır.
  let zaman;
  if (kesin) zaman = yap(saat);
  else if (tekrar || gun === 'yarın') zaman = yap(saat < 7 ? saat + 12 : saat);
  else zaman = Math.min(yap(saat), yap(saat === 12 ? 12 : saat + 12));
  return { tur: 'hatirlat', metin, zaman, tekrar };
}

// { tur, ... } ya da null döner. null ise iş yapay zekâya kalır. oyun: taş kağıt makas sırası kullanıcıda mı
function parse(text, ayarlar, { oyun = false, now = Date.now() } = {}) {
  const t = normalize(text), ham = String(text).trim();
  let m;
  if (oyun && EL.includes(t.replace(/^kâğıt$/, 'kağıt'))) return { tur: 'el', secim: t.replace(/^kâğıt$/, 'kağıt') };
  const rutin = (ayarlar.asistan?.rutinler || []).find(r => { const n = normalize(r.ad); return n && (t === n || [' başlat', ' rutini', ' rutinini başlat', ' rutinini çalıştır', ' modu', ' modunu aç'].some(e => t === n + e)); });
  if (rutin) return { tur: 'rutin', rutin };
  const anim = resolve(t, ayarlar.animasyonlar) || resolve(t.replace(/ (yap|yapsana|yapar mısın|oyna|oynat)$/, ''), ayarlar.animasyonlar);
  if (anim) return { tur: 'hareket', adimlar: anim };
  if (/^(şu an )?saat kaç( oldu)?$/.test(t)) return { tur: 'saat' };
  if (/^bugün (günlerden ne|ayın kaçı|tarih ne|hangi gün)$/.test(t) || t === 'tarih ne') return { tur: 'tarih' };
  if (/^(adın ne|senin adın ne|ismin ne)$/.test(t)) return { tur: 'ad' };
  if (/^(uyu|uyuyabilirsin|iyi uykular)$/.test(t)) return { tur: 'uyu' };
  if (/^(uyan|kalk|günaydın)$/.test(t)) return { tur: 'uyan' };
  if ((m = t.match(/^sesi? (aç|yükselt|kıs|azalt|kapat)$/))) return { tur: 'ses', yon: { aç: 'yukari', yükselt: 'yukari', kıs: 'asagi', azalt: 'asagi', kapat: 'sessiz' }[m[1]] };
  if ((m = text.trim().match(/^(?:şunu )?not (?:al|et)\s*[:,]?\s+(.+)$/i))) return { tur: 'not', metin: m[1] };
  if ((m = saatliHatirlatma(ham, now))) return m;
  if (/^(hatırlatıcılarım|hatırlatıcılarım (ne|neler)|hatırlatıcıları (oku|göster|listele))$/.test(t)) return { tur: 'hatirlaticilar' };
  if (/^(yapılacaklarım|yapılacaklar|yapılacaklar listem|yapılacaklar listesi)( ne| neler| oku|yi oku|i oku)?$/.test(t) || /^(yapılacakları|yapılacaklarımı) (oku|söyle|göster)$/.test(t)) return { tur: 'yapilacaklar' };
  if ((m = ham.match(/^(?:listeme|yapılacaklar(?:ıma|ım|a|\s+listeme|\s+listesine|\s+listesi)?)\s*[:,]?\s+(.+?)\s*(?:ekle|yaz)?[.!]*$/iu)) && /(ekle|yaz)[.!]*$|:/i.test(ham)) return { tur: 'isEkle', metin: m[1] };
  if ((m = t.match(/^(.+?)(?: işi| işini)? (?:tamamlandı|tamamladım|bitirdim|bitti|tamam)$/))) return { tur: 'isBitti', metin: m[1] };
  if ((m = t.match(/^(?:(\d+) dakika(?:lık)? )?(?:odak|odaklan|odaklanalım|odaklanma|pomodoro|odaklanma modu|odak modu)(?: sayacı| süresi)?(?: başlat| kur| aç)?$/))) return { tur: 'odak', dakika: Number(m[1]) || 25 };
  if (/^(odağı|odak modunu|odaklanmayı|pomodoroyu|odak sayacını) (bitir|durdur|kapat)$/.test(t)) return { tur: 'odak', dakika: 0 };
  if ((m = t.match(/^(\d+|\p{L}+) (saniye|dakika|saat)(?:lik|lık)? (?:sayaç|zamanlayıcı|süre|alarm) (?:kur|başlat|tut)$/u)) && (NUM[m[1]] ?? Number(m[1])) > 0) return { tur: 'hatirlat', metin: `${m[1]} ${m[2]} doldu`, ms: (NUM[m[1]] ?? Number(m[1])) * UNIT[m[2]] };
  if (/^(bugün |yarın )?hava (nasıl|durumu|durumu nasıl|kaç derece)( bugün| yarın)?$/.test(t)) return { tur: 'hava', gun: /yarın/.test(t) ? 'yarin' : 'bugun' };
  if ((m = t.match(/^(.{2,40}?) ?[dt][ae] (bugün |yarın )?hava (?:nasıl|durumu|durumu nasıl|kaç derece)$/))) return { tur: 'hava', sehir: m[1], gun: m[2] === 'yarın ' ? 'yarin' : 'bugun' };
  if (/^(günümü özetle|günlük özet|günün özeti|bugün (neler|ne) var|bugün ne yapacağım|sabah özeti)$/.test(t)) return { tur: 'ozet' };
  if (/^(bilgisayar(ım|ın|ımın)? (durumu|nasıl)( nasıl)?|pil(im)? (kaç|durumu|yüzde kaç)|şarj(ım)? (kaç|yüzde kaç)|(ram|bellek|disk) (durumu|ne kadar|kaç))$/.test(t)) return { tur: 'pc' };
  if (/^(bilgisayarı|ekranı|bilgisayarımı) kilitle$/.test(t)) return { tur: 'kilitle' };
  if ((m = t.match(/^(?:müziği|şarkıyı|videoyu) (durdur|duraklat|devam ettir|başlat|oynat|geç|değiştir)$/))) return { tur: 'medya', tus: /geç|değiştir/.test(m[1]) ? 'nexttrack' : 'playpause' };
  if ((m = t.match(/^(sonraki|önceki) (şarkı|şarkıya geç|video|parça)$/))) return { tur: 'medya', tus: m[1] === 'sonraki' ? 'nexttrack' : 'prevtrack' };
  if (/^(yazı tura|yazı mı tura mı)( at| atalım)?$/.test(t)) return { tur: 'yazitura' };
  if (/^zar( at| atalım| atsana)?$/.test(t)) return { tur: 'zar' };
  if (/^taş k[aâ]ğıt makas( oynayalım| oynayalım mı| oyna)?$/.test(t)) return { tur: 'tkm' };
  if (/^(seçtiğimi|seçtiğim yeri|seçtiğim yazıyı|seçili yazıyı|seçili metni|seçili yeri) (oku|seslendir)$/.test(t)) return { tur: 'secili' };
  if (/^(öğrenme modu(nu)?( aç| başlat| çalıştır)?|(beni|bilgisayarımı) (öğren|tanı|analiz et)|bilgisayarımı tara)$/.test(t)) return { tur: 'ogrenme' };
  if ((m = ham.match(/^(.{2,60}?)\s+rehberini\s+(?:öğren|indir|çalış)[.!]*$/iu))) return { tur: 'ogrenme', ad: m[1] };
  if ((m = t.match(/^gizlilik modu(?:nu)?(?: (aç|kapat))?$/)) || (m = t.match(/^(?:beni|bizi) (dinleme)$/))) return { tur: 'gizlilik', acik: m[1] === 'kapat' ? false : true };
  if (/kaç|eder|hesapla|=|[+*×÷]|(^|\s)(artı|eksi|çarpı|bölü|kere)\s/i.test(ham) && (m = hesapla(ham)) !== null) return { tur: 'hesap', sonuc: m };
  if ((m = t.match(/^(\d+|on beş|\p{L}+) (saniye|dakika|saat) sonra (.+?) ?(?:hatırlat|diye hatırlat|hatırlatır mısın)$/u))) {
    const n = NUM[m[1]] ?? Number(m[1]);
    if (n > 0) return { tur: 'hatirlat', metin: m[3].replace(/ (diye|bana)$/, ''), ms: n * UNIT[m[2]] };
  }
  if ((m = t.match(/^(.+?)(?: (?:uygulamasını|programını|sitesini))? (?:aç|açar mısın|açsana)$/))) {
    const ad = m[1].replace(/^bana /, '');
    const key = ad.replace(/ ?(yu|yı|yi|u|ı|i|ü)$/, '');
    if (SITES[ad] || SITES[key]) return { tur: 'site', url: SITES[ad] || SITES[key], ad };
    if (ad.split(' ').length <= 3) return { tur: 'uygulama', ad };
  }
  return null;
}
module.exports = { parse };
