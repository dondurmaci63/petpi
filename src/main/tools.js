// Petin senin için yapabildiği işler ve güvenlik kuralları.
const { shell, screen } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { readPage } = require('./web');
const { resolve: resolveMove } = require('../shared/moves');

const S = d => ({ type: 'STRING', description: d }), N = d => ({ type: 'INTEGER', description: d });
const T = (name, description, properties = {}, required = Object.keys(properties)) => ({ name, description, ...(Object.keys(properties).length ? { parameters: { type: 'OBJECT', properties, required } } : {}) });

const DECLARATIONS = [
  T('uygulama_ac', 'Bilgisayarda kurulu bir uygulamayı adıyla açar.', { ad: S('Uygulama adı') }),
  T('site_ac', 'Kullanıcının tarayıcısında bir web adresi açar.', { url: S('https adresi') }),
  T('windows_ayari_ac', 'Windows Ayarlar uygulamasının doğru sayfasını doğrudan açar. Ayar değiştirirken önce bunu kullan. Örnek: ms-settings:display, ms-settings:nightlight, ms-settings:bluetooth, ms-settings:sound, ms-settings:personalization-colors, ms-settings:powersleep.', { uri: S('ms-settings: ile başlayan adres') }),
  T('ekrana_bak', 'Ekran görüntüsünü ve öndeki pencerenin numaralı öğelerini getirir. Tıklamadan önce ve her adımdan sonra sonucu görmek için kullan.'),
  T('tikla', 'Fareyi götürüp tıklar. Mümkünse öğe numarası (no) ver. Yoksa x ve y ver: ekranın sol üstü 0,0, sağ altı 1000,1000.', { no: N('ekrana_bak listesindeki öğe numarası'), x: N('0-1000'), y: N('0-1000'), dugme: { type: 'STRING', enum: ['sol', 'sag', 'cift'] } }, []),
  T('yaz', 'İmlecin olduğu yere klavyeyle metin yazar.', { metin: S('Yazılacak metin') }),
  T('tus', 'Tuş ya da kısayol basar. Örnek: enter, ctrl+c, alt+tab, win+d, volumeup, playpause.', { tuslar: S('+ ile ayrılmış tuşlar') }),
  T('kaydir', 'Fare tekerleğini çevirir. Eksi değer aşağı kaydırır.', { miktar: N('-10 ile 10 arası') }),
  T('bekle', 'Bir pencerenin açılmasını bekler.', { saniye: N('1-10') }),
  T('internette_ara', 'İnternette güncel bilgi araştırır, özet ve kaynak döner.', { soru: S('Aranacak şey') }),
  T('sayfa_oku', 'Bir web sayfasının metnini okur.', { url: S('Adres') }),
  T('klasor_listele', 'Bir klasörün içindekileri listeler. ~ kullanıcı klasörüdür.', { yol: S('Klasör yolu') }),
  T('dosya_oku', 'Metin dosyası okur.', { yol: S('Dosya yolu') }),
  T('dosya_yaz', 'Metin dosyası oluşturur ya da değiştirir.', { yol: S('Dosya yolu'), icerik: S('Dosyanın tam içeriği') }),
  T('dosya_sil', 'Dosya ya da klasörü geri dönüşüm kutusuna taşır.', { yol: S('Yol') }),
  T('komut_calistir', 'PowerShell komutu çalıştırır. Başka araç yetmiyorsa kullan.', { komut: S('Komut'), neden: S('Kullanıcıya gösterilecek kısa ve dürüst açıklama') }),
  T('not_al', 'Kullanıcının not dosyasına not ekler.', { metin: S('Not') }),
  T('hatirlatici_kur', 'Belirli bir süre sonrası için hatırlatıcı kurar.', { metin: S('Ne hatırlatılacak'), dakika_sonra: N('Kaç dakika sonra') }),
  T('hatirla', 'Kullanıcı hakkında kalıcı ve işe yarar bir bilgiyi hafızaya yazar. Şifre, kart ya da kimlik numarası yazma.', { bilgi: S('Tek cümlelik bilgi') }),
  T('beceri_ogren', 'Başarıyla bitirdiğin ve tekrar istenebilecek çok adımlı işin tarifini kaydeder.', { ad: S('Kısa ad'), tetikleyici: S('Kullanıcı bunu nasıl ister'), adimlar: S('Kısa adımlar') }),
  T('hareket_yap', 'Karakterine animasyon yaptırır.', { ad: S('Hareket adı') }),
  T('onay_iste', 'Satın alma, ödeme, mesaj ya da e-posta gönderme, hesap ve güvenlik ayarı değiştirme, kalıcı silme gibi adımlardan hemen önce kullanıcıdan onay ister.', { islem: S('Tam olarak ne yapılacağı') }),
];
const CONTROL = new Set(['tikla', 'yaz', 'tus', 'kaydir']);
const RISKY_LABEL = /(^|[^\p{L}])(sil|kaldır|satın al|öde|ödeme|sipariş|gönder|paylaş|yayınla|onayla|sıfırla|biçimlendir|devre dışı|oturumu kapat|delete|remove|uninstall|buy|pay|purchase|order|send|submit|publish|reset|format|disable|withdraw|transfer|çek|aktar)([^\p{L}]|$)/iu;
const SECRET_PATH = /(\.env|\.ssh|\.pem|\.key|\.kdbx|api.?key|secret|credential|token|şifre|sifre|parola|password|wallet|cüzdan|login data|cookies)/i;
const DESTRUCTIVE = /(remove-|del\b|erase|rd\b|rmdir|rm\b|format|clear-|stop-computer|restart-computer|shutdown|reg\b|set-itemproperty|new-itemproperty|invoke-(expression|webrequest|restmethod)|iex|iwr|curl|wget|start-process|set-executionpolicy|bcdedit|diskpart|net\s+user|-enc|mppreference|out-file|set-content|move-item|>|&)/i;
const SHELLS = /^(cmd|powershell|pwsh|windowsterminal|openconsole|conhost|wt|regedit)$/i;

const expand = p => path.resolve(String(p).replace(/^~(?=$|[\\/])/, os.homedir()));
const inside = (p, dir) => { const r = path.relative(dir, p); return r !== '' && !r.startsWith('..') && !path.isAbsolute(r); };
const sleep = (ms, signal) => new Promise((res, rej) => { const t = setTimeout(res, ms); signal?.addEventListener('abort', () => { clearTimeout(t); rej(new Error('Durduruldu')); }, { once: true }); });

// Dosya, komut ve etiket kuralları. Metin dönerse kullanıcıya sorulur.
function needsApproval(name, a, { level, tainted, dataDir, label, exists }) {
  if (name === 'onay_iste') return a.islem;
  if (name === 'dosya_sil') return `Geri dönüşüm kutusuna taşınacak: ${a.yol}`;
  if (name === 'komut_calistir') return level !== 'serbest' || tainted || DESTRUCTIVE.test(a.komut) ? `${a.neden || 'Komut çalıştırılacak'}\n${a.komut}` : null;
  if (name === 'dosya_yaz') return level === 'serbest' && !tainted && !exists ? null : !exists && !tainted && inside(expand(a.yol), dataDir) ? null : `${exists ? 'Dosyanın üzerine yazılacak' : 'Dosya oluşturulacak'}: ${a.yol}`;
  if (name === 'dosya_oku' && SECRET_PATH.test(a.yol)) return `Gizli bilgi içerebilecek bir dosya okunup yapay zekâya gönderilecek: ${a.yol}`;
  if (name === 'tikla' && RISKY_LABEL.test(label || '')) return `Şu düğmeye basılacak: "${label.slice(0, 80)}"`;
  return null;
}

// Enter ve boşluk da bir düğmeye basmaktır; Delete dosya siler; Başlat araması komut çalıştırabilir.
function riskyKey(name, a, w) {
  const keys = name === 'tus' ? String(a.tuslar).toLowerCase().split('+').map(k => k.trim()) : [];
  if ((keys.includes('enter') || keys.includes('space') || (name === 'yaz' && /\n/.test(a.metin))) && RISKY_LABEL.test(w.odak || '')) return `Şu düğmeye basılacak: "${w.odak.slice(0, 80)}"`;
  if (keys.includes('delete') && /^explorer$/i.test(w.surec)) return `Seçili dosyalar silinecek (${w.baslik || 'Dosya Gezgini'})`;
  if (name === 'yaz' && /^(searchhost|searchapp|searchui|startmenuexperiencehost)$/i.test(w.surec) && /[\\/:]|shutdown|powershell|cmd|\.exe/i.test(a.metin)) return `Başlat aramasına yazılacak: ${a.metin}`;
  return null;
}

class Tools {
  // host: { store, helper, confirm(text), search(query, signal), ownWindows(), settingsWindow(), passThrough(on), hideFromCapture(on), animate(steps), reward(fact) }
  constructor(host) { this.h = host; }

  async run(name, a, ctx) {
    const { store, helper } = this.h, level = store.ayarlar.izin;
    if (!DECLARATIONS.some(d => d.name === name)) throw new Error('Böyle bir araç yok: ' + name);
    a = a || {};
    const env = { level, tainted: ctx.tainted, dataDir: store.dir };
    let point = null;
    if (CONTROL.has(name)) {
      if (level === 'dikkatli' && !ctx.controlOk) { await this.#ask('Bu iş için fareni ve klavyeni kullanabilir miyim?', ctx); ctx.controlOk = true; }
      if (name === 'tikla') {
        this.h.passThrough(true);
        try { point = await helper.call('nokta', { no: a.no, x: a.x, y: a.y }); } finally { this.h.passThrough(false); }
        if (this.#onOwnWindow(point)) throw new Error('PetPi penceresine tıklanamaz. Kullanıcı kendi ayarlarını kendisi değiştirir.');
        env.label = point.ad;
      } else {
        const w = await helper.call('onplan', { haric: process.pid });
        if (this.h.ownWindows().some(x => x.isFocused())) throw new Error('PetPi penceresine yazılamaz.');
        const isRun = w.surec.toLowerCase() === 'explorer' && w.sinif === '#32770';
        if (name !== 'kaydir' && (isRun || SHELLS.test(w.surec))) await this.#ask(`Komut penceresine yazılacak: ${a.metin || a.tuslar}`, ctx);
        else { const r = riskyKey(name, a, w); if (r) await this.#ask(r, ctx); }
      }
    }
    if (name === 'dosya_yaz') env.exists = fs.existsSync(expand(a.yol));
    const why = needsApproval(name, a, env);
    if (why) await this.#ask(why, ctx);
    ctx.signal?.throwIfAborted();
    return this['_' + name](a, ctx, point);
  }
  async #ask(text, ctx) {
    if (!await this.h.confirm(text, ctx.signal)) throw new Error('Kullanıcı bu adıma izin vermedi. Başka yoldan deneme, durumu kısaca söyle.');
  }
  #onOwnWindow(p) {
    return [this.h.settingsWindow()].filter(Boolean).some(w => { const b = screen.dipToScreenRect(w, w.getBounds()); return p.px >= b.x && p.px < b.x + b.width && p.py >= b.y && p.py < b.y + b.height; });
  }

  async _uygulama_ac({ ad }) {
    const hit = await findApp(ad);
    if (!hit) throw new Error(`"${ad}" adında bir uygulama bulamadım.`);
    await new Promise((res, rej) => execFile('explorer.exe', ['shell:AppsFolder\\' + hit.id], e => e && e.code === 'ENOENT' ? rej(e) : res()));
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
    ctx.tainted = true; // ekrandaki yazılar da dış içerik sayılır
    const { helper } = this.h, r = await helper.call('ogeler', { haric: process.pid });
    this.h.hideFromCapture(true); await sleep(80, ctx.signal);
    try { const e = await helper.call('ekran'); return { ...r, _jpeg: e.jpeg }; } finally { this.h.hideFromCapture(false); }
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
  async _sayfa_oku({ url }, ctx) { ctx.tainted = true; return readPage(url, ctx.signal); }
  async _klasor_listele({ yol }) {
    const list = await fs.promises.readdir(expand(yol), { withFileTypes: true });
    return { toplam: list.length, icerik: list.slice(0, 200).map(e => e.name + (e.isDirectory() ? '/' : '')) };
  }
  async _dosya_oku({ yol }, ctx) {
    const f = expand(yol), st = await fs.promises.stat(f);
    if (!st.isFile() || st.size > 2e6) throw new Error('Yalnızca 2 MB altındaki metin dosyaları okunabilir.');
    const b = await fs.promises.readFile(f);
    if (b.includes(0)) throw new Error('Bu bir metin dosyası değil.');
    ctx.tainted = true; return { metin: b.toString('utf8').slice(0, 20000), kesildi: b.length > 20000 };
  }
  async _dosya_yaz({ yol, icerik }) { const f = expand(yol); await fs.promises.mkdir(path.dirname(f), { recursive: true }); await fs.promises.writeFile(f, icerik); return 'Yazıldı: ' + f; }
  async _dosya_sil({ yol }) {
    const f = expand(yol);
    if (f === path.parse(f).root || f === os.homedir() || inside(os.homedir(), f) || /^[a-z]:\\(windows|program files)/i.test(f)) throw new Error('Bu konum silinemez.');
    await shell.trashItem(f); return 'Geri dönüşüm kutusuna taşındı';
  }
  _komut_calistir({ komut }, ctx) {
    ctx.tainted = true;
    return new Promise((res, rej) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; ' + komut], { timeout: 60000, windowsHide: true, signal: ctx.signal, maxBuffer: 4e6 },
      (e, out, err) => e && !out ? rej(new Error((err || e.message).slice(0, 800))) : res({ cikti: out.slice(0, 6000), hata: (err || '').slice(0, 800) || undefined })));
  }
  async _not_al({ metin }) { this.h.store.addNote(metin); return 'Not alındı'; }
  async _hatirlatici_kur({ metin, dakika_sonra }) { if (!(dakika_sonra > 0)) throw new Error('Süre sıfırdan büyük olmalı.'); this.h.store.addReminder(metin, Date.now() + dakika_sonra * 60e3); return 'Kuruldu'; }
  async _hatirla({ bilgi }) { return this.h.reward(bilgi) ? 'Aklımda' : 'Bunu zaten biliyordum'; }
  async _beceri_ogren({ ad, tetikleyici, adimlar }) { this.h.store.addSkill(ad, tetikleyici, adimlar); return 'Öğrenildi'; }
  async _hareket_yap({ ad }) { const s = resolveMove(ad, this.h.store.ayarlar.animasyonlar); if (!s) throw new Error('Böyle bir hareket yok.'); this.h.animate(s); return 'Yapıldı'; }
  async _onay_iste() { return 'Kullanıcı onayladı'; }
}

let apps = null;
async function findApp(ad) {
  if (process.platform !== 'win32') throw new Error('Uygulama açma yalnızca Windows üzerinde çalışır.');
  if (!apps || Date.now() - apps.t > 600e3) {
    const out = await new Promise((res, rej) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | ConvertTo-Json -Compress'], { windowsHide: true, timeout: 30000, maxBuffer: 4e6 }, (e, o) => e ? rej(e) : res(o)));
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
