// Petin senin için yapabildiği işler ve güvenlik kuralları.
const { shell, screen } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { readPage } = require('./web');
const { resolve: resolveMove } = require('../shared/moves');
const { sonrakiSaat } = require('./ekler');
const { BIN, SHELLS, expand, inside, safePath, isHidden, asksScreen, urlApproval, needsApproval, riskyKey } = require('./guvenlik');

const PATHS = new Set(['klasor_listele', 'dosya_oku', 'dosya_yaz', 'dosya_sil']);

const S = d => ({ type: 'STRING', description: d }), N = d => ({ type: 'INTEGER', description: d });
const T = (name, description, properties = {}, required = Object.keys(properties)) => ({ name, description, ...(Object.keys(properties).length ? { parameters: { type: 'OBJECT', properties, required } } : {}) });

const DECLARATIONS = [
  T('uygulama_ac', 'Bilgisayarda kurulu bir uygulamayı adıyla açar.', { ad: S('Uygulama adı') }),
  T('site_ac', 'Kullanıcının tarayıcısında bir web adresi açar.', { url: S('https adresi') }),
  T('windows_ayari_ac', 'Windows Ayarlar uygulamasının doğru sayfasını doğrudan açar. Ayar değiştirirken önce bunu kullan. Örnek: ms-settings:display, ms-settings:nightlight, ms-settings:bluetooth, ms-settings:sound, ms-settings:personalization-colors, ms-settings:powersleep.', { uri: S('ms-settings: ile başlayan adres') }),
  T('ekrana_bak', 'Ekran görüntüsünü ve öndeki pencerenin numaralı öğelerini getirir. Tıklamadan önce ve her adımdan sonra sonucu görmek için kullan.'),
  T('ekran_yazisi', 'Öndeki pencerenin yazısını ya da seçili metni okur. Yazı okumak, özetlemek ve çevirmek için ekrana_bak yerine bunu dene, daha hızlıdır.', { secili: { type: 'BOOLEAN', description: 'Yalnızca seçili metin' } }, []),
  T('tikla', 'Fareyi götürüp tıklar. Mümkünse öğe numarası (no) ver. Yoksa x ve y ver: ekranın sol üstü 0,0, sağ altı 1000,1000.', { no: N('ekrana_bak listesindeki öğe numarası'), x: N('0-1000'), y: N('0-1000'), dugme: { type: 'STRING', enum: ['sol', 'sag', 'cift'] } }, []),
  T('yaz', 'İmlecin olduğu yere klavyeyle metin yazar.', { metin: S('Yazılacak metin') }),
  T('tus', 'Tuş ya da kısayol basar. Örnek: enter, ctrl+c, alt+tab, win+d, volumeup, playpause.', { tuslar: S('+ ile ayrılmış tuşlar') }),
  T('kaydir', 'Fare tekerleğini çevirir. Eksi değer aşağı kaydırır.', { miktar: N('-10 ile 10 arası') }),
  T('bekle', 'Bir pencerenin açılmasını bekler.', { saniye: N('1-10') }),
  T('internette_ara', 'İnternette güncel bilgi araştırır, özet ve kaynak döner.', { soru: S('Aranacak şey') }),
  T('rehberde_ara', 'Öğrenme modunda indirdiğin program rehberlerinde arar. Rehberi olan bir programla ilgili soruda internetten önce bunu dene.', { soru: S('Aranacak konu, birkaç anahtar söz') }),
  T('sayfa_oku', 'Bir web sayfasının metnini okur.', { url: S('Adres') }),
  T('klasor_listele', 'Bir klasörün içindekileri listeler. ~ kullanıcı klasörüdür.', { yol: S('Klasör yolu') }),
  T('dosya_oku', 'Metin dosyası okur.', { yol: S('Dosya yolu') }),
  T('dosya_yaz', 'Metin dosyası oluşturur ya da değiştirir.', { yol: S('Dosya yolu'), icerik: S('Dosyanın tam içeriği') }),
  T('dosya_sil', 'Dosya ya da klasörü geri dönüşüm kutusuna taşır.', { yol: S('Yol') }),
  T('komut_calistir', 'PowerShell komutu çalıştırır. Başka araç yetmiyorsa kullan.', { komut: S('Komut'), neden: S('Kullanıcıya gösterilecek kısa ve dürüst açıklama') }),
  T('not_al', 'Kullanıcının not dosyasına not ekler.', { metin: S('Not') }),
  T('hatirlatici_kur', 'Hatırlatıcı kurar. Ya dakika_sonra ya da saat ver.', { metin: S('Ne hatırlatılacak'), dakika_sonra: N('Kaç dakika sonra'), saat: S('24 saat biçiminde, örnek 15:30'), tarih: S('Belirli bir günse YYYY-AA-GG'), tekrar: { type: 'STRING', enum: ['gun', 'haftaici', 'hafta'] } }, ['metin']),
  T('hatirlatici_listele', 'Kurulu hatırlatıcıları numaralarıyla listeler.'),
  T('hatirlatici_iptal', 'Bir hatırlatıcıyı iptal eder.', { id: S('hatirlatici_listele sonucundaki id') }),
  T('yapilacaklar', 'Kullanıcının yapılacaklar listesi.', { islem: { type: 'STRING', enum: ['listele', 'ekle', 'tamamla'] }, metin: S('Eklenecek ya da tamamlanan iş') }, ['islem']),
  T('hava', 'Hava durumunu getirir.', { sehir: S('Şehir. Boşsa kullanıcının ayarlardaki şehri'), gun: { type: 'STRING', enum: ['bugun', 'yarin'] } }, []),
  T('bilgisayar_durumu', 'Bellek, disk, pil ve açık kalma süresini getirir.'),
  T('odak', 'Odaklanma sayacı başlatır. 0 verilirse bitirir. Bu sürede kullanıcıyı rahatsız etmezsin.', { dakika: N('0-180') }),
  T('bilgisayari_kilitle', 'Windows oturumunu kilitler.'),
  T('pano_oku', 'Kullanıcının kopyaladığı yazıyı okur.'),
  T('pano_yaz', 'Bir yazıyı kullanıcının panosuna kopyalar.', { metin: S('Metin') }),
  T('hatirla', 'Kullanıcı hakkında kalıcı ve işe yarar bir bilgiyi hafızaya yazar. Şifre, kart ya da kimlik numarası yazma.', { bilgi: S('Tek cümlelik bilgi') }),
  T('beceri_ogren', 'Başarıyla bitirdiğin ve tekrar istenebilecek çok adımlı işin tarifini kaydeder.', { ad: S('Kısa ad'), tetikleyici: S('Kullanıcı bunu nasıl ister'), adimlar: S('Kısa adımlar') }),
  T('hareket_yap', 'Karakterine animasyon yaptırır.', { ad: S('Hareket adı') }),
  T('onay_iste', 'Satın alma, ödeme, mesaj ya da e-posta gönderme, hesap ve güvenlik ayarı değiştirme, kalıcı silme gibi adımlardan hemen önce kullanıcıdan onay ister.', { islem: S('Tam olarak ne yapılacağı') }),
];
const CONTROL = new Set(['tikla', 'yaz', 'tus', 'kaydir']);
const sleep = (ms, signal) => new Promise((res, rej) => { const t = setTimeout(res, ms); signal?.addEventListener('abort', () => { clearTimeout(t); rej(new Error('Durduruldu')); }, { once: true }); });
const RED = 'Kullanıcı bu adıma izin vermedi. Başka yoldan deneme, durumu kısaca söyle.';
const GIZLI = 'Bu pencere kullanıcının gizli listesinde. Bakamam ve dokunamam, kullanıcı kendisi yapmalı.';

// Günlüğe içerik değil, yalnızca ne yapıldığı yazılır.
function ozet(name, a) {
  if (name === 'yaz' || name === 'pano_yaz') return `${String(a.metin ?? '').length} harf`;
  if (name === 'dosya_yaz') return `${a.yol} (${String(a.icerik ?? '').length} harf)`;
  return Object.values(a).filter(v => v !== undefined && v !== null && v !== '').join(' · ').replace(/\s+/g, ' ').slice(0, 160);
}

class Tools {
  // host: { store, helper, confirm(text), search(query, signal), ownWindows(), settingsWindow(), passThrough(on), hideFromCapture(on), animate(steps), reward(fact), ek: { hava, durum, odak, kilitle, pano } }
  constructor(host) { this.h = host; }

  async run(name, a, ctx) {
    if (!DECLARATIONS.some(d => d.name === name)) throw new Error('Böyle bir araç yok: ' + name);
    a = { ...a };
    let sonuc = 'hata';
    try { const r = await this.#guarded(name, a, ctx); sonuc = 'tamam'; return r; }
    catch (e) { if (e.message === RED || e.message === GIZLI) sonuc = 'reddedildi'; throw e; }
    finally { this.h.store.logAction(name, ozet(name, a), sonuc); }
  }
  async #guarded(name, a, ctx) {
    const { store, helper } = this.h, level = store.ayarlar.izin;
    const env = { level, tainted: ctx.tainted || (ctx.eski && (name === 'komut_calistir' || name === 'dosya_yaz')), dataDir: safePath(store.dir), metin: ctx.metin };
    if (name === 'pano_oku' && store.ayarlar.gizlilik) throw new Error('Gizlilik modu açık, kopyalanan yazıya bakamam.');
    let point = null;
    if (CONTROL.has(name)) {
      if (store.ayarlar.gizlilik) throw new Error('Gizlilik modu açık, fare ve klavyeyi kullanamam. Kullanıcı isterse Ctrl+Alt+G ile kapatır.');
      if (level === 'dikkatli' && !ctx.controlOk) { await this.#ask('Bu iş için fareni ve klavyeni kullanabilir miyim?', ctx); ctx.controlOk = true; }
      if (name === 'tikla') {
        point = await this.#point(a); env.label = point.ad; env.surec = point.surec;
      } else {
        const w = await this.#front(), isRun = w.surec.toLowerCase() === 'explorer' && w.sinif === '#32770';
        const why = name === 'kaydir' ? null : isRun || SHELLS.test(w.surec) ? `Komut penceresine yazılacak: ${a.metin || a.tuslar}` : riskyKey(name, a, w, ctx);
        if (why) {
          await this.#ask(why, ctx);
          const y = await this.#front(); // onay beklerken başka pencere öne geçmiş olabilir
          if (y.surec !== w.surec || y.baslik !== w.baslik) throw new Error('Onay beklerken öndeki pencere değişti, yazmadım. Tekrar ekrana_bak.');
        }
      }
    }
    const yol = a.yol;
    if (PATHS.has(name)) { a.yol = this.#path(name, yol); this.#keepData(name, a.yol, env.dataDir); }
    if (name === 'dosya_yaz') env.exists = fs.existsSync(a.yol);
    if (name === 'site_ac' || name === 'sayfa_oku') { const why = urlApproval(name, a, ctx); if (why) await this.#ask(why, ctx); }
    const why = needsApproval(name, a, env);
    if (why) {
      await this.#ask(why, ctx);
      if (point) { const p = await this.#point(a); if (p.surec !== point.surec || p.ad !== point.ad) throw new Error('Onay beklerken ekran değişti, tıklamadım. Tekrar ekrana_bak.'); point = p; }
      if (PATHS.has(name) && this.#path(name, yol) !== a.yol) throw new Error('Onay beklerken dosya yolu değişti, dokunmadım.');
    }
    ctx.signal?.throwIfAborted();
    return this['_' + name](a, ctx, point, env);
  }
  async #ask(text, ctx) { if (!await this.h.confirm(text, ctx.signal)) throw new Error(RED); }
  async #point(a) {
    let p;
    this.h.passThrough(true);
    try { p = await this.h.helper.call('nokta', { no: a.no, x: a.x, y: a.y }); } finally { this.h.passThrough(false); }
    if (this.#onOwnWindow(p)) throw new Error('PetPi penceresine tıklanamaz. Kullanıcı kendi ayarlarını kendisi değiştirir.');
    if (isHidden(p, this.h.store.ayarlar.gizliPencereler)) throw new Error(GIZLI);
    return p;
  }
  async #front() {
    const w = await this.h.helper.call('onplan', { haric: process.pid });
    if (this.h.ownWindows().some(x => x.isFocused())) throw new Error('PetPi penceresine yazılamaz.');
    if (isHidden(w, this.h.store.ayarlar.gizliPencereler)) throw new Error(GIZLI);
    return w;
  }
  #onOwnWindow(p) {
    return [this.h.settingsWindow()].filter(Boolean).some(w => { const b = screen.dipToScreenRect(w, w.getBounds()); return p.px >= b.x && p.px < b.x + b.width && p.py >= b.y && p.py < b.y + b.height; });
  }
  // Silinen şey bir kısayol klasörüyse hedefi değil kendisi silinsin diye yalnızca üst klasör çözülür.
  #path(name, yol) { if (name !== 'dosya_sil') return safePath(yol); safePath(yol); const f = expand(yol); return path.join(safePath(path.dirname(f)), path.basename(f)); }
  // Petin ayarlarını ve hafızasını yapay zekâ dosya araçlarıyla değiştiremez; izinlerini kendi açamaz.
  #keepData(name, f, dir) {
    if ((name === 'dosya_yaz' || name === 'dosya_sil') && (f === dir || inside(f, dir)) && !inside(f, path.join(dir, 'dosyalar'))) throw new Error('PetPi kendi ayar ve hafıza dosyalarını böyle değiştiremez. Yeni dosyalar için ' + path.join(dir, 'dosyalar') + ' klasörünü kullan.');
  }
  // Ekrana bakma izni: kapalı, her seferinde sor ya da açık. Kullanıcı kendisi "ekranıma bak" dediyse ayrıca sorulmaz.
  async #screenOk(ctx) {
    const a = this.h.store.ayarlar;
    if (a.gizlilik) throw new Error('Gizlilik modu açık, ekrana bakamam. Kullanıcı isterse Ctrl+Alt+G ile kapatır.');
    if (a.ekran === 'kapali') throw new Error('Kullanıcı ekrana bakmayı kapattı. Ayarlar, İzinler bölümünden açabilir.');
    if (a.ekran === 'sor' && !ctx.ekranOk && !asksScreen(ctx.metin)) await this.#ask('Bu iş için ekranına bakabilir miyim? Görüntü Google Gemini\'ye gider.', ctx);
    ctx.ekranOk = true;
  }

  async _uygulama_ac({ ad }) {
    const hit = await findApp(ad);
    if (!hit) throw new Error(`"${ad}" adında bir uygulama bulamadım.`);
    await new Promise((res, rej) => execFile(BIN.explorer, ['shell:AppsFolder\\' + hit.id], e => e && e.code === 'ENOENT' ? rej(e) : res()));
    return `${hit.ad} açıldı`;
  }
  async _site_ac({ url }) {
    if (!/^[a-z]+:/i.test(url)) url = 'https://' + url;
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) throw new Error('Yalnızca web adresi açılabilir.');
    await shell.openExternal(u.href); return 'Açıldı';
  }
  async _windows_ayari_ac({ uri }) {
    if (!/^ms-settings:[a-z0-9-]*$/i.test(uri)) throw new Error('Geçersiz ayar adresi.');
    await shell.openExternal(uri); return 'Ayar sayfası açıldı. Şimdi ekrana_bak.';
  }
  async _ekrana_bak(_, ctx) {
    await this.#screenOk(ctx);
    ctx.tainted = true; // ekrandaki yazılar da dış içerik sayılır
    const { helper, store } = this.h, g = { haric: process.pid, gizli: store.ayarlar.gizliPencereler };
    this.h.hideFromCapture(true); await sleep(80, ctx.signal);
    try {
      const e = await helper.call('ekran', { ...g, alan: store.ayarlar.ekranAlan }), r = await helper.call('ogeler', g);
      return { ...r, ...(e.gizlenen ? { not: `${e.gizlenen} gizli pencere karartıldı.` } : {}), _jpeg: e.jpeg };
    } finally { this.h.hideFromCapture(false); }
  }
  async _ekran_yazisi({ secili }, ctx) {
    await this.#screenOk(ctx);
    ctx.tainted = true;
    const r = await this.h.helper.call('yazi', { haric: process.pid, gizli: this.h.store.ayarlar.gizliPencereler, secili: !!secili });
    if (r.gizli) throw new Error(GIZLI);
    return r;
  }
  async _tikla(a, ctx, p) {
    this.h.passThrough(true);
    try { await this.h.helper.call('tikla', { px: p.px, py: p.py, dugme: a.dugme || 'sol' }); } finally { this.h.passThrough(false); }
    await sleep(500, ctx.signal); return `Tıklandı: ${p.ad || 'nokta'}`;
  }
  async _yaz({ metin }) { return this.h.helper.call('yaz', { metin: String(metin).slice(0, 3000) }); }
  async _tus({ tuslar }, ctx) { const r = await this.h.helper.call('tus', { tuslar }); await sleep(300, ctx.signal); return r; }
  async _kaydir({ miktar }, ctx) { const r = await this.h.helper.call('kaydir', { miktar: Math.max(-10, Math.min(10, miktar | 0)) }); await sleep(250, ctx.signal); return r; }
  async _bekle({ saniye }, ctx) { await sleep(Math.max(1, Math.min(10, saniye | 0)) * 1000, ctx.signal); return 'Beklendi'; }
  async _internette_ara({ soru }, ctx) { ctx.tainted = true; return this.h.search(soru, ctx.signal); }
  async _rehberde_ara({ soru }, ctx) { ctx.tainted = true; const r = this.h.rehber(soru); return r.length ? r : 'Rehberlerimde bu konuda bir şey yok.'; }
  async _sayfa_oku({ url }, ctx) { ctx.tainted = true; return readPage(url, ctx.signal); }
  async _klasor_listele({ yol }) {
    const list = await fs.promises.readdir(yol, { withFileTypes: true });
    return { toplam: list.length, icerik: list.slice(0, 200).map(e => e.name + (e.isDirectory() ? '/' : '')) };
  }
  async _dosya_oku({ yol }, ctx) {
    const f = yol, st = await fs.promises.stat(f);
    if (!st.isFile() || st.size > 2e6) throw new Error('Yalnızca 2 MB altındaki metin dosyaları okunabilir.');
    const b = await fs.promises.readFile(f);
    if (b.includes(0)) throw new Error('Bu bir metin dosyası değil.');
    ctx.tainted = true; return { metin: b.toString('utf8').slice(0, 20000), kesildi: b.length > 20000 };
  }
  async _dosya_yaz({ yol, icerik }, ctx, p, env) { // 'wx': sorulurken olmayan dosya sonradan çıktıysa üzerine yazma
    await fs.promises.mkdir(path.dirname(yol), { recursive: true });
    await fs.promises.writeFile(yol, String(icerik), { flag: env.exists ? 'w' : 'wx' }); return 'Yazıldı: ' + yol;
  }
  async _dosya_sil({ yol }) {
    const f = yol;
    if (f === path.parse(f).root || f === os.homedir() || inside(os.homedir(), f) || path.dirname(f) === os.homedir() || /^[a-z]:\\(windows|program files|programdata|users\\[^\\]+$)/i.test(f)) throw new Error('Bu konum silinemez.');
    await shell.trashItem(f); return 'Geri dönüşüm kutusuna taşındı';
  }
  _komut_calistir({ komut }, ctx) {
    ctx.tainted = true;
    return new Promise((res, rej) => execFile(BIN.powershell, ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; ' + komut], { timeout: 60000, windowsHide: true, signal: ctx.signal, maxBuffer: 4e6 },
      (e, out, err) => e && !out ? rej(new Error((err || e.message).slice(0, 800))) : res({ cikti: out.slice(0, 6000), hata: (err || '').slice(0, 800) || undefined })));
  }
  async _not_al({ metin }) { this.h.store.addNote(metin); return 'Not alındı'; }
  async _hatirlatici_kur({ metin, dakika_sonra, saat, tarih, tekrar }) {
    let z;
    if (dakika_sonra > 0) z = Date.now() + dakika_sonra * 60e3;
    else if (saat) z = sonrakiSaat(saat, { tarih, tekrar });
    if (!(z > Date.now())) throw new Error('Zaman geçmişte ya da eksik. dakika_sonra ya da saat ver.');
    const h = this.h.store.addReminder(metin, z, saat && tekrar);
    return { kuruldu: new Date(h.zaman).toLocaleString('tr-TR', { dateStyle: 'full', timeStyle: 'short' }), tekrar: h.tekrar || 'yok' };
  }
  async _hatirlatici_listele() { return this.h.store.hatirlaticilar.map(h => ({ id: h.id, metin: h.metin, zaman: new Date(h.zaman).toLocaleString('tr-TR'), tekrar: h.tekrar })); }
  async _hatirlatici_iptal({ id }) { if (!this.h.store.removeReminder(id)) throw new Error('Böyle bir hatırlatıcı yok. Önce hatirlatici_listele.'); return 'İptal edildi'; }
  async _yapilacaklar({ islem, metin }) {
    const { store } = this.h;
    if (islem === 'ekle') { store.addTodo(metin); return 'Eklendi'; }
    if (islem === 'tamamla') { const t = store.doneTodo(metin); if (!t) throw new Error('Listede böyle bir iş yok.'); return 'Tamamlandı: ' + t.metin; }
    return store.yapilacaklar.filter(t => !t.bitti).map(t => t.metin);
  }
  async _hava({ sehir, gun }, ctx) { return this.h.ek.hava(sehir, gun, ctx.signal); }
  async _bilgisayar_durumu() { return this.h.ek.durum(); }
  async _odak({ dakika }) { return this.h.ek.odak(Math.max(0, Math.min(180, dakika | 0))); }
  async _bilgisayari_kilitle() { return this.h.ek.kilitle(); }
  async _pano_oku(_, ctx) {
    ctx.tainted = true; return { metin: this.h.ek.pano().slice(0, 12000) || '(boş)' };
  }
  async _pano_yaz({ metin }) { this.h.ek.pano(String(metin).slice(0, 50000)); return 'Kopyalandı, kullanıcı Ctrl+V ile yapıştırabilir'; }
  async _hatirla({ bilgi }) { return this.h.reward(bilgi) ? 'Aklımda' : 'Bunu zaten biliyordum'; }
  async _beceri_ogren({ ad, tetikleyici, adimlar }) { this.h.store.addSkill(ad, tetikleyici, adimlar); return 'Öğrenildi'; }
  async _hareket_yap({ ad }) { const s = resolveMove(ad, this.h.store.ayarlar.animasyonlar); if (!s) throw new Error('Böyle bir hareket yok.'); this.h.animate(s); return 'Yapıldı'; }
  async _onay_iste() { return 'Kullanıcı onayladı'; }
}

let apps = null;
async function findApp(ad) {
  if (process.platform !== 'win32') throw new Error('Uygulama açma yalnızca Windows üzerinde çalışır.');
  if (!apps || Date.now() - apps.t > 600e3) {
    const out = await new Promise((res, rej) => execFile(BIN.powershell, ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | ConvertTo-Json -Compress'], { windowsHide: true, timeout: 30000, maxBuffer: 4e6 }, (e, o) => e ? rej(e) : res(o)));
    apps = { t: Date.now(), list: [JSON.parse(out)].flat().map(x => ({ ad: x.Name, id: x.AppID })) };
  }
  return matchApp(ad, apps.list);
}
const ALIAS = { 'hesap makinesi': 'calculator', 'not defteri': 'notepad', 'dosya gezgini': 'file explorer', ayarlar: 'settings', krom: 'chrome' };
function matchApp(ad, list) {
  const low = s => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').trim();
  const strip = low(ad).replace(/['’].*$/, '');
  const forms = [...new Set([strip, strip.replace(/ ?(y|n)?[iuü]$/, ''), low(ALIAS[ad.toLocaleLowerCase('tr')] || '')])].filter(f => f.length > 1);
  for (const test of [(n, f) => n === f, (n, f) => n.split(/\s+/).includes(f), (n, f) => n.startsWith(f), (n, f) => f.length > 3 && n.includes(f)])
    for (const f of forms) { const hit = list.filter(x => test(low(x.ad), f)).sort((x, y) => x.ad.length - y.ad.length)[0]; if (hit) return hit; }
  return null;
}
module.exports = { Tools, DECLARATIONS, needsApproval, riskyKey, matchApp, findApp, CONTROL };
