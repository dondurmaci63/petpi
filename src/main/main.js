const { app, BrowserWindow, Tray, Menu, ipcMain, screen, shell, safeStorage, globalShortcut, dialog, nativeImage, session, powerMonitor, protocol, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { randomUUID } = require('crypto');
const { spawn } = require('child_process');
const { Store } = require('./store');
const { Life } = require('./life');
const { Helper } = require('./helper');
const { Tools } = require('./tools');
const { Brain, explain } = require('./brain');
const { Updater } = require('./update');
const { Ogrenme, ogrenmeYaz } = require('./ogren');
const local = require('./local');
const ekler = require('./ekler');
const { ayarDenetle } = require('./denetle');
const { BIN } = require('./guvenlik');
const { normalize, resolve: resolveMove } = require('../shared/moves');
const PetAd = require('../shared/ad');

if (!app.requestSingleInstanceLock()) app.exit(0);
app.setAppUserModelId('com.petpi.app');
// Ses tanıma modeli arka plan işçisine bu adresten verilir (file:// oradan okunamıyor)
protocol.registerSchemesAsPrivileged([{ scheme: 'petpi', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
const DINLEME = app.isPackaged ? path.join(process.resourcesPath, 'dinleme') : path.join(__dirname, '..', '..', 'dinleme');

const DIR = (!app.isPackaged && process.env.PETPI_VERI) || path.join(os.homedir(), 'PetPi');
const ILK = !fs.existsSync(DIR);
const store = new Store(DIR);
if (store.ayarlar.dusukSistem) app.disableHardwareAcceleration();

const life = new Life(store);
const helper = new Helper(app.isPackaged ? path.join(process.resourcesPath, 'yardimci', 'yardimci.ps1') : path.join(__dirname, '..', 'yardimci', 'yardimci.ps1'));
const icon = () => nativeImage.createFromPath(path.join(__dirname, '..', '..', 'build', 'icon.png'));
let settings = null, pet = null, tray = null, sleeping = false, busy = null, lastTalk = Date.now(), lastPet = 0, asking = null, forcePass = false, ignoring = false, drag = null, walk = null, nextIdle = Date.now() + 40e3, visible = true, mikler = [];
let pil = null, pilUyarildi = false, odakta = null, oyunBitis = 0, bosta = false, aktifBasi = Date.now(), sonAtis = Date.now();
const durakli = { kilit: false, uyku: false };

function getKey() {
  const v = store.ayarlar.anahtarSifreli;
  if (!v) return '';
  try { return safeStorage.decryptString(Buffer.from(v, 'base64')); } catch { return ''; }
}
const say = o => { if (pet && !pet.isDestroyed()) pet.webContents.send('olay', o); };
const tellSettings = o => { if (settings && !settings.isDestroyed()) settings.webContents.send('olay', o); };
const updater = new Updater({ app, store, dir: DIR, tell: tellSettings, before: () => stopAll() });

// --- Pencereler ---
const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required', spellcheck: false };
const page = n => path.join(__dirname, '..', 'renderer', n);

function openSettings() {
  if (settings) { if (settings.isMinimized()) settings.restore(); settings.show(); settings.focus(); return; }
  settings = new BrowserWindow({ width: 1060, height: 720, minWidth: 820, minHeight: 560, title: 'PetPi', icon: icon(), backgroundColor: '#fbf6ec', autoHideMenuBar: true, show: false, webPreferences: web });
  settings.removeMenu();
  settings.once('ready-to-show', () => settings?.show());
  settings.on('closed', () => { settings = null; if (!pet) app.quit(); });
  settings.loadFile(page('ayarlar.html'));
}

const petSize = () => { const b = store.ayarlar.gorunum.boyut; return { width: Math.max(320, Math.round(240 * b)), height: Math.round(250 * b) + 250 }; };
function placePet(x, y) {
  const s = petSize(), d = screen.getDisplayNearestPoint(x === undefined ? screen.getPrimaryDisplay().bounds : { x: Math.round(x + s.width / 2), y: Math.round(y + s.height / 2) }).workArea;
  if (x === undefined) { x = d.x + d.width - s.width - 24; y = d.y + d.height; }
  pet.setBounds({ ...s, x: Math.round(Math.max(d.x - 60, Math.min(d.x + d.width - s.width + 60, x))), y: Math.round(Math.max(d.y - s.height + 200, Math.min(d.y + d.height - s.height, y))) });
}
function startPet() {
  if (pet) return;
  pet = new BrowserWindow({ ...petSize(), title: 'PetPi karakteri', icon: icon(), frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, focusable: false, show: false, webPreferences: { ...web, backgroundThrottling: false } });
  pet.setAlwaysOnTop(true, 'screen-saver');
  placePet();
  pet.loadFile(page('pet.html'));
  pet.once('ready-to-show', () => { pet?.showInactive(); mouse(true); });
  pet.webContents.on('render-process-gone', () => { stopPet(); startPet(); });
  pet.on('closed', () => { pet = null; });
  visible = true; sleeping = false;
  if (!tray) { tray = new Tray(icon().resize({ width: 32, height: 32 })); tray.on('click', () => { visible ? say({ tip: 'dinle' }) : showPet(true); }); }
  menu();
  globalShortcut.register('Control+Alt+Space', () => { showPet(true); say({ tip: 'dinle' }); });
  globalShortcut.register('Control+Alt+S', stopAll);
  globalShortcut.register('Control+Alt+G', () => { setGizlilik(!store.ayarlar.gizlilik); if (store.ayarlar.gizlilik) stopAll(); });
}
function stopPet() {
  stopAll(); clearInterval(walk); walk = null; clearInterval(drag); drag = null; clearTimeout(odakta?.t); odakta = null; bosta = false; pil = null;
  globalShortcut.unregisterAll();
  tray?.destroy(); tray = null;
  pet?.destroy(); pet = null; helper.stop();
  tellSettings({ tip: 'durum' });
}
function showPet(on) { if (!pet) return; visible = on; on ? pet.showInactive() : pet.hide(); say({ tip: 'gorunur', acik: on }); menu(); }
function mouse(ignore) { // boş alanlara yapılan tıklamalar arkadaki pencereye geçer
  ignoring = ignore;
  if (pet && process.platform === 'win32') pet.setIgnoreMouseEvents(ignore || forcePass, { forward: true });
}
function petMenu() {
  const a = store.ayarlar;
  return Menu.buildFromTemplate([
    { label: `${a.petAdi} ile konuş`, accelerator: 'Ctrl+Alt+Space', registerAccelerator: false, click: () => { showPet(true); say({ tip: 'dinle' }); } },
    { label: 'Yazarak sohbet et', click: () => { showPet(true); say({ tip: 'yaz' }); } },
    { label: 'Adını söyleyince cevap versin', type: 'checkbox', checked: a.ses.adiyla, click: () => { store.updateSettings({ ses: { ...a.ses, adiyla: !a.ses.adiyla } }); say({ tip: 'ayar', ...petState() }); tellSettings({ tip: 'durum' }); menu(); } },
    { label: 'Adını sesinden öğret', enabled: a.ses.adiyla && !a.gizlilik, click: ogret },
    { label: ogrenme.is ? 'Öğrenmeyi durdur' : 'Öğrenme modu: beni tanı', enabled: !a.gizlilik && !asking, click: () => (ogrenme.is ? ogrenme.durdur() : ogrenmeSor()) },
    { label: 'Gizlilik modu (dinlemez, ekrana bakmaz)', type: 'checkbox', checked: a.gizlilik, accelerator: 'Ctrl+Alt+G', registerAccelerator: false, click: () => { setGizlilik(!a.gizlilik); if (!a.gizlilik) stopAll(); } },
    { type: 'separator' },
    { label: 'Günümü özetle', click: () => ozet().then(m => speak(m)) },
    { label: odakta ? 'Odaklanmayı bitir' : '25 dakika odaklan', click: () => speak(odakla(odakta ? 0 : 25)) },
    { label: 'Yemek ver', click: feed }, { label: sleeping ? 'Uyandır' : 'Uyut', click: () => setSleep(!sleeping) },
    { label: 'Animasyonlar', submenu: [...a.animasyonlar.map(x => ({ label: x.ad, click: () => animate(x.adimlar) })), { type: 'separator' }, ...Object.entries(require('../shared/moves').MOVES).map(([id, m]) => ({ label: m.ad, click: () => animate([id]) }))] },
    { type: 'separator' },
    { label: 'Yaptığı işi durdur', accelerator: 'Ctrl+Alt+S', registerAccelerator: false, click: stopAll },
    { label: visible ? 'Gizle' : 'Göster', click: () => showPet(!visible) },
    { label: 'Ayarlar', click: openSettings }, { label: 'Veri klasörünü aç', click: () => shell.openPath(DIR) },
    { type: 'separator' }, { label: 'Çıkış', click: () => app.quit() },
  ]);
}
function menu() { if (!tray) return; tray.setToolTip(`${store.ayarlar.petAdi} · PetPi`); tray.setContextMenu(petMenu()); }

function setGizlilik(on) {
  store.updateSettings({ gizlilik: !!on }); if (on) ogrenme.durdur();
  say({ tip: 'ayar', ...petState() }); tellSettings({ tip: 'durum' }); menu();
  if (pet) say({ tip: 'adim', metin: on ? 'Gizlilik modu açık: dinlemiyorum, ekranına bakmıyorum.' : 'Gizlilik modu kapandı.' });
}
// Bilgisayar kilitliyken ya da uykudayken ne dinler ne çizer; yarım iş de sürmez.
function durakla(neden, on) {
  durakli[neden] = on;
  const acik = durakli.kilit || durakli.uyku;
  if (acik) { stopAll(); clearInterval(walk); walk = null; say({ tip: 'yuru', acik: false }); } else aktifBasi = Date.now();
  say({ tip: 'durakla', acik });
}
function ogret() { setSleep(false); showPet(true); say({ tip: 'ogren' }); }

// --- Karakter davranışları ---
function animate(steps) { say({ tip: 'hareket', adimlar: steps }); }
function speak(metin, extra = {}) { say({ tip: 'balon', metin, ...extra }); }
function xp(n) {
  const stage = life.gain(n);
  if (stage) { say({ tip: 'evre', evre: life.stage }); animate(['sevin', 'dans']); setTimeout(() => speak(`Büyüdüm! Artık ${stage} evresindeyim. Teşekkür ederim.`), 2500); }
  tellSettings({ tip: 'durum' });
}
function feed() { setSleep(false); life.change({ tokluk: 35, ilgi: 5 }); animate(['ye', 'sevin']); speak('Nefisti, eline sağlık!', { sessiz: true }); xp(1); }
function setSleep(on) { if (sleeping === on) return; sleeping = on; if (on) { clearInterval(walk); walk = null; say({ tip: 'yuru', acik: false }); } say({ tip: 'uyku', acik: on }); if (!on) animate(['esne']); menu(); }
function stopAll() {
  busy?.abort(); ogrenme.durdur();
  if (asking) asking(false);
  say({ tip: 'sus' });
}
function confirm(text, signal) {
  if (!pet) return Promise.resolve(false);
  if (asking) asking(false); // yarım kalan soru sonsuza dek beklemesin
  showPet(true);
  return new Promise(res => {
    const id = randomUUID();
    const done = ok => { if (asking !== done) return; asking = null; clearTimeout(t); say({ tip: 'onaybitti' }); res(ok); };
    const t = setTimeout(() => done(false), 60000);
    done.id = id; asking = done;
    signal?.addEventListener('abort', () => done(false), { once: true });
    say({ tip: 'onay', id, metin: text });
  });
}
function wander() {
  if (walk || drag || !pet) return;
  const b = pet.getBounds(), d = screen.getDisplayMatching(b).workArea;
  const target = d.x + Math.random() * (d.width - b.width), dir = target > b.x ? 1 : -1;
  const end = Math.abs(target - b.x) > 420 ? b.x + dir * 420 : target;
  let x = b.x;
  say({ tip: 'yuru', acik: true, yon: dir });
  walk = setInterval(() => {
    x += dir * 2.4;
    if (!pet || busy || drag || (dir > 0 ? x >= end : x <= end)) { clearInterval(walk); walk = null; say({ tip: 'yuru', acik: false }); return; }
    pet.setBounds({ x: Math.round(x), y: b.y, width: b.width, height: b.height });
  }, 40);
}

const tools = new Tools({
  store, helper, confirm, animate,
  search: (q, s) => brain.search(q, s),
  rehber: soru => ogrenme.ara(soru),
  ownWindows: () => [settings, pet].filter(Boolean),
  settingsWindow: () => settings && settings.isVisible() && !settings.isMinimized() ? settings : null,
  passThrough: on => { forcePass = on; mouse(ignoring); },
  hideFromCapture: on => { pet?.setContentProtection(on); },
  ek: {
    hava: (sehir, gun, signal) => ekler.hava(sehir || store.ayarlar.asistan.sehir, gun, signal),
    durum: () => ekler.durum(pil),
    odak: dk => odakla(dk),
    kilitle, pano: metin => (metin === undefined ? clipboard.readText() : clipboard.writeText(metin)),
  },
  reward: fact => { const ok = store.addFact(fact); if (ok) xp(3); return ok; },
});
const STEP = { uygulama_ac: 'Uygulamayı açıyorum', site_ac: 'Siteyi açıyorum', windows_ayari_ac: 'Ayarı açıyorum', ekrana_bak: 'Ekrana bakıyorum', tikla: 'Tıklıyorum', yaz: 'Yazıyorum', tus: 'Tuşa basıyorum', kaydir: 'Kaydırıyorum', bekle: 'Bekliyorum', internette_ara: 'İnternette arıyorum', rehberde_ara: 'Rehberime bakıyorum', sayfa_oku: 'Sayfayı okuyorum', klasor_listele: 'Klasöre bakıyorum', dosya_oku: 'Dosyayı okuyorum', dosya_yaz: 'Dosyayı yazıyorum', komut_calistir: 'Komutu çalıştırıyorum', beceri_ogren: 'Bunu öğreniyorum', ekran_yazisi: 'Yazıyı okuyorum', hava: 'Havaya bakıyorum', hatirlatici_kur: 'Hatırlatıcı kuruyorum', bilgisayar_durumu: 'Bilgisayarına bakıyorum', pano_oku: 'Kopyaladığın yazıya bakıyorum' };
const brain = new Brain({ store, life, tools, getKey, onStep: n => { if (STEP[n]) say({ tip: 'adim', metin: STEP[n] + '…' }); } });

// --- Öğrenme modu ---
const ogrenme = brain.ogrenme = new Ogrenme({
  store, brain, getKey,
  klasorler: () => ['desktop', 'documents', 'downloads', 'pictures', 'videos', 'music'].map(k => { try { return app.getPath(k); } catch { return null; } }).filter(Boolean),
  tell: adim => { menu(); tellSettings({ tip: 'ogrenme', adim }); if (adim && !busy) say({ tip: 'adim', metin: adim + '…' }); },
});
const OGRENME_SORU = 'Seni tanımak için programlarının adlarına ve dosya türlerine bakayım mı? Bunlar ve hakkında bildiklerim Google Gemini’ye gider. Banka, şifre, sağlık gibi hassas programlar gitmez, dosyaların açılmaz.';
// Arka planda sürer; sohbet etmeye engel olmaz.
function ogrenmeBaslat(ad) {
  if (ogrenme.is) throw new Error('Zaten öğreniyorum, bitmesini bekle.');
  const is = ad ? ogrenme.konuOgren(ad) : ogrenme.calis();
  return is.then(r => {
    if (ad) { const m = `${r.program} rehberini çalıştım. Merak ettiğini sorabilirsin!`; xp(3); speak(m); return m; }
    if (r.yeni.length || r.indirilen.length) { xp(3 * (r.yeni.length + r.indirilen.length)); animate(['sevin']); }
    const m = ogrenmeYaz(r); speak(m); return m;
  }).finally(() => tellSettings({ tip: 'ogrenme', adim: '', bitti: true }));
}
const arkada = is => is.catch(e => { if (e.name === 'AbortError') { if (!durakli.kilit && !durakli.uyku) speak('Öğrenmeyi bıraktım.'); return; } console.error('öğrenme modu:', e.message); speak(explain(e)); });
async function ogrenmeSor() {
  if (ogrenme.is) return speak('Zaten öğreniyorum, bitince haber veririm.');
  if (asking) return;
  if (await confirm(OGRENME_SORU)) arkada(ogrenmeBaslat());
}

// --- Asistan işleri ---
function kilitle() { spawn(BIN.rundll32, ['user32.dll,LockWorkStation'], { windowsHide: true }).on('error', e => console.error('kilit:', e.message)); return 'Bilgisayarı kilitliyorum.'; }
function odakla(dk) {
  const vardi = !!odakta;
  clearTimeout(odakta?.t); odakta = null;
  if (dk > 0) {
    dk = Math.min(180, dk);
    odakta = { t: setTimeout(() => { odakta = null; aktifBasi = Date.now(); menu(); showPet(true); animate(['sevin', 'dans']); speak(`${dk} dakika doldu, harikasın! Biraz mola ver.`, { kalici: true }); xp(4); }, dk * 60e3) };
  }
  menu();
  return dk > 0 ? `${dk} dakika odaklanıyoruz. Bitene kadar seni rahatsız etmem.` : vardi ? 'Odaklanmayı bitirdim.' : 'Şu an açık bir odak süresi yok.';
}
async function ozet() {
  const a = store.ayarlar, now = new Date(), bugun = store.hatirlaticilar.filter(h => new Date(h.zaman).toDateString() === now.toDateString()), isler = store.yapilacaklar.filter(t => !t.bitti);
  const selam = now.getHours() < 11 ? 'Günaydın' : now.getHours() < 18 ? 'Merhaba' : 'İyi akşamlar';
  const p = [`${selam}${a.kullaniciAdi ? ' ' + a.kullaniciAdi : ''}! Bugün ${now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })}.`];
  if (a.asistan.sehir) try { p.push(ekler.havaYaz(await ekler.hava(a.asistan.sehir, 'bugun'))); } catch (e) { console.error('hava:', e.message); }
  p.push(bugun.length ? `Hatırlatıcıların: ${bugun.slice(0, 5).map(h => `${ekler.saatYaz(h.zaman)} ${h.metin}`).join(', ')}.` : 'Bugün için hatırlatıcın yok.');
  if (isler.length) p.push(`Listende ${isler.length} iş var: ${isler.slice(0, 5).map(t => t.metin).join(', ')}${isler.length > 5 ? ' ve diğerleri' : ''}.`);
  return p.join(' ');
}
async function rutinYap(r, signal) {
  let olan = 0; const olmayan = [];
  for (const h of r.hedefler.slice(0, 8)) {
    signal.throwIfAborted();
    const i = local.parse(h + ' aç', {}), site = /^https?:\/\//i.test(h) || /^[^\s/\\]+\.[a-z]{2,}(\/\S*)?$/i.test(h) ? h : i?.tur === 'site' ? i.url : null;
    try { await (site ? tools.run('site_ac', { url: site }, { signal, metin: site }) : tools.run('uygulama_ac', { ad: h }, { signal, metin: h })); olan++; } catch (e) { console.error('rutin:', e.message); olmayan.push(h); }
  }
  return `${r.ad}: ${olan} tanesini açtım.${olmayan.length ? ' Açamadıklarım: ' + olmayan.join(', ') + '.' : ''}`;
}

// --- Sohbet ---
async function handleUserText(text) {
  text = String(text || '').trim().slice(0, 4000);
  if (!text) return;
  const n = normalize(text);
  if (asking && /^(evet|onaylıyorum|olur|tamam|yap)$/.test(n)) return asking(true);
  if (asking && /^(hayır|yapma|olmaz|vazgeç|iptal)$/.test(n)) return asking(false);
  if (/^(dur|sus|iptal|vazgeç|yeter)$/.test(n)) return stopAll();
  if (busy) return say({ tip: 'adim', metin: 'Elimde bir iş var. Bırakmamı istersen "dur" de.' });
  const job = busy = new AbortController();
  clearInterval(walk); walk = null; say({ tip: 'yuru', acik: false });
  if (sleeping && n !== 'uyu') setSleep(false);
  lastTalk = Date.now();
  say({ tip: 'dusun', acik: true });
  let reply, id, used = [], yerel = false;
  try {
    store.logChat('kullanici', text);
    life.change({ ilgi: 8 });
    const learned = life.answer(text);
    if (learned) xp(3);
    const intent = local.parse(text, store.ayarlar, { oyun: Date.now() < oyunBitis });
    if (intent) { reply = await doLocal(intent, text, job.signal); used = ['yerel:' + intent.tur]; yerel = intent.tur === 'secili'; }
    if (!intent || reply === null) {
      if (!getKey()) reply = learned ? 'Aldım, bunu aklıma yazdım!' : 'Bunu cevaplayabilmem için zekâmı açman gerekiyor. Ayarlardaki Zekâ bölümüne ücretsiz Gemini anahtarını ekler misin?';
      else {
        const r = await brain.ask(text, job.signal); reply = r.reply; used = r.used;
        id = store.addExample(text, reply, used, r.tainted);
        if (used.length) xp(5);
      }
    }
    xp(2);
  } catch (e) { reply = job.signal.aborted ? 'Tamam, durdum.' : explain(e); if (!job.signal.aborted) console.error('sohbet:', e.message); }
  finally { busy = null; say({ tip: 'dusun', acik: false }); }
  store.logChat('pet', yerel ? '(Seçili yazıyı okudum.)' : reply);
  lastTalk = Date.now();
  speak(reply, { id, cevap: true, yerel }); // yerel: ekrandan okunan yazı ses için de internete gitmez
  return reply;
}
async function doLocal(i, text, signal) {
  const a = store.ayarlar, now = new Date();
  switch (i.tur) {
    case 'hareket': animate(i.adimlar); life.change({ ilgi: 6 }); return ['İşte böyle!', 'Nasıl, beğendin mi?', 'Bunu seviyorum!'][now.getSeconds() % 3];
    case 'saat': return `Saat ${now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}.`;
    case 'tarih': return `Bugün ${now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.`;
    case 'ad': return `Benim adım ${a.petAdi}.`;
    case 'uyu': setTimeout(() => setSleep(true), 2500); return 'Tamam, biraz kestireyim. İyi uykular bana!';
    case 'uyan': setSleep(false); return `Günaydın${a.kullaniciAdi ? ' ' + a.kullaniciAdi : ''}! Hazırım.`;
    case 'ses': for (let k = 0; k < (i.yon === 'sessiz' ? 1 : 5); k++) await helper.call('tus', { tuslar: { yukari: 'volumeup', asagi: 'volumedown', sessiz: 'volumemute' }[i.yon] }); return i.yon === 'yukari' ? 'Sesi açtım.' : i.yon === 'asagi' ? 'Sesi kıstım.' : 'Sessize aldım ya da sessizden çıkardım.';
    case 'not': store.addNote(i.metin); return 'Not aldım.';
    case 'hatirlat': { const h = store.addReminder(i.metin, i.zaman ?? Date.now() + i.ms, i.tekrar); return i.ms < 60e3 ? 'Tamam, haber veririm.' : `Tamam, ${ekler.zamanYaz(h)} için kurdum.`; }
    case 'hatirlaticilar': return store.hatirlaticilar.length ? 'Hatırlatıcıların: ' + store.hatirlaticilar.slice(0, 8).map(h => `${ekler.zamanYaz(h)} ${h.metin}`).join(', ') + '.' : 'Kurulu hatırlatıcın yok.';
    case 'yapilacaklar': { const l = store.yapilacaklar.filter(t => !t.bitti); return l.length ? `Yapılacak ${l.length} işin var: ${l.slice(0, 10).map(t => t.metin).join(', ')}.` : 'Listen bomboş, keyfine bak!'; }
    case 'isEkle': store.addTodo(i.metin); tellSettings({ tip: 'durum' }); return 'Listene ekledim.';
    case 'isBitti': { const t = store.doneTodo(i.metin); if (!t) return null; animate(['sevin']); xp(2); return `“${t.metin}” tamam, eline sağlık!`; }
    case 'odak': return odakla(i.dakika);
    case 'hava': if (!i.sehir && !a.asistan.sehir) return 'Hangi şehirde olduğunu bilmiyorum. “Ankara’da hava nasıl” diye sor ya da ayarların Asistan bölümüne şehrini yaz.';
      return ekler.havaYaz(await tools.run('hava', { sehir: i.sehir, gun: i.gun }, { signal, metin: text }));
    case 'ozet': return ozet();
    case 'pc': return ekler.durumYaz(await ekler.durum(pil));
    case 'kilitle': return tools.run('bilgisayari_kilitle', {}, { signal, metin: text });
    case 'medya': await helper.call('tus', { tuslar: i.tus }); return i.tus === 'playpause' ? 'Tamamdır.' : 'Geçtim.';
    case 'yazitura': animate(['don']); return ekler.rast(2) ? 'Yazı geldi!' : 'Tura geldi!';
    case 'zar': animate(['don']); return `Zar ${ekler.rast(6) + 1} geldi!`;
    case 'tkm': oyunBitis = Date.now() + 60e3; return 'Hazırım! Taş mı, kağıt mı, makas mı?';
    case 'el': { oyunBitis = Date.now() + 60e3; const o = ekler.tkm(i.secim); animate([{ kazandin: 'sasir', kaybettin: 'dans', berabere: 'zipla' }[o.sonuc]]); return `Ben ${o.el} dedim. ${{ kazandin: 'Sen kazandın!', kaybettin: 'Bu el benim!', berabere: 'Berabere!' }[o.sonuc]} Bir daha?`; }
    case 'rutin': return rutinYap(i.rutin, signal);
    case 'ogrenme':
      if (ogrenme.is) return 'Zaten öğreniyorum, bitince haber veririm.';
      if (a.gizlilik) return 'Gizlilik modu açık. Önce onu kapatman gerekiyor.';
      if (i.ad && !getKey()) return 'Rehber indirmem için Ayarlardaki Zekâ bölümüne ücretsiz anahtarını ekle.';
      if (!i.ad && !await confirm(OGRENME_SORU, signal)) return 'Tamam, bakmıyorum.';
      arkada(ogrenmeBaslat(i.ad)); return i.ad ? `${i.ad} rehberini indirmeye başladım, bitince haber veririm.` : 'Öğrenmeye başladım, bitince neler anladığımı söylerim.';
    case 'gizlilik': setGizlilik(i.acik); return i.acik ? 'Gizlilik modunu açtım. Kapatmak için Ctrl+Alt+G ya da sağ tık menüsünü kullan.' : 'Gizlilik modunu kapattım.';
    case 'hesap': { const v = ekler.sayiYaz(i.sonuc); return v === null ? 'Sıfıra bölünmüyor, denedim!' : `${v} eder.`; }
    case 'secili': {
      if (a.gizlilik) return 'Gizlilik modu açık, ekranına bakamıyorum. Ctrl+Alt+G ile kapatabilirsin.';
      if (a.ekran === 'kapali') return 'Ekranını okuma iznim kapalı. Ayarlardaki İzinler bölümünden açabilirsin.';
      const r = await helper.call('yazi', { haric: process.pid, gizli: a.gizliPencereler, secili: true });
      return r.gizli ? 'Bu pencere gizli listende, ona bakamam.' : r.metin?.trim().slice(0, 4000) || 'Seçili bir yazı bulamadım. Yazıyı seçip yeniden dene.';
    }
    case 'site': await tools.run('site_ac', { url: i.url }, { signal, metin: i.url }); return 'Açtım!';
    case 'uygulama': try { return await tools.run('uygulama_ac', { ad: i.ad }, { signal, metin: text }) + '.'; } catch (e) { if (getKey()) return null; throw e; }
  }
  return null;
}

// --- Arka plan döngüsü: ihtiyaçlar, istekler, hatırlatıcılar, öğrenme ---
function heartbeat() {
  life.tick(Date.now(), sleeping);
  if (!pet) return;
  const now = Date.now(), c = store.ayarlar.canlilik, as = store.ayarlar.asistan;
  if (durakli.kilit || durakli.uyku) return; // hatırlatıcılar kilit açılınca söylenir
  const bos = powerMonitor.getSystemIdleTime();
  if (bosta !== bos > 600) { bosta = bos > 600; say({ tip: 'bosta', acik: bosta }); }
  if (bos > 300 || now - sonAtis > 300e3) aktifBasi = now; // ara verilmiş
  sonAtis = now;
  const due = store.dueReminders();
  if (due.length) { setSleep(false); showPet(true); animate(['zipla', 'salla']); speak(`Hatırlatma: ${due.map(d => d.metin).join('. ')}`, { kalici: true }); return; }
  if (sleeping && store.pet.enerji >= 95) setSleep(false);
  const bugun = new Date().toDateString();
  if (as.sabah && !busy && !odakta && bos < 60 && visible && new Date().getHours() >= 5 && store.pet.sonBrif !== bugun && now - lastTalk > 20e3) {
    store.pet.sonBrif = bugun; store.save('pet'); lastTalk = now;
    setSleep(false); ozet().then(m => { animate(['salla']); speak(m); }); return;
  }
  if (busy || sleeping || !visible || bos > 600 || odakta) return;
  if (as.mola && now - aktifBasi > as.mola * 60e3) { aktifBasi = now; animate(['esne']); speak(`${as.mola} dakikadır aralıksız çalışıyorsun. Kalk, biraz esneyelim! Gözlerini de dinlendir.`); return; }
  if (now - lastTalk > 120e3 && brain.unlearned.length >= 4) brain.reflect().then(n => { if (n) xp(3 * n); }).catch(e => console.error('öğrenme:', e.message));
  if (now - lastTalk < 60e3) return;
  const w = life.wish(now);
  if (w) {
    animate(w.animasyon ? resolveMove(w.animasyon, store.ayarlar.animasyonlar) || ['zipla'] : [w.hareket]);
    if (w.metin) speak(w.metin, { sessiz: !c.istekleriSeslendir, soru: w.tur === 'merak' });
  } else if (now > nextIdle && c.istekler !== 'kapali') {
    nextIdle = now + 40e3 + Math.random() * 60e3;
    if (c.gezinsin && Math.random() < .6) wander(); else animate([['salla', 'zipla', 'don', 'esne', 'egil'][Math.floor(Math.random() * 5)]]);
  }
}

// --- Arayüzden gelen istekler ---
function look() {
  const g = store.ayarlar.gorunum, f = g.resim && path.join(DIR, path.basename(g.resim));
  return { ...g, resim: f && fs.existsSync(f) ? 'data:image/png;base64,' + fs.readFileSync(f).toString('base64') : '' };
}
const publicSettings = () => { const { anahtarSifreli, ...a } = store.ayarlar; return { ...a, gorunum: look(), anahtarVar: !!getKey(), mikler }; };
const petState = () => ({ ayarlar: publicSettings(), evre: life.stage });
const snapshot = () => ({ ayarlar: publicSettings(), durum: life.status(), bilgiler: store.profil.bilgiler, beceriler: store.beceriler, ogrenme: { son: store.ogrenme.son, adim: ogrenme.adim || '', calisiyor: !!ogrenme.is, rehberler: ogrenme.rehberler.map(r => ({ program: r.program, ne: r.ne, zaman: r.zaman, internet: r.internet, parca: r.parcalar.length, kaynak: r.kaynaklar.length })) }, hatirlaticilar: store.hatirlaticilar.map(h => ({ ...h, yazi: ekler.zamanYaz(h) })), yapilacaklar: store.yapilacaklar, islemler: store.islemler.slice(-60), ornekSayisi: store.ornekler.length, calisiyor: !!pet, klasor: DIR, surum: app.getVersion() });

const SETTINGS = {
  'ayar-getir': snapshot,
  'ayar-kaydet': p => {
    p = ayarDenetle(p, store.ayarlar);
    const boyut = store.ayarlar.gorunum.boyut;
    store.updateSettings(p); if (store.ayarlar.gizlilik) ogrenme.durdur();
    if ('bilgisayarlaAcil' in p && app.isPackaged) app.setLoginItemSettings({ openAtLogin: p.bilgisayarlaAcil, args: ['--arka-planda'] });
    if (pet) { if (boyut !== store.ayarlar.gorunum.boyut) { const b = pet.getBounds(), s = petSize(); placePet(b.x + (b.width - s.width) / 2, b.y + b.height - s.height); } say({ tip: 'ayar', ...petState() }); menu(); }
  },
  'anahtar-kaydet': async key => {
    key = String(key || '').trim();
    if (!key) { store.updateSettings({ anahtarSifreli: '' }); return; }
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows şifreleme servisi kullanılamıyor, anahtarı güvenle saklayamam.');
    try { await brain.testKey(key); } catch (e) { if (e.status !== 429) throw new Error(e.status === 400 || e.status === 401 || e.status === 403 ? 'Google bu anahtarı kabul etmedi. Eksiksiz kopyaladığından emin ol.' : explain(e)); }
    store.updateSettings({ anahtarSifreli: safeStorage.encryptString(key).toString('base64') });
  },
  'resim-sec': async () => {
    const r = await dialog.showOpenDialog(settings, { title: 'Karakter resmi seç', filters: [{ name: 'Resim', extensions: ['png', 'jpg', 'jpeg'] }], properties: ['openFile'] });
    if (r.canceled) return null;
    let img = nativeImage.createFromPath(r.filePaths[0]);
    if (img.isEmpty()) throw new Error('Bu resim açılamadı. PNG ya da JPG dene.');
    const s = img.getSize(); if (Math.max(s.width, s.height) > 512) img = img.resize(s.width > s.height ? { width: 512 } : { height: 512 });
    fs.writeFileSync(path.join(DIR, 'karakter.png'), img.toPNG());
    store.updateSettings({ gorunum: { ...store.ayarlar.gorunum, resim: 'karakter.png' } });
    say({ tip: 'ayar', ...petState() }); return look();
  },
  'resim-kaldir': () => { store.updateSettings({ gorunum: { ...store.ayarlar.gorunum, resim: '' } }); say({ tip: 'ayar', ...petState() }); return look(); },
  'bilgi-ekle': t => { store.addFact(t, 'sen yazdın'); return snapshot(); },
  'bilgi-sil': id => { store.removeFact(id); return snapshot(); },
  // Ayarlardaki düğmenin üstünde neye bakıldığı yazdığı için burada ayrıca sorulmaz
  'ogrenme-baslat': async () => { let sonuc = ''; try { sonuc = await ogrenmeBaslat(); } catch (e) { if (e.name !== 'AbortError') throw new Error(explain(e)); } return { ...snapshot(), sonuc }; },
  'rehber-ekle': async ad => { try { await ogrenmeBaslat(String(ad || '').trim() || ' '); } catch (e) { if (e.name !== 'AbortError') throw new Error(explain(e)); } return snapshot(); },
  'ogrenme-durdur': () => { ogrenme.durdur(); },
  'rehber-sil': ad => { ogrenme.sil(String(ad)); return snapshot(); },
  'beceri-sil': ad => { store.removeSkill(ad); return snapshot(); },
  'hatirlatici-sil': id => { store.removeReminder(id); return snapshot(); },
  'is-ekle': t => { store.addTodo(t); return snapshot(); },
  'is-bitir': id => { store.doneTodo(id); return snapshot(); },
  'is-sil': id => { store.removeTodo(id); return snapshot(); },
  'gunluk-sil': () => { store.clearActions(); return snapshot(); },
  'sohbet-sil': () => { store.clearChats(); brain.history = []; brain.unlearned = []; return snapshot(); },
  'klasor-ac': () => shell.openPath(DIR),
  'anahtar-al': () => shell.openExternal('https://aistudio.google.com/apikey'),
  'windows-sesleri': () => shell.openExternal('ms-settings:speech'),
  'ses-dene': ses => brain.speak(`Merhaba, ben ${store.ayarlar.petAdi}. Sesim böyle, beğendin mi?`, ses),
  'ad-ogret': () => { const yeni = !pet; startPet(); setTimeout(ogret, yeni ? 6000 : 0); },
  'mikrofon-dene': () => { const yeni = !pet; startPet(); setTimeout(() => say({ tip: 'dene' }), yeni ? 3000 : 0); },
  'mikrofon-ayari': () => shell.openExternal('ms-settings:sound'),
  'mikrofon-izni': () => shell.openExternal('ms-settings:privacy-microphone'),
  calistir: () => { startPet(); settings?.close(); },
  durdur: () => { stopPet(); },
  'guncelleme-denetle': () => updater.denetle().catch(e => { console.error('güncelleme:', e.message); return null; }),
  guncelle: () => updater.guncelle(),
};
// Yanlış duyulsa da zararı olmayan işler: ses Google'a gönderilmeden hemen yapılır
const KESIN = new Set(['saat', 'tarih', 'ad', 'uyu', 'uyan', 'hareket', 'ses', 'hava', 'pc', 'medya', 'zar', 'yazitura', 'ozet', 'tkm', 'el', 'yapilacaklar', 'hatirlaticilar', 'kilitle', 'secili', 'gizlilik']);
const PET = {
  'pet-hazir': () => {
    setTimeout(() => {
      if (!pet) return;
      const a = store.ayarlar, ad = a.kullaniciAdi ? ' ' + a.kullaniciAdi : '';
      animate(['salla']);
      speak(a.karsilandi ? `Selam${ad}, ben geldim!` : `Merhaba${ad}! Ben ${a.petAdi}. ${getKey() ? (a.ses.adiyla ? 'Adımı söyle, hemen cevap vereyim.' : 'Üstüme gel, mikrofona bas ve benimle konuş.') : 'Üstüme gelip bana yazabilirsin. Sesli sohbet için Ayarlardan ücretsiz Gemini anahtarını ekle.'}`);
      if (!a.karsilandi) { store.updateSettings({ karsilandi: true }); store.pet.sonBrif = new Date().toDateString(); store.save('pet'); } // ilk gün tanışma yeter
    }, 600);
    return petState();
  },
  mesaj: t => { handleUserText(t); },
  ses: async wav => {
    if (!getKey()) { speak('Seni duyabilmem için Ayarlardaki Zekâ bölümüne ücretsiz Gemini anahtarını eklemen gerekiyor.'); return ''; }
    if (busy && !asking) { say({ tip: 'adim', metin: 'Elimde bir iş var. Durdurmak için kare düğmeye bas.' }); return ''; }
    try { const t = await brain.transcribe(wav); if (t) { say({ tip: 'duydum', metin: t }); handleUserText(t); } else say({ tip: 'adim', metin: 'Seni duyamadım, bir daha söyler misin?' }); return t; } catch (e) { speak(explain(e), { sessiz: true }); return ''; }
  },
  // Adıyla seslenilince: basit işler hemen, gerisi kesin yazıya dökümle yapılır. 'degil' = ona seslenilmemiş.
  seslen: async ({ komut, emin, ses }) => {
    if (/^(dur|sus|iptal|vazgeç|yeter|hayır|yapma|olmaz)$/.test(normalize(komut))) { handleUserText(komut); return ''; }
    if (busy && !asking) { say({ tip: 'adim', metin: 'Elimde bir iş var. Bırakmamı istersen adımı söyleyip "dur" de.' }); return ''; }
    const i = local.parse(komut, store.ayarlar, { oyun: Date.now() < oyunBitis });
    if (!getKey() && !asking && !emin && !i) { say({ tip: 'adim', metin: `“${komut}” duydum. Bunu yapabilmem için Ayarlardaki Zekâ bölümüne ücretsiz anahtarını ekle.` }); return ''; }
    if (!asking && (!getKey() || (emin && i && KESIN.has(i.tur) && !i.sehir))) { handleUserText(komut); return ''; }
    if (!getKey()) return ''; // onay bekleniyor: düğme ekranda duruyor
    try {
      const t = await brain.transcribe(ses);
      if (!t || (!emin && !PetAd.cagri(t, store.ayarlar.petAdi))) return 'degil';
      komut = PetAd.ayikla(t, store.ayarlar.petAdi);
      if (!komut) return 'efendim'; // yalnızca seslenmiş
    } catch (e) { console.error('döküm:', e.message); if (asking) return ''; if (!komut) return 'efendim'; }
    say({ tip: 'duydum', metin: komut }); handleUserText(komut); return '';
  },
  seslenildi: () => { setSleep(false); clearInterval(walk); walk = null; say({ tip: 'yuru', acik: false }); if (!visible) showPet(true); life.change({ ilgi: 3 }); lastTalk = Date.now(); },
  mikrofonlar: l => { mikler = (Array.isArray(l) ? l : []).slice(0, 12).map(x => String(x).slice(0, 120)); tellSettings({ tip: 'durum' }); },
  'mikrofon-durum': o => tellSettings({ ...o, tip: 'mikrofon' }),
  'ad-ogrenildi': l => {
    const ad = store.ayarlar.petAdi, s = store.ayarlar.seslenme;
    store.updateSettings({ seslenme: { ad, duyulan: [...new Set([...(s.ad === ad ? s.duyulan : []), ...l.map(PetAd.sade).filter(x => x && !PetAd.cagri(x, ad))])].slice(-8) } });
    say({ tip: 'ayar', ...petState() });
  },
  seslendir: t => (getKey() ? brain.speak(String(t).slice(0, 1500), store.ayarlar.ses.geminiSesi).catch(e => { console.error('ses:', e.message); return null; }) : null),
  pil: p => {
    if (!Number.isFinite(p?.yuzde)) return;
    pil = { yuzde: Math.max(0, Math.min(100, Math.round(p.yuzde))), sarj: p.sarj === true };
    if (pil.sarj || pil.yuzde > 25) pilUyarildi = false;
    else if (pil.yuzde <= 20 && !pilUyarildi && !busy) { pilUyarildi = true; speak(`Pilin yüzde ${pil.yuzde} kaldı. Şarja takalım mı?`); }
  },
  durdur: stopAll,
  onay: ({ id, evet }) => { if (asking?.id === id) asking(evet === true); },
  puan: ({ id, puan }) => { store.rateExample(id, puan > 0 ? 1 : -1); xp(1); },
  oksa: () => { setSleep(false); life.change({ ilgi: 12 }); if (Date.now() - lastPet > 60e3) { lastPet = Date.now(); xp(1); } animate(['sevin']); },
  menu: () => petMenu().popup({ window: pet }),
  fare: ignore => mouse(!!ignore),
  odak: on => { if (!pet) return; pet.setFocusable(!!on); pet.setSkipTaskbar(true); pet.setAlwaysOnTop(true, 'screen-saver'); if (on) pet.focus(); },
  tut: () => {
    if (!pet || drag) return;
    clearInterval(walk); walk = null;
    const p = screen.getCursorScreenPoint(), b = pet.getBounds();
    drag = setInterval(() => { const q = screen.getCursorScreenPoint(); if (pet) placePet(b.x + q.x - p.x, b.y + q.y - p.y); }, 16);
  },
  birak: () => { clearInterval(drag); drag = null; },
};
ipcMain.handle('petpi', async (e, name, data) => {
  const table = settings && e.sender === settings.webContents ? SETTINGS : pet && e.sender === pet.webContents ? PET : null;
  if (e.senderFrame?.parent !== null) return { hata: 'İzin yok' }; // yalnızca sayfanın kendisi, gömülü çerçeve değil
  if (!table || !Object.hasOwn(table, name)) return { hata: 'İzin yok' };
  try { return { sonuc: await table[name](data) }; } catch (err) { return { hata: err.message }; }
});

app.on('web-contents-created', (_, c) => { c.on('will-navigate', e => e.preventDefault()); c.setWindowOpenHandler(() => ({ action: 'deny' })); });
app.on('second-instance', openSettings);
app.on('window-all-closed', () => {}); // karakter ya da ayar kapanınca kararı kendimiz veriyoruz
app.on('will-quit', () => { globalShortcut.unregisterAll(); helper.stop(); store.flush(); });
app.whenReady().then(() => {
  protocol.handle('petpi', async r => { try { return new Response(await fs.promises.readFile(path.join(DINLEME, new URL(r.url).pathname === '/kelimeler.txt' ? 'kelimeler.txt' : 'model.tar.gz')), { headers: { 'access-control-allow-origin': '*' } }); } catch { return new Response('', { status: 404 }); } });
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, d) => cb(perm === 'media' && wc === pet?.webContents && !(d.mediaTypes || []).includes('video')));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'media' && !!pet && wc === pet.webContents);
  screen.on('display-metrics-changed', () => { if (pet && !drag) { const b = pet.getBounds(); placePet(b.x, b.y); } });
  powerMonitor.on('lock-screen', () => durakla('kilit', true)); powerMonitor.on('unlock-screen', () => durakla('kilit', false));
  powerMonitor.on('suspend', () => durakla('uyku', true)); powerMonitor.on('resume', () => durakla('uyku', false));
  if (process.argv.some(a => a === '--arka-planda' || a === '--updated') && store.ayarlar.karsilandi) startPet(); else openSettings();
  if (ILK && process.env.PETPI_VERI === undefined) shell.openPath(DIR);
  life.tick(); setInterval(heartbeat, 15000);
});
module.exports = { handleUserText };
