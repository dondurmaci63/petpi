// Kurulu uygulamaya sahte mikrofondan ses verir: adını duyunca cevap vermeli, sıradan konuşmada susmalı.
// Yalnızca GitHub Actions'ta çalıştırılır. Önce scripts/ornek-ses.py ses dosyalarını üretir.
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { spawn, execFileSync } = require('child_process');
if (!process.env.GITHUB_ACTIONS) throw new Error('Bu deneme yalnızca GitHub Actions içindir');
const bekle = ms => new Promise(r => setTimeout(r, ms)), veri = path.join(os.homedir(), 'PetPi'), sohbet = path.join(veri, 'sohbetler');
const ps = c => execFileSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).trim();
const exe = ps("(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'PetPi.lnk')).TargetPath");
const kapat = () => ps('Get-Process PetPi -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2');
const olc = () => JSON.parse(ps("$p = Get-Process PetPi; '{0},{1}' -f [int](($p | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB), [int](($p | Measure-Object CPU -Sum).Sum * 1000) | % { '[' + $_ + ']' }"));
const ac = wav => { const p = spawn(exe, ['--arka-planda', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + path.resolve(wav), '--enable-logging=stderr'], { stdio: ['ignore', 'ignore', 'pipe'] }); p.stderr.on('data', d => String(d).split('\n').filter(x => /dinleme:|tanıma:|mikrofon açılmadı|seslenme:/i.test(x)).forEach(x => console.log('  uygulama:', x.slice(0, 300)))); };
const kayit = () => (fs.existsSync(sohbet) ? fs.readdirSync(sohbet).map(f => fs.readFileSync(path.join(sohbet, f), 'utf8')).join('') : '');
const yuk = async (ad, sn) => { const a = olc(); await bekle(sn * 1000); const b = olc(); console.log(`${ad}: ${b[0]} MB, işlemci yüzde ${((b[1] - a[1]) / sn / 10 / os.cpus().length).toFixed(1)} (${os.cpus().length} çekirdeğin toplamında)`); return b[0]; };

(async () => {
  kapat(); fs.rmSync(sohbet, { recursive: true, force: true });
  fs.writeFileSync(path.join(veri, 'ayarlar.json'), JSON.stringify({ karsilandi: true, asistan: { sabah: false } }));
  const t = Date.now(); ac('konusma.wav');
  for (; !/Saat \d/.test(kayit()); await bekle(1000)) assert(Date.now() - t < 120e3, 'pete seslenildi ama cevap gelmedi: ' + kayit());
  console.log(`cevap verdi (${Math.round((Date.now() - t) / 1000)} sn)`); await yuk('Konuşma sürerken', 50);
  const k = kayit(); console.log(k); assert.match(k, /saat kaç/i); assert.doesNotMatch(k, /hava|güzel/i); kapat();
  fs.rmSync(sohbet, { recursive: true, force: true }); const t2 = Date.now(); ac('kisik.wav');
  for (; !/Saat \d/.test(kayit()); await bekle(1000)) assert(Date.now() - t2 < 120e3, 'kısık sesle seslenildi ama cevap gelmedi: ' + kayit());
  console.log(`kısık sese cevap verdi (${Math.round((Date.now() - t2) / 1000)} sn)`); await bekle(3000); kapat();
  const once = kayit(); ac('sessiz.wav'); await bekle(25000); // model bu kez önbellekten açılır
  const mb = await yuk('Sessizken dinlerken', 30); assert.equal(kayit(), once); assert(mb < 700, 'bellek çok yüksek'); kapat();
  process.exit(0);
})().catch(e => { console.error(e); try { kapat(); } catch { /* kapalı */ } process.exit(1); });
