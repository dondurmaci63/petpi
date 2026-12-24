// Karakterin temel hareketleri. Hem ana süreç (komut tanıma) hem çizim tarafı kullanır.
(function (root) {
  const s = Math.sin, PI = Math.PI;
  // Her hareket: p (0..1 ilerleme) -> duruş farkları
  const MOVES = {
    zipla:   { ad: 'Zıpla',     sure: 700,  poz: p => ({ y: -46 * s(p * PI), squash: p < .12 || p > .9 ? .14 : -.08, armL: .9, armR: .9 }) },
    don:     { ad: 'Dön',       sure: 900,  poz: p => ({ flip: Math.cos(p * PI * 2), y: -8 * s(p * PI) }) },
    salla:   { ad: 'El salla',  sure: 1400, poz: p => ({ armR: 1.6 + .5 * s(p * PI * 8), tilt: .07 * s(p * PI), smile: 1 }) },
    dans:    { ad: 'Dans et',   sure: 2400, poz: p => ({ tilt: .2 * s(p * PI * 8), x: 13 * s(p * PI * 4), y: -9 * Math.abs(s(p * PI * 8)), armL: 1 + s(p * PI * 8), armR: 1 - s(p * PI * 8), smile: 1 }) },
    yuvarlan:{ ad: 'Yuvarlan',  sure: 1300, poz: p => ({ tilt: p * PI * 2, y: -12 * s(p * PI), blink: 1 }) },
    egil:    { ad: 'Selam ver', sure: 1200, poz: p => ({ squash: .22 * s(p * PI), tilt: .14 * s(p * PI), blink: p > .3 && p < .7 ? 1 : 0, smile: 1 }) },
    titre:   { ad: 'Titre',     sure: 800,  poz: p => ({ x: 4 * s(p * PI * 24), wide: 1 }) },
    esne:    { ad: 'Esne',      sure: 1800, poz: p => ({ squash: -.16 * s(p * PI), armL: 2.2 * s(p * PI), armR: 2.2 * s(p * PI), mouth: s(p * PI), blink: 1 }) },
    sasir:   { ad: 'Şaşır',     sure: 900,  poz: p => ({ y: -14 * s(Math.min(1, p * 2) * PI), wide: 1, mouth: .7, armL: 1.2, armR: 1.2 }) },
    sevin:   { ad: 'Sevin',     sure: 1500, poz: p => ({ y: -18 * Math.abs(s(p * PI * 3)), armL: 2, armR: 2, smile: 1, happy: 1, hearts: p }) },
    ye:      { ad: 'Yemek ye',  sure: 1800, poz: p => ({ mouth: .5 + .5 * s(p * PI * 10), happy: 1, food: 1 - p, armR: 1.4 }) },
  };
  // Özel animasyonlardan ve temel hareketlerden ada göre oynatma listesi çıkarır.
  function resolve(ad, ozel) {
    const n = normalize(ad);
    if (!n) return null;
    const o = (ozel || []).find(a => normalize(a.ad) === n);
    if (o) return o.adimlar.filter(a => MOVES[a]);
    const id = Object.keys(MOVES).find(k => k === n || normalize(MOVES[k].ad) === n);
    return id ? [id] : null;
  }
  const normalize = t => String(t || '').toLocaleLowerCase('tr').replace(/\u0307/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const api = { MOVES, resolve, normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PetMoves = api;
})(globalThis);
