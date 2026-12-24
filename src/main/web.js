// İnternetten sayfa okuma. Ev ağındaki cihazlara ve bu bilgisayara istek atmaz.
const dns = require('dns').promises;
const net = require('net');
const zlib = require('zlib');

function isPrivate(ip) {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    const m = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (m) return isPrivate(m[1]);
    return !/^[23]/.test(v) || /^2002:/.test(v) || /^2001:(0{0,4}:|0{0,3}[0-9a-f]:|db8:)/.test(v); // yalnızca genel (2000::/3) adresler; içine yerel adres gizlenebilen tüneller hariç
  }
  const [a, b, c] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b < 128) || (a === 198 && (b === 18 || b === 19)) || (a === 192 && b === 0 && c === 0);
}
// Denetim bağlantı anında yapılır: ad denetimden sonra yerel bir adrese çevrilemez (DNS rebinding).
function lookup(host, opt, cb) {
  dns.lookup(host, { ...opt, all: true }).then(ips => {
    if (!ips.length || ips.some(i => isPrivate(i.address))) return cb(new Error('Yerel ağ adresleri okunamaz.'));
    opt.all ? cb(null, ips) : cb(null, ips[0].address, ips[0].family);
  }, cb);
}
function assertPublic(url) {
  const u = new URL(url), host = u.hostname.replace(/^\[|\]$/g, '');
  if (!/^https?:$/.test(u.protocol)) throw new Error('Yalnızca http ve https adresleri okunabilir.');
  if (net.isIP(host) ? isPrivate(host) : /(^|\.)localhost$/i.test(host)) throw new Error('Yerel ağ adresleri okunamaz.');
  return u;
}
function get(u, signal) {
  return new Promise((res, rej) => {
    const q = require(u.protocol === 'https:' ? 'https' : 'http').get(u, { lookup, signal, agent: false, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PetPi)', 'Accept-Language': 'tr,en;q=0.7', 'Accept-Encoding': 'gzip, br' } }, r => {
      const h = r.headers, st = r.statusCode;
      if (st >= 300 && st < 400 && h.location) { r.destroy(); return res({ git: new URL(h.location, u).href }); }
      const fail = m => { r.destroy(); rej(new Error(m)); };
      if (st < 200 || st >= 300) return fail('Sayfa açılmadı (HTTP ' + st + ')');
      if (!/text|json|xml/.test(h['content-type'] || 'text')) return fail('Bu adres metin sayfası değil.');
      const enc = h['content-encoding'], z = enc === 'gzip' ? zlib.createGunzip() : enc === 'br' ? zlib.createBrotliDecompress() : null;
      const body = z ? r.pipe(z) : r, parts = []; let size = 0, bitti = false;
      const son = () => {
        if (bitti) return; bitti = true; r.destroy();
        const b = Buffer.concat(parts), c = ((h['content-type'] || '').match(/charset=["']?([\w-]+)/i) || b.toString('latin1', 0, 2000).match(/charset=["']?([\w-]+)/i) || [])[1];
        let d; try { d = new TextDecoder(c || 'utf-8'); } catch { d = new TextDecoder(); }
        res({ metin: d.decode(b) });
      };
      body.on('data', c => { if (bitti) return; size += c.length; parts.push(c); if (size > 2e6) son(); }).on('end', son).on('error', e => { if (!bitti) rej(e); });
      r.on('error', e => { if (!bitti) rej(e); });
    });
    q.on('error', rej);
  });
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
// Kapanmayan etiketlerle dolu sayfa uygulamayı dondurmasın diye tek geçişte ayıklar.
function bloksuz(html) {
  const re = /<(script|style|noscript|svg|head)\b/gi, yok = new Set(); let out = '', i = 0, m;
  while ((m = re.exec(html))) {
    const t = m[1].toLowerCase(); if (yok.has(t)) continue;
    const son = new RegExp(`</${t}\\s*>`, 'gi'); son.lastIndex = re.lastIndex;
    if (!son.exec(html)) { yok.add(t); continue; }
    out += html.slice(i, m.index) + ' '; i = re.lastIndex = son.lastIndex;
  }
  return out + html.slice(i);
}
function toText(html) {
  return bloksuz(html)
    .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)\b[^<>]*>/gi, '\n').replace(/<[^<>]+>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return ' '; } })
    .replace(/&(\w+);/g, (s, n) => ENT[n] ?? s)
    .replace(/[^\S\n]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim();
}
async function readPage(url, signal, enCok = 9000) {
  if (!/^[a-z]+:/i.test(url)) url = 'https://' + url;
  const limit = AbortSignal.any([AbortSignal.timeout(15000), ...(signal ? [signal] : [])]);
  for (let i = 0; i < 5; i++) {
    const u = assertPublic(url), r = await get(u, limit);
    if (r.git) { url = r.git; continue; }
    return { adres: u.href, metin: toText(r.metin).slice(0, enCok) };
  }
  throw new Error('Çok fazla yönlendirme.');
}
module.exports = { readPage, toText, isPrivate, assertPublic };
