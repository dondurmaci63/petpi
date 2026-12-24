// Güvenlik kuralları tek yerde. Bir kural metin döndürürse kullanıcıya sorulur; null serbest demektir.
// Ana ilke: yapay zekâ yanılabilir ya da bir sayfadaki yazıya kanabilir. Zarar verebilecek her adımda son söz kullanıcının.
const fs = require('fs');
const path = require('path');
const os = require('os');

// Tam yol kullanılır; aynı adlı sahte bir program araya giremez.
const SYS = process.env.SystemRoot || 'C:\\Windows';
const BIN = { powershell: path.join(SYS, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), explorer: path.join(SYS, 'explorer.exe'), rundll32: path.join(SYS, 'System32', 'rundll32.exe') };

const RISKY_LABEL = /(^|[^\p{L}])(sil|kaldır|satın al|öde|ödeme|sipariş|gönder|paylaş|yayınla|onayla|sıfırla|biçimlendir|devre dışı|oturumu kapat|delete|remove|uninstall|buy|pay|purchase|order|send|submit|publish|reset|format|disable|withdraw|transfer|çek|aktar|izin ver|kabul et|allow|accept|approve|authorize|run anyway|yine de çalıştır)([^\p{L}]|$)/iu;
const SECRET_PATH = /(\.env|\.ssh|\.pem|\.key|\.kdbx|\.pfx|\.p12|\.ppk|\.ovpn|\.aws|\.azure|\.kube|\.gnupg|\.git-credentials|\.npmrc|\.netrc|\.docker|id_(rsa|ed25519|ecdsa)|api.?key|secret|credential|token|şifre|sifre|parola|password|passwd|wallet|cüzdan|cuzdan|seed|mnemonic|kurtarma|recovery|binance|kripto|crypto|login data|cookies|[\\/]appdata([\\/]|$)|[\\/]system32[\\/]config)/i;
const EXEC_FILE = /(\.(exe|msi|bat|cmd|com|ps1|psm1|psd1|vbs|vbe|js|jse|mjs|cjs|wsf|wsh|hta|lnk|url|scr|pif|reg|cpl|dll|sys|jar|py|pyw|inf|chm|xll|xlam|docm|xlsm|pptm|application|appref-ms|settingcontent-ms|library-ms|theme|iso|img|vhd|vhdx))\s*\.*\s*$/i;
const SHELLS = /^(cmd|powershell|powershell_ise|pwsh|windowsterminal|openconsole|conhost|wt|regedit|mmc|mintty|bash|wsl|ubuntu|debian|python\w*|node|alacritty|wezterm-gui|hyper|putty|code|cursor|devenv|idea64|pycharm64)$/i;
const START = /^(searchhost|searchapp|searchui|startmenuexperiencehost|powertoys\.powerlauncher)$/i;
const BROWSER = /^(chrome|msedge|firefox|opera|brave|vivaldi|yandex|browser|arc|iexplore)$/i;
const CHAT_APP = /^(whatsapp\w*|telegram|discord\w*|slack|ms-?teams|teams|signal|messenger|skype|zoom|viber|outlook|olk|hxoutlook|thunderbird)$/i;
const CHAT_TITLE = /(whatsapp|telegram|discord|slack|messenger|gmail|outlook|instagram|microsoft teams|linkedin|gelen kutusu|inbox|sohbet)/i;

const expand = p => path.resolve(String(p).replace(/^~(?=$|[\\/])/, os.homedir()));
const inside = (p, dir) => { const r = path.relative(dir, p); return r !== '' && !r.startsWith('..') && !path.isAbsolute(r); };
// Kısayol, bağlantı ve kısa adların ardındaki gerçek yol. Dosya henüz yoksa var olan en yakın klasörden hesaplanır.
function real(p) {
  let head = p, tail = '';
  for (;;) {
    try { return path.join(fs.realpathSync.native(head), tail); } catch { /* bir üst klasörü dene */ }
    const up = path.dirname(head);
    if (up === head) return p;
    tail = path.join(path.basename(head), tail); head = up;
  }
}
// Ağ yolları Windows kimlik bilgisini karşı tarafa sızdırabilir; ":" gizli veri akışı açar.
function safePath(yol) {
  const s = String(yol ?? '').trim();
  if (!s || s.includes('\0')) throw new Error('Dosya yolu geçersiz.');
  if (/^[\\/]{2}/.test(s) || /^file:/i.test(s) || s.replace(/^[a-z]:/i, '').includes(':')) throw new Error('Ağ ve aygıt yolları kapalı, yalnızca bu bilgisayardaki dosyalar kullanılabilir.');
  const r = real(expand(s));
  if (/^[\\/]{2}/.test(r)) throw new Error('Bu dosya ağdaki bir yere çıkıyor, açılamaz.');
  return r;
}

// Küçük harf ve i/ı/İ ayrımı olmadan karşılaştırma. Yardimci.cs içindeki Sade ile aynı olmalı.
const sade = s => String(s || '').replace(/[İIı]/g, 'i').toLowerCase();
const isHidden = (w, list) => { const t = sade((w?.baslik || '') + '\n' + (w?.surec || '')); return list.some(k => k.trim().length > 1 && t.includes(sade(k.trim()))); };

// Kullanıcının kendi cümlesinde ekranına bakılmasını istemesi izin yerine geçer.
const asksScreen = t => { const s = sade(t); return /(^|\s)(ekran(im|imda|ima|imi|imdaki|a|i|da|daki)?|bu (sayfa|pencere|yazi)(yi|da|de|daki|deki|ya|ye)?|seçtiğim\S*|seçili \S+)(?=\s|$|[.,?!])/.test(s) && /(^|\s)(bak|oku|gör|cevir|çevir|özetle|anlat|acikla|açikla|yardim|ne var|ne yaz|neler var|ne diyor|incele|kontrol et)/.test(s); };
const asksClipboard = t => /(pano|kopyala(dığım|dıklarım|nan))/i.test(t || '');

// --- Web adresleri ---
const LOCAL_HOST = /(^|\.)(localhost|local|lan|home|internal|intranet|corp|arpa)$/i;
const isLocalHost = h => { const { isPrivate } = require('./web'), net = require('net'), x = h.replace(/^\[|\]$/g, ''); return net.isIP(x) ? isPrivate(x) : LOCAL_HOST.test(x) || !x.includes('.'); };
const toUrl = u => new URL(/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^[\w.-]+:\d/.test(u) ? u : 'https://' + u);
function hostsIn(text) { return (String(text || '').toLowerCase().match(/(?:[\p{L}\d-]+\.)+\p{L}{2,}/gu) || []); }
// Adres kullanıcının cümlesinde geçiyor mu ("hepsiburada'yı aç" ya da "ornek.com")
function userMeant(host, text) {
  host = host.toLowerCase().replace(/^www\./, '');
  if (hostsIn(text).some(h => { h = h.replace(/^www\./, ''); return host === h || host.endsWith('.' + h); })) return true;
  const m = host.match(/(?:^|\.)([a-z0-9-]{3,})\.(?:com|org|net|tr|com\.tr|org\.tr|gov\.tr|edu\.tr)$/);
  return !!m && !['com', 'org', 'net', 'gov', 'edu'].includes(m[1]) && String(text || '').toLowerCase().split(/[^\p{L}\d-]+/u).includes(m[1]);
}
const cleanUrl = u => { const x = toUrl(u); x.hash = ''; return x.href.replace(/\/$/, ''); };
// Dış içerik okunduktan sonra, modelin kendi kurduğu bir adres bilgini dışarı taşıyabilir. Kaynaklarda aynen geçen adres taşıyamaz.
function urlApproval(name, a, ctx) {
  let u; try { u = toUrl(a.url); } catch { throw new Error('Geçersiz adres.'); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('Yalnızca web adresi açılabilir.');
  if (u.username || u.password) throw new Error('İçinde kullanıcı adı ya da şifre olan adres açılamaz.');
  const meant = userMeant(u.hostname, ctx.metin), goster = u.href.length > 300 ? u.href.slice(0, 300) + '… (uzun adres)' : u.href;
  if (name === 'site_ac' && isLocalHost(u.hostname) && !hostsIn(ctx.metin).includes(u.hostname)) return `Ev ağındaki ya da bu bilgisayardaki bir adres açılacak: ${goster}`;
  if (!ctx.tainted || meant) return null;
  const seen = (ctx.adresler || new Set()).has(cleanUrl(a.url));
  if (name === 'sayfa_oku' ? seen : ctx.arama?.has(cleanUrl(a.url))) return null;
  return `Senin söylemediğin bir adres açılacak: ${goster}`;
}
function collectUrls(set, value) {
  for (const m of JSON.stringify(value ?? '').matchAll(/https?:\/\/[^\s"'<>\\)\]]+/g)) { if (set.size > 3000) return; try { set.add(cleanUrl(m[0].replace(/[.,;:!?]+$/, ''))); } catch { /* bozuk adres */ } }
}

// --- PowerShell: yalnızca bakan komutlar sorulmadan çalışır, kalan her şey sorulur ---
const LOOK = /^(get-(date|process|service|computerinfo|volume|psdrive|disk|physicaldisk|netadapter|netipaddress|netconnectionprofile|ciminstance|hotfix|culture|timezone|uptime|startapps|printer|appxpackage|random|host)|select-object|sort-object|measure-object|format-table|format-list|out-string|convertto-json|hostname|ipconfig|systeminfo)(\s|$)/i;
function onlyLooks(komut) {
  const k = String(komut || '').trim();
  if (!k || !/^[\p{L}\d\s\-_.,:*|'"/%=]+$/u.test(k) || /[\r\n]/.test(k) || /\/\//.test(k)) return false;
  if (/\s-(com|cim|cn|cr|se|u|inp|pipelinev|includeu)\w*/i.test(k)) return false; // başka bilgisayara bağlanma, kimlik
  return k.split('|').every(p => LOOK.test(p.trim()));
}

function needsApproval(name, a, env) {
  const { level, tainted, dataDir, label, exists, surec, metin } = env;
  if (name === 'onay_iste') return String(a.islem || 'Bu adım').slice(0, 2000);
  if (name === 'dosya_sil') return `Geri dönüşüm kutusuna taşınacak: ${a.yol}`;
  if (name === 'komut_calistir') return level === 'serbest' && !tainted && onlyLooks(a.komut) ? null : `Bilgisayarında bir komut çalışacak.\nPetin açıklaması: ${a.neden || 'yok'}\n${a.komut}`;
  if (name === 'dosya_yaz') {
    const f = expand(a.yol), own = inside(f, path.join(dataDir, 'dosyalar'));
    if (exists) return `Dosyanın üzerine yazılacak: ${f}`;
    if (EXEC_FILE.test(f) || /^\./.test(path.basename(f)) || /[\\/]startup[\\/]|[\\/]başlangıç[\\/]/i.test(f)) return `Çalıştırılabilir ya da ayar niteliğinde bir dosya oluşturulacak: ${f}`;
    if (SECRET_PATH.test(f) && !own) return `Önemli bir klasöre dosya yazılacak: ${f}`;
    return own || (level === 'serbest' && !tainted) ? null : `Dosya oluşturulacak: ${f}`;
  }
  if (name === 'dosya_oku' && SECRET_PATH.test(a.yol)) return `Gizli bilgi içerebilecek bir dosya okunup yapay zekâya gönderilecek: ${a.yol}`;
  if (name === 'klasor_listele' && SECRET_PATH.test(a.yol)) return `Gizli bilgi içerebilecek bir klasörün listesi yapay zekâya gönderilecek: ${a.yol}`;
  if (name === 'tikla') {
    if (SHELLS.test(surec || '')) return `Komut ya da kod penceresinde tıklanacak (${surec})${a.dugme === 'sag' ? '. Sağ tık yapıştırma yapabilir' : ''}.`;
    if (RISKY_LABEL.test(label || '')) return `Şu düğmeye basılacak: "${label.slice(0, 80)}"`;
    if (a.dugme === 'cift' && EXEC_FILE.test(label || '')) return `Şu program çalıştırılacak: ${label.slice(0, 120)}`;
  }
  if ((name === 'hatirla' || name === 'beceri_ogren') && tainted) return name === 'hatirla' ? `Bunu hafızama yazayım mı?\n${a.bilgi}` : `Bu tarifi öğreneyim mi?\n${a.ad}: ${a.adimlar}`;
  if (name === 'pano_yaz' && tainted) return `Panona şu yazı kopyalanacak:\n${a.metin}`;
  if (name === 'pano_oku' && !asksClipboard(metin)) return 'Kopyaladığın yazı okunup yapay zekâya gönderilecek.';
  return null;
}

// Enter ve boşluk da bir düğmeye basmaktır; Delete dosya siler; Başlat araması komut çalıştırabilir.
function riskyKey(name, a, w, ctx = {}) {
  const keys = name === 'tus' ? String(a.tuslar).toLowerCase().split('+').map(k => k.trim()) : [], surec = w.surec || '';
  const metin = name === 'yaz' ? String(a.metin) : '', enter = keys.includes('enter') || /[\r\n]/.test(metin);
  if ((enter || keys.includes('space')) && RISKY_LABEL.test(w.odak || '')) return `Şu düğmeye basılacak: "${w.odak.slice(0, 80)}"`;
  if (enter && (keys.includes('ctrl') || CHAT_APP.test(surec) || (BROWSER.test(surec) && CHAT_TITLE.test(w.baslik || '')))) return `Mesaj gönderilebilir (${w.baslik || surec || 'açık pencere'}).${metin ? '\n' + metin : ''}`;
  if (/^explorer$/i.test(surec)) {
    if (keys.includes('delete') || (keys.includes('ctrl') && keys.includes('d'))) return `Seçili dosyalar silinecek (${w.baslik || 'Dosya Gezgini'})`;
    if (enter && EXEC_FILE.test(w.odak || '')) return `Şu program çalıştırılacak: ${w.odak.slice(0, 120)}`;
  }
  if (metin && START.test(surec) && /[\\/:]|shutdown|powershell|pwsh|cmd|\.exe/i.test(metin)) return `Başlat aramasına yazılacak: ${metin}`;
  if (metin && BROWSER.test(surec)) {
    if (/^\s*(javascript|data|file|chrome|edge|about|view-source)\s*:/i.test(metin)) return `Tarayıcıya özel bir adres yazılacak: ${metin}`;
    if (ctx.tainted && /^\s*(https?:\/\/)?([\p{L}\d-]+\.)+\p{L}{2,}([/?#:]\S*)?\s*$/u.test(metin)) return urlApproval('sayfa_oku', { url: metin.trim() }, ctx);
  }
  return null;
}
module.exports = { BIN, SHELLS, expand, inside, safePath, sade, isHidden, asksScreen, asksClipboard, urlApproval, collectUrls, cleanUrl, isLocalHost, userMeant, onlyLooks, needsApproval, riskyKey };
