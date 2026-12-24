// Gerçek anahtar gerekmeden, sahte bir Gemini sunucusuyla uçtan uca deneme.
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
test('beyin: araç kullanır, öğrenir, yedek modele geçer, durur', async t => {
  const istek = []; let cevapla;
  const srv = http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }).on('end', () => { const j = { model: q.url.match(/models\/([^:]+)/)[1], key: q.headers['x-goog-api-key'], ...JSON.parse(b) }; istek.push(j); const [st, c] = cevapla(j); if (st) r.writeHead(st, { 'Content-Type': 'application/json' }).end(JSON.stringify(c)); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); t.after(() => { srv.closeAllConnections(); srv.close(); });
  process.env.PETPI_API = `http://127.0.0.1:${srv.address().port}`;
  const { Brain, explain } = require('../src/main/brain'), { Store } = require('../src/main/store'), { Life } = require('../src/main/life'), { Tools } = require('../src/main/tools');
  const store = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'petpi-'))), life = new Life(store), adimlar = []; store.updateSettings({ ekran: 'acik' });
  const tools = new Tools({ store, helper: { call: async k => k === 'ekran' ? { jpeg: 'AAAA' } : { baslik: 'Ayarlar', ogeler: [] } }, confirm: async () => false, reward: f => store.addFact(f), hideFromCapture() {}, passThrough() {}, ownWindows: () => [], settingsWindow: () => null });
  const beyin = new Brain({ store, getKey: () => 'gizli', tools, life, onStep: a => adimlar.push(a) }), yanit = p => [200, { candidates: [{ content: { role: 'model', parts: p } }] }], sig = () => new AbortController().signal;
  let n = 0;
  cevapla = () => ++n === 1 ? [429, { error: { message: 'kota' } }] : n === 2 ? yanit([{ functionCall: { name: 'hatirla', args: { bilgi: 'Çayı şekersiz içer' } }, thoughtSignature: 'imza' }]) : n === 3 ? yanit([{ functionCall: { name: 'ekrana_bak' } }]) : n === 4 ? yanit([{ functionCall: { name: 'dosya_sil', args: { yol: 'x' } } }]) : yanit([{ text: 'düşünce', thought: true }, { text: 'Tamamdır!' }]);
  const r = await beyin.ask('çayı şekersiz içerim', sig());
  assert.equal(r.reply, 'Tamamdır!'); assert.deepEqual(adimlar, ['hatirla', 'ekrana_bak', 'dosya_sil']); assert.equal(store.profil.bilgiler[0].metin, 'Çayı şekersiz içer');
  assert.notEqual(istek[0].model, istek[1].model); assert.equal(istek[0].key, 'gizli');
  const son = istek.at(-1).contents; assert(son.some(c => c.parts.some(p => p.thoughtSignature === 'imza'))); assert(son.some(c => c.parts.some(p => p.inlineData))); assert.match(son.at(-1).parts[0].functionResponse.response.hata, /izin vermedi/);
  await beyin.ask('ne içerim', sig()); assert.match(JSON.stringify(istek.at(-1).systemInstruction), /Çayı şekersiz içer/); assert.equal(istek.at(-1).contents.length, 3);
  cevapla = () => yanit([{ text: '["Adı Ömer"]' }]); beyin.unlearned = ['a', 'b', 'c', 'd']; assert.equal(await beyin.reflect(), 1);
  cevapla = () => yanit([{ text: '[sessiz]' }]); assert.equal(await beyin.transcribe('AA', sig()), '');
  cevapla = () => yanit([{ inlineData: { mimeType: 'audio/L16;rate=24000', data: 'AAAA' } }]); assert.equal((await beyin.speak('a', 'Kore', sig())).data, 'AAAA');
  cevapla = () => [400, { error: { message: 'API key not valid' } }]; await assert.rejects(beyin.testKey('x'), e => /anahtarım/.test(explain(e)));
  cevapla = () => []; const c = new AbortController(); setTimeout(() => c.abort(), 50); await assert.rejects(beyin.ask('dur', c.signal), e => /durdum/.test(explain(e)));
});
