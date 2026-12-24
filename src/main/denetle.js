// Ayar ekranından gelen değerleri süzer: tanınmayan alan atılır, geçersiz değer yerine eskisi kalır.
const { PARTS } = require('../shared/looks');
const { MOVES } = require('../shared/moves');

const sec = (...l) => v => (l.includes(v) ? v : undefined);
const bool = v => (typeof v === 'boolean' ? v : undefined);
const sayi = (min, max) => v => (Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : undefined);
const metin = max => v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, max) : undefined);
const dolu = max => v => metin(max)(v)?.trim() || undefined;
const liste = (en, f) => v => (Array.isArray(v) ? v.slice(0, en).map(f).filter(x => x !== undefined) : undefined);
const grup = alanlar => (v, eski) => (v && typeof v === 'object' ? temizle(v, eski, alanlar) : undefined);

function temizle(p, eski, alanlar) {
  const o = { ...eski };
  for (const k of Object.keys(alanlar)) if (Object.hasOwn(p, k)) { const d = alanlar[k](p[k], eski[k]); if (d !== undefined) o[k] = d; }
  return o;
}
const ALANLAR = {
  petAdi: dolu(24), kullaniciAdi: metin(40), kisilik: sec('neseli', 'sakin', 'bilge', 'haylaz', 'ciddi', 'tsundere'),
  gorunum: (v, eski) => {
    if (!v || typeof v !== 'object') return undefined;
    const o = { ...eski };
    for (const k of Object.keys(eski)) {
      if (k === 'resim' || !Object.hasOwn(v, k)) continue; // resim yalnızca resim seçme düğmesiyle değişir
      if (k === 'boyut') o.boyut = sayi(.6, 1.6)(v.boyut) ?? eski.boyut;
      else if (PARTS[k]) { if (Object.hasOwn(PARTS[k].sec, v[k])) o[k] = v[k]; }
      else if (/^#[0-9a-f]{3,8}$/i.test(eski[k])) { if (/^#[0-9a-f]{6}$/i.test(v[k])) o[k] = v[k]; }
      else if (typeof v[k] === typeof eski[k]) o[k] = typeof v[k] === 'string' ? v[k].slice(0, 40) : v[k];
    }
    return o;
  },
  ses: grup({ konussun: bool, motor: sec('windows', 'gemini'), windowsSesi: metin(200), geminiSesi: v => (/^[A-Za-z]{2,30}$/.test(v) ? v : undefined), hiz: sayi(.5, 2), ton: sayi(0, 2), surekliSohbet: bool, adiyla: bool, kapaliMikler: liste(12, dolu(120)) }),
  canlilik: grup({ istekler: sec('kapali', 'az', 'normal', 'cok'), gezinsin: bool, animasyonHizi: sayi(.5, 2), istekleriSeslendir: bool }),
  animasyonlar: liste(40, a => { const ad = dolu(40)(a?.ad), adimlar = liste(12, x => (Object.hasOwn(MOVES, x) ? x : undefined))(a?.adimlar); return ad && adimlar?.length ? { ad, adimlar } : undefined; }),
  izin: sec('dikkatli', 'normal', 'serbest'), ekran: sec('kapali', 'sor', 'acik'), ekranAlan: sec('tum', 'pencere'), gizlilik: bool,
  gizliPencereler: liste(100, v => { const m = dolu(60)(v); return m && m.length > 1 ? m : undefined; }), // tek harf her pencereyi gizlerdi
  asistan: grup({ sehir: v => metin(60)(v)?.trim(), sabah: bool, mola: sec(0, 30, 45, 60, 90), rutinler: liste(20, r => { const ad = dolu(40)(r?.ad), hedefler = liste(8, dolu(200))(r?.hedefler); return ad && hedefler?.length ? { ad, hedefler } : undefined; }) }),
  dusukSistem: bool, bilgisayarlaAcil: bool,
};
// Yalnızca gönderilen ve geçerli olan alanları döndürür.
function ayarDenetle(p, eski) {
  const t = temizle(p && typeof p === 'object' ? p : {}, eski, ALANLAR);
  return Object.fromEntries(Object.keys(ALANLAR).filter(k => p && Object.hasOwn(p, k)).map(k => [k, t[k]]));
}
module.exports = { ayarDenetle };
