// Yalnızca gerçek Windows'ta çalışır: fare, klavye, ekran ve uygulama bulma.
const test = require('node:test'), assert = require('node:assert'), path = require('path'), { spawn, execFileSync } = require('child_process');
const { Helper } = require('../src/main/helper'), { findApp } = require('../src/main/tools');
test('Windows yardımcısı', { skip: process.platform !== 'win32', timeout: 180000 }, async t => {
  const h = new Helper(path.join(__dirname, '../src/yardimci/yardimci.ps1')); t.after(() => h.stop());
  assert.equal(await h.call('ping'), 'tamam');
  const e = await h.call('ekran'); assert(e.en > 300 && e.jpeg.length > 1000);
  assert.equal(e.gizlenen > 0, false);
  const form = "Add-Type -AssemblyName System.Windows.Forms; $f=New-Object Windows.Forms.Form; $f.Text='PetPi deneme'; $f.TopMost=$true; $t=New-Object Windows.Forms.TextBox; $t.Width=200; $c=New-Object Windows.Forms.CheckBox; $c.Text='Gece modu'; $c.Top=60; $c.Width=200; $f.Controls.AddRange(@($t,$c)); $f.Add_FormClosed({[Console]::OutputEncoding=[Text.Encoding]::UTF8; [Console]::Write($t.Text+'|'+$c.Checked)}); $f.Add_Shown({$f.Activate()}); [Windows.Forms.Application]::Run($f)";
  const p = spawn('powershell.exe', ['-NoProfile', '-STA', '-Command', form]); let out = ''; p.stdout.on('data', d => { out += d; }); t.after(() => p.kill());
  let o; for (let i = 0; i < 20; i++) { await new Promise(r => setTimeout(r, 1000)); o = await h.call('ogeler'); if (o.baslik === 'PetPi deneme') break; }
  assert.equal(o.baslik, 'PetPi deneme', JSON.stringify(o).slice(0, 500));
  const kutu = o.ogeler.find(x => x.ad === 'Gece modu'), yazi = o.ogeler.find(x => x.tur === 'Edit'); assert.equal(kutu.acik, false); assert(yazi);
  const nk = await h.call('nokta', { no: kutu.no }); assert.equal(nk.ad, 'Gece modu'); assert.match(String(nk.surec), /powershell/i); await h.call('tikla', { no: kutu.no, dugme: 'sol' });
  await h.call('tikla', { no: yazi.no }); await h.call('yaz', { metin: 'Merhaba şığüöç İ' }); await new Promise(r => setTimeout(r, 400));
  o = await h.call('ogeler'); assert.equal(o.ogeler.find(x => x.ad === 'Gece modu').acik, true); assert.equal(typeof (await h.call('onplan')).odak, 'string');
  assert.match((await h.call('yazi', { gizli: [] })).metin, /Merhaba şığüöç/);
  // Gizli listedeki pencere ne okunur ne görüntüye girer
  const gz = { gizli: ['petpi deneme'] }, y = await h.call('yazi', gz); assert.equal(y.gizli, true); assert.equal(y.metin, ''); assert.equal(y.baslik, '');
  const go = await h.call('ogeler', gz); assert.equal(go.gizli, true); assert.equal(go.ogeler.length, 0);
  const acik = await h.call('ekran', { gizli: [] }), kapali = await h.call('ekran', gz); assert(kapali.gizlenen >= 1); assert.notEqual(acik.jpeg, kapali.jpeg);
  o = await h.call('ogeler');
  await assert.rejects(h.call('tus', { tuslar: 'zıpır' }), /Bilinmeyen/);
  await h.call('tus', { tuslar: 'alt+f4' }); await new Promise(r => p.exitCode !== null ? r() : p.on('exit', r)); assert.equal(out, 'Merhaba şığüöç İ|True');
  const pr = await require('../src/main/ogren').kuruluProgramlar(); assert(pr.length > 5, 'program listesi'); console.log('programlar:', pr.length, require('../src/main/ogren').ayikla(pr).slice(0, 12).join(', '));
  assert(execFileSync('powershell.exe', ['-NoProfile', '-Command', '(Get-StartApps).Count']).toString().trim() > 0); assert(await findApp('Windows PowerShell'));
  const ekler = require('../src/main/ekler'); for (const [s, g] of [['Ankara', 'bugun'], ['İzmir', 'yarin']]) console.log(ekler.havaYaz(await ekler.hava(s, g))); console.log(ekler.durumYaz(await ekler.durum(null)));
});
