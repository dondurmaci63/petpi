// Küçük yardımcı özellikler: hesap, hava, zaman, oyun, bilgisayar durumu. Hepsi yapay zekâsız çalışır.
const os = require('os');
const fs = require('fs');

// --- Zaman ---
const TEKRAR = { gun: 'her gün', haftaici: 'hafta içi her gün', hafta: 'her hafta' };
// Yerel saatle ileri taşır; yaz saati değişse de aynı saatte çalar.
function ilerlet(zaman, tekrar, now = Date.now()) {
  const d = new Date(zaman), adim = tekrar === 'hafta' ? 7 : 1;
  for (let i = 0; i < 40000 && (d <= now || (tekrar === 'haftaici' && [0, 6].includes(d.getDay()))); i++) d.setDate(d.getDate() + adim);
  return d.getTime();
}
// "15:30" -> bir sonraki 15:30. tarih verilirse o gün.
function sonrakiSaat(saat, { tarih, tekrar, yarin, now = Date.now() } = {}) {
  const m = String(saat).trim().match(/^(\d{1,2})(?:[:.](\d{2}))?$/);
  if (!m || +m[1] > 23 || +(m[2] || 0) > 59) throw new Error('Saat 15:30 biçiminde olmalı.');
  const d = new Date(now);
  if (tarih) {
    const t = String(tarih).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!t) throw new Error('Tarih 2026-12-31 biçiminde olmalı.');
    d.setFullYear(+t[1], +t[2] - 1, +t[3]);
  } else if (yarin) d.setDate(d.getDate() + 1);
  d.setHours(+m[1], +(m[2] || 0), 0, 0);
  if (tekrar) return ilerlet(d.getTime(), tekrar, now);
  if (!tarih && d <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}
const saatYaz = z => new Date(z).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
function zamanYaz(h, now = Date.now()) {
  if (h.tekrar) return `${TEKRAR[h.tekrar]} ${saatYaz(h.zaman)}`;
  const gun = z => new Date(z).toDateString(), d = new Date(now); d.setDate(d.getDate() + 1);
  return (gun(h.zaman) === gun(now) ? 'bugün' : gun(h.zaman) === d.toDateString() ? 'yarın' : new Date(h.zaman).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })) + ' ' + saatYaz(h.zaman);
}

// --- Hesap makinesi: eval yok, yalnızca sayı ve dört işlem ---
function hesapla(text) {
  let s = ' ' + String(text).toLocaleLowerCase('tr').replace(/[?=]/g, ' ') + ' ';
  s = s.replace(/ (kaç eder|kaç yapar|kaçtır|kaç|eder|hesapla|sonucu ne|ne eder) /g, ' ').replace(/^ (hesapla|bana) /, ' ');
  s = s.replace(/(\d)\.(?=\d{3}(\D|$))/g, '$1').replace(/(\d),(\d)/g, '$1.$2');
  s = s.replace(/(\d[\d.]*)\s*['’]?\s*(?:[ns]?[iıuü]n)?\s+(?:yüzde\s*|%\s*)(\d[\d.]*)\s*['’]?\s*[sy]?[iıuü]?(?=\s)/g, '($1*$2/100)').replace(/(?:yüzde\s+|%\s*)(\d[\d.]*)/g, '($1/100)');
  s = s.replace(/ artı /g, '+').replace(/ eksi /g, '-').replace(/ (çarpı|kere|x) /g, '*').replace(/(\d)\s*x\s*(?=\d)/g, '$1*').replace(/[×·]/g, '*').replace(/ (bölü) /g, '/').replace(/÷/g, '/').replace(/\s+/g, '');
  if (s.length > 120 || !/^[\d.+\-*/()]+$/.test(s) || !/\d.*[+\-*/].*\d/.test(s)) return null;
  const tok = s.match(/\d+(?:\.\d+)?|\.\d+|[+\-*/()]/g);
  if (!tok || tok.join('') !== s) return null;
  let i = 0;
  const bad = () => { throw new Error('ifade'); };
  const atom = () => { const t = tok[i++]; if (t === '-') return -atom(); if (t === '(') { const v = sum(); if (tok[i++] !== ')') bad(); return v; } return /^[\d.]/.test(t || '') ? Number(t) : bad(); };
  const mul = () => { let v = atom(); while (tok[i] === '*' || tok[i] === '/') v = tok[i++] === '*' ? v * atom() : v / atom(); return v; };
  const sum = () => { let v = mul(); while (tok[i] === '+' || tok[i] === '-') v = tok[i++] === '+' ? v + mul() : v - mul(); return v; };
  try { const v = sum(); return i === tok.length ? v : null; } catch { return null; }
}
const sayiYaz = v => Number.isFinite(v) ? v.toLocaleString('tr-TR', { maximumFractionDigits: 6 }) : null;

// --- Hava durumu (Open-Meteo, anahtarsız) ---
const KOD = [[0, 'açık'], [2, 'parçalı bulutlu'], [3, 'kapalı'], [48, 'sisli'], [57, 'çiseli'], [67, 'yağmurlu'], [77, 'karlı'], [82, 'sağanak yağışlı'], [86, 'kar sağanaklı'], [99, 'gök gürültülü']];
const kod = k => KOD.find(([n]) => k <= n)?.[1] || 'değişken';
const yerler = new Map();
async function json(url, signal) {
  const r = await fetch(url, { signal: AbortSignal.any([AbortSignal.timeout(12000), ...(signal ? [signal] : [])]) });
  if (!r.ok) throw new Error('Hava durumu servisi cevap vermedi.');
  return r.json();
}
async function hava(sehir, gun, signal) {
  sehir = String(sehir || '').trim().slice(0, 60);
  if (!sehir) throw new Error('Hangi şehir olduğunu bilmiyorum. Ayarlardaki Asistan bölümüne şehrini yazabilirsin.');
  const k = sehir.toLocaleLowerCase('tr');
  let y = yerler.get(k);
  if (!y) {
    const j = await json('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: sehir, count: 1, language: 'tr', format: 'json' }), signal);
    y = j.results?.[0];
    if (!y) throw new Error(`"${sehir}" adında bir yer bulamadım.`);
    yerler.set(k, y);
  }
  const j = await json('https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({ latitude: y.latitude, longitude: y.longitude, current: 'temperature_2m,apparent_temperature,weather_code', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max', timezone: 'auto', forecast_days: 2 }), signal);
  const i = gun === 'yarin' ? 1 : 0, d = j.daily, r = Math.round;
  return { yer: y.name, gun: i ? 'yarın' : 'bugün', ...(i ? {} : { simdi: r(j.current.temperature_2m), hissedilen: r(j.current.apparent_temperature), durum: kod(j.current.weather_code) }), genel: kod(d.weather_code[i]), enYuksek: r(d.temperature_2m_max[i]), enDusuk: r(d.temperature_2m_min[i]), yagisIhtimali: d.precipitation_probability_max[i] };
}
function havaYaz(h) {
  const yagis = h.yagisIhtimali >= 40 ? ` Yağış ihtimali yüzde ${h.yagisIhtimali}, şemsiyeni unutma.` : '';
  return h.gun === 'yarın' ? `${h.yer} yarın ${h.genel}, en düşük ${h.enDusuk}, en yüksek ${h.enYuksek} derece.${yagis}` : `${h.yer} şu an ${h.simdi} derece ve ${h.durum}. Bugün en yüksek ${h.enYuksek} derece.${yagis}`;
}

// --- Bilgisayar durumu ---
async function durum(pil) {
  const gb = b => Math.round(b / 1073741824 * 10) / 10, sa = Math.floor(os.uptime() / 3600);
  const disk = await fs.promises.statfs(os.homedir()).catch(() => null);
  return { bellekToplamGB: gb(os.totalmem()), bellekBosGB: gb(os.freemem()), bellekDoluYuzde: Math.round((1 - os.freemem() / os.totalmem()) * 100), ...(disk ? { diskBosGB: gb(disk.bavail * disk.bsize), diskToplamGB: gb(disk.blocks * disk.bsize) } : {}), ...(pil ? { pilYuzde: pil.yuzde, sarjda: pil.sarj } : {}), acikSaat: sa };
}
const sy = n => String(n).replace('.', ',');
const durumYaz = d => `Belleğin yüzde ${d.bellekDoluYuzde} dolu.${d.diskBosGB !== undefined ? ` Diskte ${sy(d.diskBosGB)} gigabayt boş yer var.` : ''}${d.pilYuzde !== undefined ? ` Pil yüzde ${d.pilYuzde}${d.sarjda ? ', şarj oluyor' : ''}.` : ''}${d.acikSaat >= 72 ? ` Bilgisayar ${Math.floor(d.acikSaat / 24)} gündür açık, yeniden başlatmak iyi gelebilir.` : d.bellekDoluYuzde >= 88 ? ' Biraz sıkışık, kullanmadığın programları kapatabilirsin.' : ' Her şey yolunda.'}`;

// --- Oyunlar ---
const rast = n => Math.floor(Math.random() * n);
const EL = ['taş', 'kağıt', 'makas'];
function tkm(secim, el = rast(3)) {
  const s = EL.indexOf(secim), f = (s - el + 3) % 3;
  return { el: EL[el], sonuc: ['berabere', 'kazandin', 'kaybettin'][f] };
}

module.exports = { TEKRAR, ilerlet, sonrakiSaat, saatYaz, zamanYaz, hesapla, sayiYaz, hava, havaYaz, durum, durumYaz, rast, EL, tkm };
