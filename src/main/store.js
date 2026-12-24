// Tüm veriler kullanıcının bilgisayarında, tek klasörde durur.
const fs = require('fs');
const { randomUUID } = require('crypto');
const path = require('path');
const { normalize } = require('../shared/moves');
const { preset } = require('../shared/looks');
const { ilerlet, TEKRAR } = require('./ekler');

const kimlik = () => randomUUID().slice(0, 13);

const DEFAULTS = {
  ayarlar: {
    petAdi: 'Pati', kullaniciAdi: '', kisilik: 'neseli',
    gorunum: { ...preset('kedi'), boyut: 1, resim: '' },
    ses: { konussun: true, motor: 'windows', windowsSesi: '', geminiSesi: 'Puck', hiz: 1.05, ton: 1.25, surekliSohbet: false, adiyla: true, kapaliMikler: [] },
    seslenme: { ad: 'Pati', duyulan: ['fatih', 'batı'] }, // tanıyıcının bu ad yerine duyduğu sözler
    canlilik: { istekler: 'normal', gezinsin: true, animasyonHizi: 1, istekleriSeslendir: false },
    animasyonlar: [{ ad: 'Zafer dansı', adimlar: ['zipla', 'don', 'dans'] }],
    izin: 'normal', ekran: 'sor', ekranAlan: 'tum', gizlilik: false,
    gizliPencereler: ['banka', 'bank', 'bitwarden', '1password', 'keepass', 'lastpass', 'dashlane', 'şifre', 'parola', 'password', 'binance', 'btcturk', 'paribu', 'cüzdan', 'wallet', 'gizli sekme', 'gizli gözatma', 'inprivate', 'incognito', 'private browsing', 'e-devlet', 'türkiye.gov.tr', 'e-nabız'],
    asistan: { sehir: '', sabah: true, mola: 0, rutinler: [] },
    dusukSistem: true, bilgisayarlaAcil: false, anahtarSifreli: '', karsilandi: false,
  },
  profil: { bilgiler: [] },
  pet: { xp: 0, tokluk: 80, enerji: 90, ilgi: 70, merak: 40, sonTik: 0, sorulan: [], dogum: 0, sonBrif: '' },
  beceriler: [],
  hatirlaticilar: [],
  yapilacaklar: [],
  ogrenme: { son: 0, reddedilen: [] },
};

const README = `PetPi veri klasörü
==================
ayarlar.json          Karakter, ses ve izin ayarların (API anahtarı şifreli durur)
profil.json           Petinin senin hakkında öğrendikleri
pet.json              Gelişimi ve ihtiyaçları
beceriler.json        Öğrendiği iş tarifleri
hatirlaticilar.json   Kurduğun hatırlatıcılar
notlar.md             Aldırdığın notlar
yapilacaklar.json     Yapılacaklar listen
ogrenme.json          Öğrenme modunun son çalışması ve yanlış bulduğun tahminler
islemler.jsonl        Petinin senin için yaptığı son işlerin günlüğü
dosyalar/             Petinin senin için oluşturduğu dosyalar
sohbetler/            Aylık sohbet geçmişi
yedekler/             Her güncellemeden önce alınan son 3 yedek
veri-seti/            Kendi öğrenme veri seti: ornekler.jsonl (soru, cevap, kullandığı araçlar, puan)
veri-seti/rehberler/  Öğrenme modunda indirdiği program rehberleri

Bu klasörü silersen petin her şeyi unutur. Yedeklemek için klasörü kopyalaman yeterli.
`;

const clone = o => JSON.parse(JSON.stringify(o));
function merge(def, val) {
  if (Array.isArray(def) || def === null || typeof def !== 'object') return val === undefined || typeof val !== typeof def ? def : val;
  const out = {};
  for (const k of Object.keys(def)) out[k] = merge(def[k], val && typeof val === 'object' ? val[k] : undefined);
  return out;
}

// Türkçe eklere dayanıklı kaba kök: ilk 5 harf
const tokens = t => normalize(t).split(' ').filter(w => w.length > 1).map(w => w.slice(0, 5));

class Store {
  constructor(dir) {
    this.dir = dir;
    for (const d of ['', 'sohbetler', 'veri-seti', 'dosyalar']) fs.mkdirSync(path.join(dir, d), { recursive: true });
    fs.writeFileSync(path.join(dir, 'OKU-BENI.txt'), README);
    for (const k of Object.keys(DEFAULTS)) this[k] = this.#load(k);
    this.ornekler = this.#loadExamples();
    this.timers = {};
    this.hatirlaticilar = this.hatirlaticilar.filter(h => h && Number.isFinite(h.zaman));
    this.islemler = this.#loadActions();
  }
  #load(name) {
    const f = path.join(this.dir, name + '.json');
    if (!fs.existsSync(f)) return clone(DEFAULTS[name]);
    try {
      const v = JSON.parse(fs.readFileSync(f, 'utf8'));
      return Array.isArray(DEFAULTS[name]) ? (Array.isArray(v) ? v : []) : merge(clone(DEFAULTS[name]), v);
    } catch {
      fs.renameSync(f, f + '.bozuk-' + Date.now()); // veriyi kaybetme, kenara koy
      return clone(DEFAULTS[name]);
    }
  }
  save(name) { clearTimeout(this.timers[name]); this.timers[name] = setTimeout(() => this.#write(name), 400); }
  #write(name) {
    delete this.timers[name];
    const f = path.join(this.dir, name + '.json');
    fs.writeFileSync(f + '.tmp', JSON.stringify(this[name], null, 2));
    fs.renameSync(f + '.tmp', f);
  }
  flush() { for (const k of Object.keys(this.timers)) { clearTimeout(this.timers[k]); this.#write(k); } }
  updateSettings(patch) { this.ayarlar = merge(this.ayarlar, { ...this.ayarlar, ...patch }); this.save('ayarlar'); }

  // --- Veri seti ---
  get exampleFile() { return path.join(this.dir, 'veri-seti', 'ornekler.jsonl'); }
  #loadExamples() {
    if (!fs.existsSync(this.exampleFile)) return [];
    const byId = new Map();
    for (const l of fs.readFileSync(this.exampleFile, 'utf8').split('\n')) {
      if (!l) continue;
      try { const o = JSON.parse(l); byId.set(o.id, { ...byId.get(o.id), ...o }); } catch { /* yarım kalmış satır */ }
    }
    return [...byId.values()].filter(o => o.soru).slice(-1500); // düşük bellek için üst sınır
  }
  // dis: cevap bir sayfadan, dosyadan ya da ekrandan geldiyse doğru. Böyle cevaplar sonraki konuşmalara örnek yapılmaz.
  addExample(soru, cevap, araclar, dis) {
    const o = { id: kimlik(), zaman: new Date().toISOString(), soru, cevap, araclar, puan: 0, ...(dis ? { dis: true } : {}) };
    this.ornekler.push(o);
    if (this.ornekler.length > 1500) this.ornekler.shift();
    fs.appendFileSync(this.exampleFile, JSON.stringify(o) + '\n');
    return o.id;
  }
  rateExample(id, puan) {
    const o = this.ornekler.find(x => x.id === id);
    if (!o) return;
    o.puan = puan;
    fs.appendFileSync(this.exampleFile, JSON.stringify({ id, puan }) + '\n');
  }
  logChat(kim, metin) {
    const t = new Date();
    const f = path.join(this.dir, 'sohbetler', `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}.jsonl`);
    fs.appendFileSync(f, JSON.stringify({ zaman: t.toISOString(), kim, metin }) + '\n');
  }
  // Kelime benzerliği (IDF ağırlıklı kosinüs). Model indirmez, eski bilgisayarda da anında çalışır.
  similar(query, items, textOf, limit, min = 0.18) {
    const q = new Set(tokens(query));
    if (!q.size) return [];
    const docs = items.map(i => new Set(tokens(textOf(i))));
    const df = new Map();
    for (const d of docs) for (const w of d) df.set(w, (df.get(w) || 0) + 1);
    const idf = w => Math.log(1 + items.length / (df.get(w) || 0.5));
    const norm = set => Math.sqrt([...set].reduce((a, w) => a + idf(w) ** 2, 0)) || 1;
    const qn = norm(q);
    return items.map((item, i) => {
      let dot = 0;
      for (const w of q) if (docs[i].has(w)) dot += idf(w) ** 2;
      return { item, puan: dot / (qn * norm(docs[i])) };
    }).filter(r => r.puan >= min).sort((a, b) => b.puan - a.puan).slice(0, limit);
  }

  // --- Hafıza ---
  addFact(metin, kaynak = 'sohbet') {
    metin = String(metin || '').trim().slice(0, 300);
    if (!metin || this.profil.bilgiler.some(b => normalize(b.metin) === normalize(metin))) return false;
    this.profil.bilgiler.push({ id: kimlik(), metin, kaynak, zaman: new Date().toISOString() });
    this.save('profil');
    return true;
  }
  removeFact(id) {
    const b = this.profil.bilgiler.find(x => x.id === id);
    if (b?.kaynak === 'öğrenme modu') { this.ogrenme.reddedilen = [...this.ogrenme.reddedilen, b.metin].slice(-100); this.save('ogrenme'); } // yanlış tahmin bir daha yapılmaz
    this.profil.bilgiler = this.profil.bilgiler.filter(b => b.id !== id); this.save('profil');
  }
  addSkill(ad, tetikleyici, adimlar) {
    const s = { ad: String(ad).slice(0, 80), tetikleyici: String(tetikleyici).slice(0, 200), adimlar: String(adimlar).slice(0, 1500), zaman: new Date().toISOString() };
    const i = this.beceriler.findIndex(b => normalize(b.ad) === normalize(s.ad));
    if (i >= 0) this.beceriler[i] = s; else this.beceriler.push(s);
    this.save('beceriler');
  }
  removeSkill(ad) { this.beceriler = this.beceriler.filter(b => b.ad !== ad); this.save('beceriler'); }
  addNote(metin) { fs.appendFileSync(path.join(this.dir, 'notlar.md'), `- ${new Date().toLocaleString('tr-TR')}: ${metin}\n`); }
  addReminder(metin, zaman, tekrar) {
    const h = { id: kimlik(), metin: String(metin || 'Hatırlatma').trim().slice(0, 300), zaman, ...(Object.hasOwn(TEKRAR, tekrar || '') ? { tekrar } : {}) };
    this.hatirlaticilar.push(h); this.hatirlaticilar.sort((a, b) => a.zaman - b.zaman); this.save('hatirlaticilar');
    return h;
  }
  removeReminder(id) { const n = this.hatirlaticilar.length; this.hatirlaticilar = this.hatirlaticilar.filter(h => h.id !== id); this.save('hatirlaticilar'); return this.hatirlaticilar.length < n; }
  dueReminders(now = Date.now()) {
    const due = this.hatirlaticilar.filter(h => h.zaman <= now);
    if (due.length) {
      this.hatirlaticilar = [...this.hatirlaticilar.filter(h => h.zaman > now), ...due.filter(h => h.tekrar).map(h => ({ ...h, zaman: ilerlet(h.zaman, h.tekrar, now) }))].sort((a, b) => a.zaman - b.zaman);
      this.save('hatirlaticilar');
    }
    return due;
  }
  addTodo(metin) {
    metin = String(metin || '').trim().slice(0, 200);
    if (!metin) throw new Error('Eklenecek iş boş.');
    if (this.yapilacaklar.some(t => !t.bitti && normalize(t.metin) === normalize(metin))) return;
    this.yapilacaklar = [...this.yapilacaklar, { id: kimlik(), metin, bitti: false }].slice(-300); this.save('yapilacaklar');
  }
  // Kimlikle ya da adıyla bulur; yarım söylenen ad yalnızca tek işe uyuyorsa geçerlidir.
  doneTodo(ne) {
    const n = normalize(ne), acik = this.yapilacaklar.filter(t => !t.bitti), yakin = n.length > 2 ? acik.filter(t => normalize(t.metin).includes(n)) : [];
    const t = acik.find(x => x.id === ne || normalize(x.metin) === n) || (yakin.length === 1 ? yakin[0] : null);
    if (t) { t.bitti = true; this.save('yapilacaklar'); }
    return t;
  }
  removeTodo(id) { this.yapilacaklar = this.yapilacaklar.filter(t => t.id !== id); this.save('yapilacaklar'); }

  // --- İşlem günlüğü: petin yaptığı her şey ---
  get actionFile() { return path.join(this.dir, 'islemler.jsonl'); }
  #loadActions() {
    let l = [];
    try { l = fs.readFileSync(this.actionFile, 'utf8').split('\n').filter(Boolean); } catch { return []; }
    if (l.length > 500) { l = l.slice(-500); fs.writeFileSync(this.actionFile, l.join('\n') + '\n'); }
    return l.map(x => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
  }
  logAction(arac, ozet, sonuc) {
    const o = { zaman: new Date().toISOString(), arac, ozet: String(ozet || '').slice(0, 160), sonuc };
    this.islemler.push(o); if (this.islemler.length > 500) this.islemler.shift();
    fs.appendFile(this.actionFile, JSON.stringify(o) + '\n', () => {});
  }
  clearActions() { this.islemler = []; fs.rmSync(this.actionFile, { force: true }); }
  // Öğrendiklerine dokunmadan sohbet geçmişini ve soru-cevap örneklerini siler.
  clearChats() {
    const d = path.join(this.dir, 'sohbetler');
    for (const f of fs.readdirSync(d)) if (f.endsWith('.jsonl')) fs.rmSync(path.join(d, f), { force: true });
    this.ornekler = []; fs.rmSync(this.exampleFile, { force: true });
  }
}
module.exports = { Store, DEFAULTS };
