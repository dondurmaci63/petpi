// Petin adını duyulan cümlede arar. Tanıma birebir olmadığı için benzer sesleri (p/b, t/d, ı/i...) yakın sayar.
(function (root) {
  const { normalize } = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./moves') : root.PetMoves;
  const YAKIN = ['pb', 'td', 'kgğh', 'cçj', 'sşz', 'oö', 'uü', 'ıi', 'ea', 'vf', 'yi', 'wv', 'qk', 'xks'];
  const bedel = (a, b) => (a === b ? 0 : YAKIN.some(g => g.includes(a) && g.includes(b)) ? .6 : 1);
  function uzaklik(a, b) {
    let on = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const s = [i];
      for (let j = 1; j <= b.length; j++) s[j] = Math.min(on[j] + 1, s[j - 1] + 1, on[j - 1] + bedel(a[i - 1], b[j - 1]));
      on = s;
    }
    return on[b.length];
  }
  // Ad geçiyorsa { once, sonra } (adın önündeki ve arkasındaki söz), geçmiyorsa null.
  function bul(metin, ad) {
    const k = normalize(metin).split(' ').filter(Boolean), hedef = normalize(ad).replace(/ /g, ''), n = normalize(ad).split(' ').length;
    if (!hedef) return null;
    let en = null;
    for (let i = 0; i < k.length; i++) for (let w = 1; w <= n + 1 && i + w <= k.length; w++) {
      const u = uzaklik(k.slice(i, i + w).join(''), hedef);
      if (u <= hedef.length * .25 && (!en || u < en.u)) en = { u, i, w };
    }
    return en && { once: k.slice(0, en.i).join(' '), sonra: k.slice(en.i + en.w).join(' ') };
  }
  // Yazıya dökülen cümleden adı çıkarır: "Pati, saat kaç?" -> "saat kaç?". Baştaki ve sondaki seslenmeye dokunur, ortadakine dokunmaz.
  function ayikla(metin, ad) {
    const s = String(metin || '').trim(), n = normalize(ad).split(' ').length, p = s.split(/\s+/);
    const temiz = x => x.join(' ').replace(/^[\s,.!?:;-]+/, '').trim();
    for (let on = 0; on < 2; on++) for (let w = n; w <= n + 1 && on + w <= p.length; w++) {
      if (on && !/^(hey|hop|ya|e|ee|selam|merhaba|alo|canım)[,!.]?$/i.test(p[0])) continue;
      const b = bul(p.slice(on, on + w).join(' '), ad);
      if (b && !b.once && !b.sonra) return temiz(p.slice(on + w));
    }
    if (p.length > n) { const b = bul(p.slice(-n).join(' '), ad); if (b && !b.once && !b.sonra) return p.slice(0, -n).join(' ').replace(/[\s,]+$/, ''); }
    return s;
  }
  const api = { bul, ayikla, uzaklik };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PetAd = api;
})(globalThis);
