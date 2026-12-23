// İnternetten sayfa okuma. Ev ağındaki cihazlara ve bu bilgisayara istek atmaz.
const dns = require('dns').promises;
const net = require('net');

function isPrivate(ip) {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    const m = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (m) return isPrivate(m[1]);
    return !/^[23]/.test(v); // yalnızca genel (2000::/3) adresler
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b < 128);
}
async function assertPublic(url) {
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol)) throw new Error('Yalnızca http ve https adresleri okunabilir.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const ips = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (ips.some(i => isPrivate(i.address))) throw new Error('Yerel ağ adresleri okunamaz.');
  return u.href;
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function toText(html) {
  return html.replace(/<(script|style|noscript|svg|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return ' '; } })
    .replace(/&(\w+);/g, (s, n) => ENT[n] ?? s)
    .replace(/[ \t\r]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}
async function readPage(url, signal) {
  if (!/^[a-z]+:/i.test(url)) url = 'https://' + url;
  const limit = AbortSignal.any([AbortSignal.timeout(15000), ...(signal ? [signal] : [])]);
  for (let i = 0; i < 5; i++) {
    url = await assertPublic(url);
    const r = await fetch(url, { redirect: 'manual', signal: limit, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PetPi)', 'Accept-Language': 'tr,en;q=0.7' } });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { url = new URL(r.headers.get('location'), url).href; continue; }
    if (!r.ok) throw new Error('Sayfa açılmadı (HTTP ' + r.status + ')');
    if (!/text|json|xml/.test(r.headers.get('content-type') || 'text')) throw new Error('Bu adres metin sayfası değil.');
    let size = 0; const parts = [];
    for await (const c of r.body) { size += c.length; parts.push(c); if (size > 2e6) break; }
    return { adres: url, metin: toText(Buffer.concat(parts).toString('utf8')).slice(0, 9000) };
  }
  throw new Error('Çok fazla yönlendirme.');
}
module.exports = { readPage, toText, isPrivate, assertPublic };
