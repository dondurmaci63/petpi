// İnternete ve yapay zekâya gitmeden, anında yapılan basit işler.
const { normalize, resolve } = require('../shared/moves');

const SITES = { youtube: 'https://www.youtube.com', google: 'https://www.google.com', gmail: 'https://mail.google.com', instagram: 'https://www.instagram.com', twitter: 'https://x.com', netflix: 'https://www.netflix.com', whatsapp: 'https://web.whatsapp.com', github: 'https://github.com' };
const NUM = { bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, on: 10, 'on beş': 15, yirmi: 20, otuz: 30, kırk: 40, elli: 50, yarım: 0.5 };
const UNIT = { saniye: 1e3, dakika: 60e3, saat: 3600e3 };

// { tur, ... } ya da null döner. null ise iş yapay zekâya kalır.
function parse(text, ayarlar) {
  const t = normalize(text);
  let m;
  const anim = resolve(t, ayarlar.animasyonlar) || resolve(t.replace(/ (yap|yapsana|yapar mısın|oyna|oynat)$/, ''), ayarlar.animasyonlar);
  if (anim) return { tur: 'hareket', adimlar: anim };
  if (/^(şu an )?saat kaç( oldu)?$/.test(t)) return { tur: 'saat' };
  if (/^bugün (günlerden ne|ayın kaçı|tarih ne|hangi gün)$/.test(t) || t === 'tarih ne') return { tur: 'tarih' };
  if (/^(adın ne|senin adın ne|ismin ne)$/.test(t)) return { tur: 'ad' };
  if (/^(uyu|uyuyabilirsin|iyi uykular)$/.test(t)) return { tur: 'uyu' };
  if (/^(uyan|kalk|günaydın)$/.test(t)) return { tur: 'uyan' };
  if ((m = t.match(/^sesi? (aç|yükselt|kıs|azalt|kapat)$/))) return { tur: 'ses', yon: { aç: 'yukari', yükselt: 'yukari', kıs: 'asagi', azalt: 'asagi', kapat: 'sessiz' }[m[1]] };
  if ((m = text.trim().match(/^(?:şunu )?not (?:al|et)\s*[:,]?\s+(.+)$/i))) return { tur: 'not', metin: m[1] };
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
