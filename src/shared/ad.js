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
  // Pete seslenildi mi? Ad cümlenin başında (en fazla bir selam sözünden sonra) ya da sonunda olmalı.
  // duyulan: tanıyıcının bu ad yerine yazdığı sözler ("Pati" için "fatih" gibi). { komut, emin } ya da null döner.
  const SELAM = /^(hey|ey|e|ee|ya|hop|selam|merhaba|alo|günaydın|tamam|peki|canım)$/;
  function cagri(metin, ad, duyulan = []) {
    const k = normalize(metin).replace(/\[?unk\]?/g, ' ').split(' ').filter(Boolean);
    const dene = (aranan, sinir) => {
      const hedef = normalize(aranan).replace(/ /g, ''), n = normalize(aranan).split(' ').length;
      if (!hedef) return null;
      let en = null;
      const bak = (i, w) => {
        if (w < 1 || i < 0 || i + w > k.length) return;
        const u = uzaklik(k.slice(i, i + w).join(''), hedef);
        if (u <= hedef.length * sinir && (!en || u < en.u)) en = { u, i, w };
      };
      for (let w = 1; w <= n + 1; w++) { bak(0, w); if (SELAM.test(k[0] || '')) bak(1, w); }
      if (!en && k.length <= 8) for (let w = 1; w <= n + 1; w++) bak(k.length - w, w);
      return en && (en.i + en.w === k.length && en.i > 1 ? k.slice(0, en.i) : k.slice(en.i + en.w)).join(' ');
    };
    // Küçük Türkçe model "aç" sözünü çoğu zaman "ağaç" diye duyuyor
    const duzelt = s => s.replace(/(^| )ağaç$/, '$1aç');
    const a = dene(ad, .25);
    if (a !== null) return { komut: duzelt(a), emin: true };
    for (const d of duyulan) { const b = dene(d, .1); if (b !== null) return { komut: duzelt(b), emin: false }; }
    return null;
  }
  // Ad öğretilirken duyulan söz. Çok sık geçen sözler ad yerine kabul edilmez, yoksa her cümlede uyanır.
  const SIK = new Set('ve bir bu şu o ne evet hayır var yok ben sen biz siz da de mi mı ki çok daha ama için gibi iyi tamam şey hey ya hadi peki bana sana'.split(' '));
  const sade = metin => { const k = normalize(metin).split(' ').filter(Boolean); while (k.length > 1 && SELAM.test(k[0])) k.shift(); return k.length && k.length <= 3 && k.join('').length > 1 && !k.every(x => SIK.has(x)) ? k.join(' ') : ''; };
  const api = { sade, bul, ayikla, uzaklik, cagri };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PetAd = api;
})(globalThis);
