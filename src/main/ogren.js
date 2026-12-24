// Öğrenme modu: bilgisayardaki programlardan kullanıcı hakkında çıkarım yapar, programların rehberini veri setine indirir.
// Belge, fotoğraf ve dosya içeriği okunmaz; klasörlerde yalnızca dosya türleri sayılır, dosya adı hiçbir yere yazılmaz.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { normalize } = require('../shared/moves');
const { BIN, sade } = require('./guvenlik');
const { readPage } = require('./web');

// Bu konudaki programlar ne Google'a gider ne de çıkarımda kullanılır.
const HASSAS = /binance|btcturk|paribu|bybit|okx|kucoin|coinbase|kraken|metamask|ledger|trezor|exodus|electrum|cüzdan|wallet|kripto|crypto|bank|borsa|metatrader|tradingview|bitwarden|password|keepass|lastpass|dashlane|nordpass|parola|şifre|authenticator|\bvpn\b|tor browser|e-?devlet|e-?imza|akıllı kart|e-?nabız|sağlık|health|medical|hasta|hamile|regl|period|diyabet|tinder|bumble|grindr|dating|kuran|quran|namaz|ezan|bible|incil|casino|\bbet\b|bahis|poker|torrent|parental|ebeveyn/iu;
const GURULTU = /redistribut|runtime|\bdriver|sürücü|update|güncelle|\bsdk\b|\.net\b|visual c\+\+|uninstall|kaldır|\bhelp\b|yardım|readme|web ?site|release notes|documentation|webview|language pack|dil paketi|\bservice\b|manifest|bonjour|prerequisite|^kb\d|petpi|hizmet şartları|sihirbaz|troubleshoot|odbc|administrative|yönetimsel/iu;
const TURLER = new Set('stl obj 3mf gcode blend fbx f3d step dwg dxf skp psd ai fig kra clip svg cr2 nef arw flp als mid wav mp3 prproj aep drp mp4 mkv py js ts java cs cpp ino html ipynb unity uasset sb3 xlsx docx pptx pdf epub'.split(' '));

// Anahtarsız da çalışan temel çıkarımlar: [program, bilgi, petin aklında tutacağı sözler]
const KURALLAR = [
  [/creality|\bcura\b|prusaslicer|orcaslicer|bambu studio|anycubic|chitubox|lychee slicer|elegoo|flashprint/i, '3D yazıcısı var', '3d yazıcı baskı filament dilimleme katman nozul tabla'],
  [/blender|3ds max|cinema 4d|\bmaya\b|zbrush/i, '3D modelleme ile ilgileniyor', '3d model modelleme render'],
  [/fusion 360|autodesk fusion|solidworks|autocad|freecad|sketchup|tinkercad/i, 'Teknik çizim ve tasarım yapıyor', 'çizim tasarım parça ölçü'],
  [/photoshop|illustrator|\bgimp\b|affinity|coreldraw|figma|krita|clip studio/i, 'Grafik tasarım ya da çizimle ilgileniyor', 'resim fotoğraf katman çizim tasarım'],
  [/premiere|davinci resolve|after effects|capcut|filmora|vegas pro/i, 'Video düzenliyor', 'video kurgu montaj efekt'],
  [/obs studio|streamlabs/i, 'Yayın ya da ekran kaydı yapıyor', 'yayın kayıt sahne mikrofon'],
  [/fl studio|ableton|audacity|cubase|reaper|studio one/i, 'Müzik ya da ses düzenlemeyle ilgileniyor', 'müzik ses kayıt beat'],
  [/visual studio|intellij|pycharm|webstorm|android studio|eclipse ide|sublime text|github desktop/i, 'Yazılım geliştiriyor', 'kod proje hata derleme'],
  [/arduino|platformio|fritzing|kicad/i, 'Elektronik projeler yapıyor', 'kart devre sensör kod'],
  [/unity hub|unreal engine|epic games launcher.*unreal|godot|roblox studio/i, 'Oyun geliştirmeyle ilgileniyor', 'oyun sahne karakter kod'],
  [/^steam$|epic games|riot client|valorant|league of legends|ubisoft|battle\.net|ea app|minecraft|roblox player/i, 'Bilgisayarında oyun oynuyor', 'oyun fps gecikme'],
  [/spotify|deezer|apple music/i, 'Müzik dinlemeyi seviyor', 'müzik şarkı çalma listesi'],
];

const komut = `[Console]::OutputEncoding=[Text.Encoding]::UTF8; $ErrorActionPreference='SilentlyContinue'
$b=@(Get-StartApps | ForEach-Object { [string]$_.Name })
$y='Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
$k=@(Get-ItemProperty "HKLM:\\$y","HKCU:\\$y",'HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' | Where-Object { $_.DisplayName -and -not $_.SystemComponent -and -not $_.ParentKeyName } | ForEach-Object { [string]$_.DisplayName })
ConvertTo-Json -Compress -InputObject @($b+$k)`;
function kuruluProgramlar(signal) {
  if (process.platform !== 'win32') return Promise.reject(new Error('Tarama yalnızca Windows üzerinde çalışır.'));
  return new Promise((res, rej) => {
    const p = execFile(BIN.powershell, ['-NoProfile', '-NonInteractive', '-Command', komut], { windowsHide: true, timeout: 60000, maxBuffer: 4e6, signal }, (e, o) => { if (e) return rej(e); try { res([JSON.parse(o)].flat().map(String)); } catch { rej(new Error('Program listesi okunamadı.')); } });
    try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* öncelik düşmezse de çalışır */ }
  });
}
// "Creality Print 5.1.6 (x64)" -> "Creality Print"; gereksiz ve hassas adlar elenir
function ayikla(adlar, gizli = []) {
  const g = gizli.map(x => sade(x).trim()).filter(x => x.length > 1), cikti = new Map();
  for (const ham of adlar) {
    const kucuk = ham.toLocaleLowerCase('tr');
    if (HASSAS.test(ham) || HASSAS.test(kucuk) || GURULTU.test(ham) || g.some(x => sade(ham).includes(x))) continue;
    const ad = ham.replace(/[\r\n"<>]+/g, ' ').replace(/\((x64|x86|64-bit|32-bit|user|[a-z]{2}-[a-z]{2}|[\d.]+)[^)]*\)/gi, '').replace(/\b(version|sürüm)\b.*$/iu, '').replace(/\s+v?\d+(\.\d+)+.*$/i, '').replace(/[\s-]+$/, '').trim().slice(0, 60);
    const k = normalize(ad); if (k.length > 1 && !cikti.has(k)) cikti.set(k, ad);
  }
  return [...cikti.values()].slice(0, 250);
}
async function dosyaTurleri(klasorler, signal, enCok = 6000) {
  const say = {}; let n = 0;
  const kuyruk = klasorler.map(k => [k, 0]);
  while (kuyruk.length && n < enCok) {
    signal?.throwIfAborted();
    const [k, derin] = kuyruk.shift(); let d;
    try { d = await fs.promises.opendir(k); } catch { continue; }
    try {
      for await (const e of d) {
        if (++n >= enCok) break;
        if (n % 300 === 0) { signal?.throwIfAborted(); await new Promise(r => setTimeout(r, 15)); } // eski disk nefes alsın
        if (e.isDirectory()) { if (derin < 3 && !/^[.$]|^node_modules$/.test(e.name) && !HASSAS.test(e.name)) kuyruk.push([path.join(k, e.name), derin + 1]); continue; }
        const u = path.extname(e.name).slice(1).toLowerCase(); if (TURLER.has(u)) say[u] = (say[u] || 0) + 1;
      }
    } catch (e) { if (signal?.aborted) throw e; }
  }
  return say;
}

const BOS = new Set('nasıl neden niye niçin nedir hangi bana benim beni sana bunu şunu için gibi bir ve ile ya da mi mı mu mü ne var yok olur oldu oluyor eder ederim yapar yapılır yaparım yapabilirim lazım gerek gerekiyor misin mısın çok daha en ama program programı programında uygulama uygulaması uygulamasında'.split(' ').map(w => normalize(w)));
const kokler = t => normalize(t).split(' ').filter(w => w.length > 1 && !BOS.has(w)).map(w => w.slice(0, 5));
function parcala(metin, boy = 900) {
  const cikti = []; let p = '';
  for (const s of metin.split(/\n+|(?<=[.!?])\s+(?=\p{Lu})/u).map(x => x.trim()).filter(x => x.length > 2)) {
    if (p && p.length + s.length > boy) { cikti.push(p); p = ''; }
    p += (p ? '\n' : '') + s.slice(0, boy);
  }
  if (p.length > 40 || (p && !cikti.length)) cikti.push(p);
  return cikti;
}
const turkce = t => (t.slice(0, 6000).match(/ (ve|bir|için|ile|bu|olarak|daha) /g) || []).length > 12;
const KONULAR = [
  'ilk kurulum, ana ekran ve en çok yapılan işler. Menü ve düğme adlarını vererek adım adım anlat',
  'en sık yaşanan sorunlar, nedenleri ve adım adım çözümleri',
  'önemli ayarlar, önerilen değerler, kısayollar ve püf noktaları',
];
const GUN = 86400e3;
const ozu = t => normalize(String(t).replace(/\s*\([^)]*\)\s*$/, '')); // “3D yazıcısı var (Cura kurulu)” -> “3d yazıcısı var”

class Ogrenme {
  constructor({ store, brain, getKey, klasorler = () => [], tell = () => {}, programlar = kuruluProgramlar, oku = readPage, ara = 4000 }) {
    Object.assign(this, { store, brain, getKey, klasorler, tell, programlar, oku, aralik: ara });
    this.dir = path.join(store.dir, 'veri-seti', 'rehberler'); this.is = null; this.adim = ''; this._r = null;
  }
  // --- Rehberler ---
  get rehberler() {
    if (this._r) return this._r;
    fs.mkdirSync(this.dir, { recursive: true }); this._r = [];
    for (const f of fs.readdirSync(this.dir).filter(f => f.endsWith('.json')).slice(0, 40)) {
      try { const r = JSON.parse(fs.readFileSync(path.join(this.dir, f), 'utf8')); if (r.program && Array.isArray(r.parcalar)) this._r.push(this.#hazirla({ ...r, dosya: f })); } catch { /* bozuk rehber yeniden indirilir */ }
    }
    return this._r;
  }
  #hazirla(r) { Object.defineProperty(r, 'kok', { value: r.parcalar.map(p => new Set(kokler(p.metin))) }); Object.defineProperty(r, 'adi', { value: new Set(kokler(r.program)) }); Object.defineProperty(r, 'soz', { value: new Set(kokler((r.anahtar || []).join(' '))) }); return r; }
  bul(ad) { return this.rehberler.find(r => normalize(r.program) === normalize(ad)); }
  sil(ad) { const r = this.bul(ad); if (!r) return; fs.rmSync(path.join(this.dir, r.dosya), { force: true }); this._r = this._r.filter(x => x !== r); }
  // Soruyla ilgili bölümler. Programdan söz ediliyorsa az, edilmiyorsa çok benzerlik ister.
  ara(soru, adet = 4) {
    const q = [...new Set(kokler(soru))]; if (!q.length || !this.rehberler.length) return [];
    const hepsi = this.rehberler.flatMap(r => r.parcalar.map((p, i) => ({ r, p, k: r.kok[i] })));
    const agir = q.map(w => Math.log(1 + hepsi.length / (hepsi.filter(x => x.k.has(w)).length || .5))), top = agir.reduce((a, b) => a + b, 0) || 1;
    return hepsi.map(({ r, p, k }) => {
      let s = 0, n = 0; q.forEach((w, i) => { if (k.has(w)) { s += agir[i]; n++; } });
      const anildi = q.some(w => r.adi.has(w)), konusu = q.some(w => r.soz.has(w)), puan = s / top;
      return { program: r.program, metin: p.metin, kaynak: p.url || '', puan: puan + (anildi ? .15 : 0), uygun: anildi ? n > 0 && puan >= .15 : n > 1 && puan >= (konusu ? .4 : .6) };
    }).filter(x => x.uygun).sort((a, b) => b.puan - a.puan).slice(0, adet).map(({ uygun, puan, ...x }) => x);
  }
  async rehberIndir({ ad, ne = '', anahtar = [] }, signal) {
    const parcalar = [], adresler = new Map(), eski = this.bul(ad); let internet = true;
    for (const [i, konu] of KONULAR.entries()) {
      this.#izin(signal); if (i && this.aralik) await bekle(this.aralik, signal); // ücretsiz dakikalık sınıra takılmasın
      const s = await this.brain.rehber(`${ad}${ne ? ` (${ne})` : ''}`, konu, signal);
      internet &&= s.internet; if (!internet && eski?.internet) return eski; // internetten inmiş rehberin üstüne tahmin yazılmaz
      for (const k of s.kaynaklar) if (k.url) adresler.set(k.url, k.baslik || '');
      for (const m of parcala(s.metin)) parcalar.push({ metin: m, url: s.kaynaklar[0]?.url || '' });
    }
    for (const url of [...adresler.keys()].slice(0, 4)) {
      this.#izin(signal);
      try { const s = await this.oku(url, signal, 30000); if (turkce(s.metin)) for (const m of parcala(s.metin).filter(m => m.length > 200).slice(0, 25)) parcalar.push({ metin: m, url: s.adres }); } catch (e) { if (signal?.aborted) throw e; }
    }
    if (!parcalar.length) throw new Error(`${ad} için rehber bulamadım.`);
    const dosya = eski?.dosya || `${(normalize(ad).replace(/[^\p{L}\d]+/gu, '-').slice(0, 40) || 'rehber')}-${Date.now().toString(36)}.json`;
    const r = this.#hazirla({ program: ad, ne, anahtar, internet, zaman: new Date().toISOString(), kaynaklar: [...adresler].slice(0, 12).map(([url, baslik]) => ({ url, baslik })), parcalar: parcalar.slice(0, 100), dosya });
    fs.mkdirSync(this.dir, { recursive: true });
    const f = path.join(this.dir, dosya); fs.writeFileSync(f + '.tmp', JSON.stringify(r, null, 1)); fs.renameSync(f + '.tmp', f);
    this._r = [...this.rehberler.filter(x => x !== eski), r]; return r;
  }

  // --- Öğrenme modu ---
  #de(adim) { this.adim = adim; this.tell(adim); }
  durdur() { this.is?.abort(); }
  #izin(signal) { if (this.store.ayarlar.gizlilik) this.durdur(); signal?.throwIfAborted(); }
  async #tek(isle) {
    if (this.is) throw new Error('Zaten öğreniyorum, bitmesini bekle.');
    if (this.store.ayarlar.gizlilik) throw new Error('Gizlilik modu açık. Önce onu kapatman gerekiyor.');
    const is = this.is = new AbortController();
    try { return await isle(is.signal); } finally { this.is = null; this.#de(''); }
  }
  konuOgren(ad) {
    ad = String(ad || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!normalize(ad)) return Promise.reject(new Error('Bir program ya da konu yaz.'));
    if (!this.getKey()) return Promise.reject(new Error('Rehber indirmem için Zekâ bölümüne ücretsiz anahtarını ekle.'));
    if (!this.bul(ad) && this.rehberler.length >= 40) return Promise.reject(new Error('En çok 40 rehber saklayabilirim. Önce birini sil.'));
    return this.#tek(async s => { this.#de(`${ad} rehberini indiriyorum`); return this.rehberIndir({ ad }, s); });
  }
  calis() {
    return this.#tek(async signal => {
      const { store } = this, o = store.ogrenme;
      this.#de('Programlarına bakıyorum');
      const liste = ayikla(await this.programlar(signal), store.ayarlar.gizliPencereler); this.#izin(signal);
      this.#de('Dosya türlerini sayıyorum');
      const turler = await dosyaTurleri(this.klasorler(), signal), yeni = [];
      const ekle = metin => { metin = String(metin || '').replace(/\s+/g, ' ').trim().slice(0, 120); const oz = ozu(metin); if (oz && !HASSAS.test(metin) && !o.reddedilen.some(x => ozu(x) === oz) && !store.profil.bilgiler.some(b => ozu(b.metin) === oz) && store.addFact(metin, 'öğrenme modu')) yeni.push(metin); };
      const aday = [];
      for (const [re, bilgi, soz] of KURALLAR) { const ad = liste.find(x => re.test(x)); if (ad) { ekle(`${bilgi} (${ad} kurulu)`); aday.push({ ad, ne: '', anahtar: soz.split(' ') }); } }
      let uyari = '';
      if (this.getKey()) {
        this.#izin(signal); this.#de('Seni tanımaya çalışıyorum');
        const bilinen = store.profil.bilgiler.slice(-60).map(b => b.metin);
        try {
          const j = await this.brain.cikarim({ liste, turler, bilinen, reddedilen: o.reddedilen }, signal);
          for (const c of (j.cikarimlar || []).slice(0, 10)) ekle(c);
          const secilen = (j.programlar || []).map(p => ({ ad: liste.find(x => normalize(x) === normalize(p.ad)), ne: String(p.ne || '').slice(0, 80), anahtar: (p.anahtar || []).slice(0, 12).map(x => String(x).slice(0, 30)) })).filter(p => p.ad);
          for (const p of secilen.reverse()) { const i = aday.findIndex(x => x.ad === p.ad); if (i >= 0) p.anahtar.push(...aday.splice(i, 1)[0].anahtar); aday.unshift(p); }
        } catch (e) { signal.throwIfAborted(); uyari = this.brain.explain(e); }
      } else uyari = 'Daha fazlasını anlamam ve rehber indirmem için Zekâ bölümüne ücretsiz anahtarını ekle.';
      o.son = Date.now(); store.save('ogrenme');
      const bayat = r => Date.now() - new Date(r.zaman) > 60 * GUN; let bos = 40 - this.rehberler.length;
      for (const r of this.rehberler) if (bayat(r) && !aday.some(p => normalize(p.ad) === normalize(r.program))) aday.push({ ad: r.program, ne: r.ne, anahtar: r.anahtar });
      const indirilen = [], alinacak = this.getKey() && !uyari ? aday.filter(p => { const r = this.bul(p.ad); return r ? bayat(r) : bos-- > 0; }).slice(0, 5) : [];
      for (const [i, p] of alinacak.entries()) {
        this.#de(`${p.ad} rehberini indiriyorum (${i + 1}/${alinacak.length})`);
        try { if (i && this.aralik) await bekle(this.aralik, signal); const eski = this.bul(p.ad); if (await this.rehberIndir(p, signal) !== eski) indirilen.push(p.ad); }
        catch (e) { signal.throwIfAborted(); uyari = this.brain.explain(e); if ([401, 403, 429].includes(e.status)) break; }
      }
      return { programSayisi: liste.length, yeni, indirilen, uyari };
    });
  }
}
function bekle(ms, signal) { return new Promise((r, j) => { signal?.throwIfAborted(); const t = setTimeout(r, ms); signal?.addEventListener('abort', () => { clearTimeout(t); j(signal.reason); }, { once: true }); }); }
function ogrenmeYaz({ yeni, indirilen, uyari }) {
  const p = [yeni.length ? `Bilgisayarına baktım, şunları tahmin ettim: ${yeni.slice(0, 3).join('. ')}.` : 'Bilgisayarına baktım, bildiklerime ekleyecek yeni bir şey çıkmadı.'];
  if (indirilen.length) p.push(`${indirilen.slice(0, 3).join(', ')} rehberini de çalıştım, sorabilirsin.`);
  if (uyari) p.push(uyari); else if (yeni.length) p.push('Yanlışım varsa Ayarlardaki Hafıza bölümünden sil.');
  return p.join(' ');
}
module.exports = { Ogrenme, ayikla, parcala, dosyaTurleri, ogrenmeYaz, kuruluProgramlar };
