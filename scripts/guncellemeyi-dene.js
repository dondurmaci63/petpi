// Gerçek Windows'ta kurulu sürümden bir sonrakine düğmeyle geçer ve verilerin değişmediğini doğrular.
// Yalnızca GitHub Actions'ta çalıştırılır: C:\Users\<ad>\PetPi içine deneme verisi yazar.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), assert = require('assert'), crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
if (!process.env.GITHUB_ACTIONS) throw new Error('Bu deneme yalnızca GitHub Actions içindir');
const bekle = ms => new Promise(r => setTimeout(r, ms)), YENI = process.argv[2], veri = path.join(os.homedir(), 'PetPi');
const ps = c => execFileSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).trim();
const exe = ps("(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'PetPi.lnk')).TargetPath");
const surum = () => { try { return ps(`(Get-Item '${exe}').VersionInfo.ProductVersion`).split('.').slice(0, 3).join('.'); } catch { return ''; } };
const acik = () => ps('@(Get-Process PetPi -ErrorAction SilentlyContinue).Count') !== '0';
const kapat = () => ps('Get-Process PetPi -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2');
async function sayfa() {
  for (let i = 0; i < 40; i++) {
    await bekle(1000);
    const l = await fetch('http://127.0.0.1:9333/json').then(r => r.json()).catch(() => []), p = l.find(x => x.url.includes('ayarlar.html'));
    if (!p) continue;
    const ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    return ifade => new Promise((r, j) => { ws.onmessage = e => { const m = JSON.parse(e.data); m.result?.exceptionDetails ? j(new Error(JSON.stringify(m.result))) : r(m.result?.result?.value); }; ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: ifade, awaitPromise: true, returnByValue: true } })); });
  }
  throw new Error('Ayar penceresi açılmadı');
}
const ac = () => { spawn(exe, ['--remote-debugging-port=9333'], { detached: true, stdio: 'ignore' }).unref(); return sayfa(); };
const DOSYA = ['notlar.md', 'karakter.png', 'profil.json', 'beceriler.json', 'hatirlaticilar.json', 'veri-seti/ornekler.jsonl', 'sohbetler/2026-01.jsonl'];
const ozet = kok => Object.fromEntries(DOSYA.map(f => [f, crypto.createHash('sha256').update(fs.readFileSync(path.join(kok, f))).digest('hex')]));

(async () => {
  kapat();
  const eski = surum(); console.log('kurulu:', eski, 'hedef:', YENI); assert.notEqual(eski, YENI);
  // Güncelleme adresini bu bilgisayardaki deneme sunucusuna çevir
  fs.writeFileSync(path.join(path.dirname(exe), 'resources', 'app-update.yml'), 'provider: generic\nurl: http://127.0.0.1:8099\nupdaterCacheDirName: petpi-updater\n');
  let bozuk = true;
  http.createServer((q, s) => {
    const f = path.join('dist-yeni', path.basename(decodeURIComponent(q.url.split('?')[0]))); if (!fs.existsSync(f)) return s.writeHead(404).end();
    const b = fs.readFileSync(f); if (bozuk && f.endsWith('.exe')) b[b.length >> 1] ^= 255;
    s.writeHead(200, { 'content-length': b.length }).end(b);
  }).listen(8099, '127.0.0.1');
  const yaz = (f, t) => { fs.mkdirSync(path.dirname(path.join(veri, f)), { recursive: true }); fs.writeFileSync(path.join(veri, f), t); };
  yaz('ayarlar.json', JSON.stringify({ petAdi: 'Şimşek', kullaniciAdi: 'Ömer', karsilandi: true, izin: 'dikkatli' }));
  yaz('profil.json', JSON.stringify({ bilgiler: [{ id: 'a1', metin: 'Kahveyi sütsüz sever', kaynak: 'sohbet', zaman: '2026-01-01T00:00:00Z' }] }));
  yaz('pet.json', JSON.stringify({ xp: 321 }));
  yaz('beceriler.json', JSON.stringify([{ ad: 'müzik aç', adimlar: 'Spotify aç' }])); yaz('hatirlaticilar.json', '[]');
  yaz('notlar.md', '- süt al\n'); yaz('sohbetler/2026-01.jsonl', '{"kim":"sen","metin":"merhaba"}\n'); yaz('veri-seti/ornekler.jsonl', '{"id":"x1","soru":"çay mı","cevap":"Kahve","puan":1}\n');
  fs.copyFileSync('build/icon.png', path.join(veri, 'karakter.png'));
  const once = ozet(veri), durum = path.join(process.env.APPDATA, 'petpi', 'Local State');
  let js = await ac();
  const anahtar = JSON.parse(fs.readFileSync(durum, 'utf8')).os_crypt?.encrypted_key; assert(anahtar, 'şifreleme anahtarı yok');
  // 1) Bozuk indirme: kurulmamalı, uygulama açık kalmalı
  const hata = await js("petpi.cagir('guncelle').then(() => '', e => e.message)"); assert.match(hata, /indiremedim/); await bekle(3000);
  assert.equal(surum(), eski); assert(acik()); assert.deepEqual(ozet(veri), once); console.log('bozuk indirme reddedildi');
  // 2) Düğmeye bas
  bozuk = false; console.log('düğme:', await js("document.querySelector('#guncelle').textContent"));
  js("document.querySelector('#guncelle').click()").catch(() => {});
  for (let i = 0; surum() !== YENI; i++) { assert(i < 60, 'güncelleme kurulmadı'); await bekle(3000); }
  for (let i = 0; !acik(); i++) { assert(i < 20, 'uygulama yeniden açılmadı'); await bekle(3000); }
  await bekle(8000); console.log('yeni sürüm kuruldu ve açıldı:', surum()); kapat();
  // 3) Yeni sürüm eski verileri aynen görmeli
  assert.deepEqual(ozet(veri), once);
  assert.equal(JSON.parse(fs.readFileSync(durum, 'utf8')).os_crypt.encrypted_key, anahtar);
  const y = fs.readdirSync(path.join(veri, 'yedekler')); assert.equal(y.length, 1); assert.deepEqual(ozet(path.join(veri, 'yedekler', y[0])), once);
  js = await ac(); const d = await js("petpi.cagir('ayar-getir')");
  assert.equal(d.surum, YENI); assert.equal(d.ayarlar.petAdi, 'Şimşek'); assert.equal(d.ayarlar.kullaniciAdi, 'Ömer'); assert.equal(d.ayarlar.izin, 'dikkatli');
  assert.equal(d.bilgiler[0].metin, 'Kahveyi sütsüz sever'); assert.equal(d.beceriler.length, 1); assert.equal(d.ornekSayisi, 1); assert(d.durum.xp >= 321);
  kapat(); console.log('veriler aynen duruyor'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
