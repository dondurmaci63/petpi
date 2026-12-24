// Öğrenme modu: sahte Gemini sunucusu ve sahte program listesiyle.
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { Ogrenme, ayikla, parcala, dosyaTurleri, ogrenmeYaz } = require('../src/main/ogren'), { Store } = require('../src/main/store'), { parse } = require('../src/main/local');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'petpi-'));
const PROG = ['Creality Print 5.1.6 (x64)', 'Creality Print', 'Binance', 'Bitwarden', 'Gizli Proje 2', 'Microsoft Visual C++ 2015 Redistributable (x64)', 'Blender 4.2'];

test('program listesi: hassas, gizli ve gereksiz adlar elenir', () => {
  const l = ayikla(PROG, ['gizli proje']);
  assert(l.includes('Creality Print')); assert(l.some(x => x.startsWith('Blender'))); assert.equal(l.filter(x => /creality/i.test(x)).length, 1);
  assert(!l.some(x => /binance|bitwarden|gizli|redistributable/i.test(x)), l.join());
});
test('klasörde yalnızca tür sayılır, dosya adı dönmez', async () => {
  const d = tmp(); fs.mkdirSync(path.join(d, 'binance')); fs.mkdirSync(path.join(d, 'alt'));
  fs.writeFileSync(path.join(d, 'gizli-isim.stl'), ''); fs.writeFileSync(path.join(d, 'alt', 'b.stl'), ''); fs.writeFileSync(path.join(d, 'binance', 'c.stl'), '');
  const s = await dosyaTurleri([d, path.join(d, 'yok')]); assert.deepEqual(s, { stl: 2 });
});
test('uzun metin parçalanır', () => { const p = parcala(('Bu bir cümledir ve biraz uzundur. '.repeat(100))); assert(p.length > 2 && p.every(x => x.length <= 1000)); });
test('sesle açılır, uygulama açma sanılmaz', () => {
  const a = { animasyonlar: [], asistan: { rutinler: [] } };
  for (const s of ['öğrenme modunu aç', 'Öğrenme modu', 'beni tanı', 'bilgisayarımı tara']) assert.equal(parse(s, a)?.tur, 'ogrenme', s);
  assert.deepEqual(parse('Blender rehberini öğren', a), { tur: 'ogrenme', ad: 'Blender' }); assert.equal(parse('blender aç', a).tur, 'uygulama');
});
test('tarar, çıkarım yapar, rehber indirir, cevapta kullanır, silineni unutur', async t => {
  const istek = []; let arama = true;
  const srv = http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }).on('end', () => {
    const j = JSON.parse(b), y = JSON.stringify(j); istek.push(y); let text = 'Tamam!', ek = {}, st = 200;
    if (y.includes('PROGRAMLAR:')) text = JSON.stringify({ cikarimlar: ['3D yazıcısı var (Creality Print kurulu)', '3D modelleme yapıyor (Blender kurulu)'], programlar: [{ ad: 'Creality Print', ne: '3D baskı dilimleyici', anahtar: ['baskı', 'katman', 'tabla'] }, { ad: 'Uydurma Program', ne: 'x', anahtar: [] }] });
    else if (y.includes('Türkçe rehber yaz')) { if (j.tools && !arama) st = 400; text = 'İlk katman yapışmıyorsa tablayı temizle ve tabla sıcaklığını 60 dereceye çıkar.\nNozul tıkanırsa sıcakken iğneyle aç.'; if (arama) ek = { groundingMetadata: { groundingChunks: [{ web: { title: 'wiki', uri: 'https://ornek.test/rehber' } }] } }; }
    r.writeHead(st, { 'Content-Type': 'application/json' }).end(JSON.stringify(st === 200 ? { candidates: [{ content: { role: 'model', parts: [{ text }] }, ...ek }] } : { error: { message: 'kapalı' } }));
  }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); t.after(() => { srv.closeAllConnections(); srv.close(); });
  process.env.PETPI_API = `http://127.0.0.1:${srv.address().port}`;
  const { Brain } = require('../src/main/brain'), { Life } = require('../src/main/life'), { Tools } = require('../src/main/tools');
  const kur = (kok, anahtar = 'a') => {
    const store = new Store(kok), life = new Life(store), adimlar = [], o = {}; store.updateSettings({ gizliPencereler: ['gizli proje'] });
    const tools = new Tools({ store, helper: { call: async () => ({}) }, confirm: async () => false, rehber: s => o.o.ara(s) });
    const brain = new Brain({ store, life, tools, getKey: () => anahtar, onStep() {} });
    o.o = brain.ogrenme = new Ogrenme({ store, brain, getKey: () => anahtar, tell: a => adimlar.push(a), programlar: async () => PROG, oku: async () => ({ metin: 'kısa', adres: 'x' }), ara: 0 });
    return { store, brain, tools, adimlar, o: o.o };
  };
  const kok = tmp(), k = kur(kok), r = await k.o.calis();
  assert(r.indirilen.includes('Creality Print')); assert(!r.indirilen.includes('Uydurma Program')); assert.equal(r.uyari, ''); assert.equal(k.adimlar.at(-1), ''); assert.match(ogrenmeYaz(r), /Creality Print/);
  assert(!/binance|bitwarden|gizli proje/i.test(istek.join()), 'hassas ad Google’a gitmemeli');
  assert(k.store.profil.bilgiler.some(b => b.kaynak === 'öğrenme modu' && /3D yazıcı/.test(b.metin)));
  // Rehber diskte durur; yeniden açılınca da bulunur
  const k2 = kur(kok); k.store.flush(); assert(k2.o.ara('ilk katman yapışmıyor').length); assert.equal(k2.o.ara('yarın hava nasıl').length, 0); assert.equal(k2.o.bul('Creality Print').internet, true);
  await k.brain.ask('ilk katman yapışmıyor ne yapayım', new AbortController().signal); assert.match(istek.at(-1), /tabla sıcaklığını 60/); assert(!JSON.stringify(JSON.parse(istek.at(-1)).systemInstruction).includes('tabla sıcaklığını'));
  const ctx = {}; assert((await k.tools._rehberde_ara({ soru: 'nozul tıkandı' }, ctx)).length); assert.equal(ctx.tainted, true);
  // Silinen tahmin yeniden yazılmaz, taze rehber yeniden inmez
  for (const b of [...k.store.profil.bilgiler]) k.store.removeFact(b.id);
  const r2 = await k.o.calis(); assert.equal(r2.yeni.length, 0, r2.yeni.join()); assert.deepEqual(r2.indirilen, []);
  // Arama kapalıysa bunu dürüstçe işaretler
  arama = false; assert.equal((await k.o.konuOgren('../../Krita')).internet, false); assert.equal(fs.readdirSync(kok).filter(f => /krita/i.test(f)).length, 0);
  assert.equal((await k.o.konuOgren('Blender')).internet, true, 'internetten inen rehber tahminle ezilmez');
  const ad = k.o.rehberler.at(-1).program; k.o.sil(ad); assert(!k.o.bul(ad)); assert(!kur(kok).o.bul(ad));
  // Durdurma, gizlilik ve anahtarsız kullanım
  k.o.programlar = s => new Promise((_, j) => s.addEventListener('abort', () => j(s.reason))); const is = k.o.calis(); await assert.rejects(k.o.calis(), /Zaten/); k.o.durdur(); await assert.rejects(is, e => e.name === 'AbortError'); assert.equal(k.o.is, null);
  // Tarama sürerken gizlilik açılırsa hiçbir şey gönderilmez
  const once = istek.length; k.o.programlar = async () => { k.store.updateSettings({ gizlilik: true }); return PROG; };
  await assert.rejects(k.o.calis(), e => e.name === 'AbortError'); assert.equal(istek.length, once);
  await assert.rejects(k.o.calis(), /Gizlilik/);
  const y = kur(tmp(), ''), n = istek.length, r3 = await y.o.calis(); assert(r3.yeni.length); assert(r3.uyari); assert.equal(istek.length, n);
});
test('gizli liste büyük I ile de çalışır, banka adları elenir', () => assert.deepEqual(ayikla(['Instagram', 'İş Bankası', 'Ziraat Bankası', 'Spotify'], ['instagram']), ['Spotify']));
test('silinen tahmin başka programla geri gelmez, 40 sınırı ve genel sözler', async () => {
  const store = new Store(tmp()), brain = { rehber: async ad => ({ metin: `${ad} derleme hatası verirse projeyi temizleyip yeniden derle.`, internet: true, kaynaklar: [] }), cikarim: async () => ({}), explain: e => e.message };
  let prog = ['Creality Print']; const o = new Ogrenme({ store, brain, getKey: () => 'a', programlar: async () => prog, ara: 0 });
  await o.calis(); store.removeFact(store.profil.bilgiler[0].id); prog = ['Ultimaker Cura']; assert.deepEqual((await o.calis()).yeni, []);
  await o.konuOgren('Visual Studio'); o.bul('Visual Studio'); assert.equal(o.ara('bir hata yaptım sanırım').length, 0); assert(o.ara('visual studio derleme hatası').length);
  for (let i = o.rehberler.length; i < 40; i++) await o.konuOgren(`Konu ${i}`);
  prog = ['Blender']; assert.deepEqual((await o.calis()).indirilen, []); assert.equal(fs.readdirSync(o.dir).length, 40);
});
test('bozuk sayfa metne çevrilirken uygulamayı dondurmaz', () => { const t = Date.now(); require('../src/main/web').toText('<head '.repeat(3e5)); assert(Date.now() - t < 1500); });
