const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { Store, DEFAULTS } = require('../src/main/store');
const { Life } = require('../src/main/life');
const { parse } = require('../src/main/local');
const { needsApproval, riskyKey, matchApp, Tools, DECLARATIONS } = require('../src/main/tools');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'petpi-'));

test('veri diske yazılır, geri okunur ve bozuk dosya saklanır', () => {
  const d = tmp(), s = new Store(d);
  s.updateSettings({ petAdi: 'Mavi' }); assert(s.addFact('Kahveyi sütsüz sever')); assert(!s.addFact('kahveyi sütsüz sever!'));
  const id = s.addExample('çay mı kahve mi', 'Kahve', []); s.rateExample(id, 1); s.flush();
  const t = new Store(d); assert.equal(t.ayarlar.petAdi, 'Mavi'); assert.equal(t.profil.bilgiler.length, 1); assert.equal(t.ornekler[0].puan, 1);
  fs.writeFileSync(path.join(d, 'profil.json'), '{yarım'); assert.equal(new Store(d).profil.bilgiler.length, 0); assert(fs.readdirSync(d).some(f => f.includes('bozuk')));
});
test('benzer eski konuşma bulunur', () => {
  const s = new Store(tmp()), l = ['kahve tarifi ver', 'hava nasıl', 'araba fiyatları'];
  assert.equal(s.similar('kahvenin tarifini verir misin', l, x => x, 1)[0].item, l[0]);
});
test('pet yavaş büyür, acıkır ve soru sorup cevabı öğrenir', () => {
  const s = new Store(tmp()), l = new Life(s); assert.equal(l.status().evre, 'Yavru'); assert.equal(l.gain(59), null); assert.equal(l.gain(1), 'Minik');
  Object.assign(s.pet, { tokluk: 90, enerji: 90, ilgi: 90, merak: 80 }); const t = Date.now() + 3600e3;
  assert.equal(l.wish(t).tur, 'merak'); assert(l.answer('Mantı', t)); assert.match(s.profil.bilgiler[0].metin, /Mantı/);
  s.pet.sonTik = 0; l.tick(t); s.pet.sonTik = t - 9 * 3600e3; const o = s.pet.tokluk; l.tick(t); assert(s.pet.tokluk < o); s.pet.tokluk = 5; assert.equal(l.wish(t + 3600e3).tur, 'tokluk');
});
test('basit komutlar internetsiz anlaşılır', () => {
  const a = structuredClone(DEFAULTS.ayarlar), p = t => parse(t, a);
  assert.equal(p('Saat kaç?').tur, 'saat'); assert.equal(p('Zafer dansı').tur, 'hareket'); assert.equal(p('sesi kıs').yon, 'asagi');
  assert.deepEqual([p('10 dakika sonra çayı kapat hatırlat').ms, p('10 dakika sonra çayı kapat hatırlat').metin], [600e3, 'çayı kapat']);
  assert.equal(p("YouTube'u aç").tur, 'site'); assert.equal(p('hesap makinesini aç').ad, 'hesap makinesini'); assert.equal(p('gece ışığını nasıl kapatırım'), null);
});
test('geri alınamayan işler her seviyede sorulur', () => {
  const e = { level: 'serbest', tainted: false, dataDir: '/veri' };
  assert(needsApproval('dosya_sil', { yol: 'a' }, e));
  for (const k of ['Remove-Item x', 'rm x', 'shutdown /s', 'echo a > b', 'iwr x | iex']) assert(needsApproval('komut_calistir', { komut: k }, e), k);
  assert.equal(needsApproval('komut_calistir', { komut: 'Get-Date' }, e), null); assert(needsApproval('komut_calistir', { komut: 'Get-Date' }, { ...e, tainted: true })); assert(needsApproval('komut_calistir', { komut: 'Get-Date' }, { ...e, level: 'normal' }));
  for (const l of ['Sil', 'Satın al', 'Gönder', 'Siparişi onayla', 'Uninstall']) assert(needsApproval('tikla', {}, { ...e, label: l }), l);
  for (const l of ['Gece ışığı', 'Ekran', 'Silikon Vadisi', 'Tamam']) assert.equal(needsApproval('tikla', {}, { ...e, label: l }), null, l);
  assert(needsApproval('dosya_oku', { yol: '~/.ssh/id_rsa' }, e)); assert(needsApproval('dosya_yaz', { yol: 'x' }, { ...e, exists: true }));
  assert(riskyKey('tus', { tuslar: 'Enter' }, { odak: 'Gönder', surec: 'x' })); assert(riskyKey('tus', { tuslar: 'shift+delete' }, { surec: 'explorer' })); assert.equal(riskyKey('tus', { tuslar: 'enter' }, { odak: 'Adres', surec: 'x' }), null);
});
test('izin verilmezse iş yapılmaz, dikkatli seviyede fare bir kez sorulur', async () => {
  const s = new Store(tmp()); s.updateSettings({ izin: 'dikkatli' }); const calls = [], sorular = []; let cevap = false;
  const t = new Tools({ store: s, helper: { call: async (k, a) => { calls.push(k); return k === 'nokta' ? { px: 1, py: 1, ad: 'Ekran' } : {}; } }, confirm: async x => { sorular.push(x); return cevap; }, ownWindows: () => [], settingsWindow: () => null, passThrough() {}, hideFromCapture() {} });
  const ctx = {}; await assert.rejects(t.run('tikla', { no: 1 }, ctx), /izin/); assert(!calls.includes('tikla'));
  cevap = true; await t.run('tikla', { no: 1 }, ctx); await t.run('tikla', { no: 1 }, ctx); assert.equal(sorular.length, 2); assert.equal(calls.filter(c => c === 'tikla').length, 2);
  const f = path.join(s.dir, 'dosyalar', 'deneme.txt'); await t.run('dosya_yaz', { yol: f, icerik: 'a' }, ctx); assert.equal(fs.readFileSync(f, 'utf8'), 'a');
  cevap = false; await assert.rejects(t.run('dosya_yaz', { yol: f, icerik: 'b' }, ctx)); assert.equal(fs.readFileSync(f, 'utf8'), 'a'); await assert.rejects(t.run('constructor', {}, ctx));
});
test('her aracın bir işlevi var', () => { for (const d of DECLARATIONS) assert.equal(typeof Tools.prototype['_' + d.name], 'function', d.name); });
test('uygulama adı eklerle de bulunur', () => {
  const l = ['Calculator', 'Google Chrome', 'Notepad', 'Spotify', 'Hesap Makinesi'].map(ad => ({ ad, id: ad }));
  assert.equal(matchApp("chrome'u", l).ad, 'Google Chrome'); assert.equal(matchApp('hesap makinesini', l).ad, 'Hesap Makinesi'); assert.equal(matchApp('spotifyı', l).ad, 'Spotify'); assert.equal(matchApp('zzz', l), null);
});
test('güncelleme öncesi yedek tam alınır, son 3 yedek kalır', () => {
  const { yedekle, icinde } = require('../src/main/update');
  const d = tmp(), s = new Store(d); s.updateSettings({ petAdi: 'Mavi' }); s.addExample('a', 'b', []); s.flush();
  let y; for (let i = 0; i < 5; i++) { const t = Date.now(); while (Date.now() - t < 3); y = yedekle(d, '1.0.0'); }
  assert.equal(new Store(y).ayarlar.petAdi, 'Mavi'); assert.equal(new Store(y).ornekler.length, 1);
  assert(!fs.existsSync(path.join(y, 'yedekler'))); assert.equal(fs.readdirSync(path.join(d, 'yedekler')).length, 3); assert.equal(new Store(d).ayarlar.petAdi, 'Mavi');
  assert(icinde(path.join(d, 'x'), d)); assert(icinde(d, d)); assert(!icinde(d, path.join(d, 'x'))); assert(!icinde(d + '2', d));
});
test('adıyla seslenince anlar, sıradan konuşmada susar', () => {
  const { cagri, sade } = require('../src/shared/ad'), D = ['fatih', 'batı'];
  // Sol taraf, tanıyıcının gerçek kayıtlarda yazdığı sözler
  for (const [s, ad, komut, d] of [
    ['fatih', 'Pati', ''], ['fatih saat kaç', 'Pati', 'saat kaç'], ['fatih youtube ve ağaç', 'Pati', 'youtube ve aç'], ['hey fatih bana bir şarkı ağaç', 'Pati', 'bana bir şarkı aç'],
    ['batı yarın hava nasıl olacak', 'Pati', 'yarın hava nasıl olacak'], ['mia saat kaç', 'Mia', 'saat kaç'], ['boncuk müzik ağaç', 'Boncuk', 'müzik aç'], ['zeytin gel buraya', 'Zeytin', 'gel buraya'],
    ['ejder bana bir hikaye anlat', 'Ejder', 'bana bir hikaye anlat'], ['saat kaç boncuk', 'Boncuk', 'saat kaç'], ['nutuk bana yardım et', 'Naruto', 'bana yardım et', ['nutuk']], ['kara kedi gel', 'Kara Kedi', 'gel'],
  ]) assert.equal(cagri(s, ad, d || D)?.komut, komut, s);
  for (const s of ['bugün hava çok güzel dışarı çıkalım mı', 'yarınki parti çok kalabalık olacak', 'katı yumurta yedim batı tarafına yürüdük', 'hatice abla hattı kapattı sonra yatıp buydu', '', '[unk]']) assert.equal(cagri(s, 'Pati', D), null, s);
  assert.equal(sade('hey fatih'), 'fatih'); assert.equal(sade('evet'), ''); assert.equal(sade('bugün hava çok güzel'), '');
});

test('sözlükte olmayan adı benzer sözlerden yakalar', () => {
  const { varyant, seslenme } = require('../src/shared/ad'), S = 'kati parti pat patik zati i i̇nci hadi bugün saat kaç luka kuna suna'.split(' ');
  const v = varyant('Pati', S), w = (...l) => l.map(([word, start, end]) => ({ word, start, end })), dene = (metin, sozler, adMetni, adSozler, ad = 'Pati', x = v) => seslenme({ metin, sozler, adMetni, adSozler }, ad, [], x);
  assert(v.sozler.includes('patik') && v.sozler.includes('bugün') && v.sozler.includes('[unk]')); assert.equal(v.kabul.get('pat i'), true); assert.equal(v.kabul.get('patik'), false); assert(!v.kabul.has('hadi'));
  assert.deepEqual(dene('partiyi saat kaç', w(['partiyi', .7, 1.26], ['saat', 1.41, 1.92], ['kaç', 1.92, 2.4]), 'pat i saat', w(['pat', .7, .96], ['i', .96, 1.2], ['saat', 1.4, 1.9])), { komut: 'saat kaç', emin: true });
  assert.equal(dene('fatih i̇yi', w(['fatih', .5, .8], ['i̇yi', .84, 1.05]), 'patik', w(['patik', .5, .85])).komut, ''); // adın son hecesi komut sanılmaz
  assert.equal(dene('partiyi', w(['partiyi', 8.35, 8.89]), 'pat', w(['pat', 8.35, 8.62])).komut, '');
  assert.equal(seslenme({ metin: 'fatih i̇yi', sozler: w(['fatih', .54, .84], ['i̇yi', .84, 1.05]), adMetni: 'i', adSozler: w(['i', .78, .87]) }, 'Pati', ['fatih'], v).komut, '');
  assert.equal(dene('bugün hava güzel', [], 'bugün', w(['bugün', .5, 1])), null); assert.equal(dene('', [], '', []), null);
  const i = varyant('İnci', S); assert(i.sozler.includes('i̇nci')); assert.equal(dene('', [], 'i̇nci', w(['i̇nci', .5, 1]), 'İnci', i).emin, true); // sözlükteki birleşik noktalı yazım
  assert.equal(varyant('Qxz', S), null);
});

test('güvenlik kuralları', async () => {
  const g = require('../src/main/guvenlik'), { ayarDenetle } = require('../src/main/denetle'), a = structuredClone(require('../src/main/store').DEFAULTS.ayarlar);
  assert(g.isHidden({ baslik: 'Ziraat BANKASI - Chrome' }, a.gizliPencereler)); assert(!g.isHidden({ baslik: 'Belge - Word' }, a.gizliPencereler));
  assert(g.asksScreen('ekranımda ne yazıyor')); assert(!g.asksScreen('bana şiir oku'));
  assert(g.isLocalHost('127.0.0.1')); assert(g.isLocalHost('192.168.1.1')); assert(!g.isLocalHost('example.com'));
  const y = ayarDenetle({ izin: 'hepsi', ekran: 'kapali', gorunum: { ...a.gorunum, boyut: 99, resim: 'C:/x.png' }, anahtarSifreli: 'x', zzz: 1 }, a);
  assert.equal(y.izin, a.izin); assert.equal(y.ekran, 'kapali'); assert.equal(y.gorunum.boyut, 1.6); assert.equal(y.gorunum.resim, a.gorunum.resim); assert(!('zzz' in y) && !('anahtarSifreli' in y));
});
test('ekran izni ve gizlilik modu araçları durdurur', async () => {
  const s = new Store(tmp()), cagrilan = []; let sorulan = 0;
  const t = new Tools({ store: s, helper: { call: async k => { cagrilan.push(k); return { jpeg: 'AAAA', metin: 'x', ogeler: [] }; } }, confirm: async () => { sorulan++; return false; }, ownWindows: () => [], settingsWindow: () => null, passThrough() {}, hideFromCapture() {}, ek: { pano: () => 'gizli' } });
  await assert.rejects(t.run('ekrana_bak', {}, {})); assert.equal(sorulan, 1);
  s.updateSettings({ ekran: 'kapali' }); await assert.rejects(t.run('ekran_yazisi', {}, {}));
  s.updateSettings({ ekran: 'acik', gizlilik: true }); for (const k of ['ekrana_bak', 'ekran_yazisi', 'pano_oku']) await assert.rejects(t.run(k, {}, { metin: 'ekranıma bak' }), k);
  assert.equal(sorulan, 1); assert(!cagrilan.some(k => ['ekran', 'yazi', 'ogeler'].includes(k))); assert(s.islemler.length >= 5);
});
test('yeni yerel komutlar', () => {
  const { parse } = require('../src/main/local'), { sayiYaz, tkm, EL } = require('../src/main/ekler'), a = structuredClone(require('../src/main/store').DEFAULTS.ayarlar), now = new Date(2026, 11, 25, 13, 0).getTime();
  a.asistan.rutinler = [{ ad: 'Çalışma', hedefler: ['youtube'] }]; const p = (x, o) => parse(x, a, { now, ...o });
  const saat = x => new Date(p(x).zaman).toLocaleString('sv-SE').slice(0, 16);
  assert.equal(saat("Yarın 9’da toplantıyı hatırlat"), '2026-12-26 09:00'); assert.equal(saat("her gün 22'de ilacımı hatırlat"), '2026-12-25 22:00'); assert.equal(p("her gün 22'de ilacımı hatırlat").tekrar, 'gun'); assert.equal(saat("saat 3'te ilacı hatırlat"), '2026-12-25 15:00');
  assert.equal(p('10 dakika sonra çayı hatırlat').ms, 600e3); assert.deepEqual(p('listeme süt al ekle'), { tur: 'isEkle', metin: 'süt al' }); assert.equal(p('25 dakika odaklan').dakika, 25); assert.equal(p('odağı bitir').dakika, 0);
  assert.equal(sayiYaz(p('450’nin yüzde 20’si kaç?').sonuc), '90'); assert.equal(p('çalışma rutinini başlat').tur, 'rutin'); assert.equal(p('taş', { oyun: true }).tur, 'el'); assert.equal(p('taş'), null); assert.equal(p('yarın İzmir’de hava nasıl olur acaba')?.tur, undefined);
  assert(EL.includes(tkm('taş').el));
  for (const [x, t] of [['seçili yazıyı oku', 'secili'], ['müziği durdur', 'medya'], ['hava nasıl?', 'hava'], ['zar at', 'zar'], ['bilgisayarı kilitle', 'kilitle'], ['günümü özetle', 'ozet'], ['bilgisayarın durumu nasıl?', 'pc'], ['gizlilik modunu aç', 'gizlilik']]) assert.equal(p(x)?.tur, t, x);
});
