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
  // Küçük Türkçe model "aç" sözünü çoğu zaman "ağaç" diye duyuyor
  const duzelt = s => s.replace(/(^| )ağaç$/, '$1aç');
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
      if (!en) return null;
      const sonda = en.i + en.w === k.length && en.i > 1;
      return { komut: duzelt((sonda ? k.slice(0, en.i) : k.slice(en.i + en.w)).join(' ')), son: sonda ? 0 : en.i + en.w };
    };
    const a = dene(ad, .25);
    if (a) return { ...a, emin: true };
    for (const d of duyulan) { const b = dene(d, .1); if (b) return { ...b, emin: false }; }
    return null;
  }
  // Tanıyıcının sözlüğünde çoğu pet adı yok ("Pati", "Luna"...). İkinci tanıyıcı yalnızca ada en yakın sözleri ve
  // sık geçen birkaç sözü bilir: adı en yakın karşılığıyla yazar, sıradan cümleyi ise sık sözlere benzetir.
  const YEM = 'hadi evet hayır tamam bugün yarın akşam ben bana bu bir ne var yok çok saat hava kapı bence şimdi merhaba günaydın annem telefon okul uzun yeni kaç aynı buna maç film'.split(' ');
  // { sozler: tanıyıcıya verilecek liste, kabul: söz -> kesin mi } ya da null (benzer söz yok)
  const noktasiz = s => String(s || '').replace(/\u0307/g, '');
  function varyant(ad, kelimeler) {
    const p = normalize(ad).split(' ').filter(Boolean), h = p.join('');
    if (h.length < 2) return null;
    // Sözlük bazı sözleri birleşik noktayla yazar (i̇nci): karşılaştırma sade yazıyla, tanıyıcıya verilen liste sözlükteki yazımla
    const ham = new Map(), S = new Set(); for (const w of kelimeler) { const s = noktasiz(w); S.add(s); if (!ham.has(s) || w === s) ham.set(s, w); }
    const yaz = s => s.split(' ').map(w => ham.get(w) || w).join(' '), kabul = new Map(), sozler = new Set();
    const yakin = x => { const l = []; for (const w of S) if (Math.abs(w.length - x.length) <= x.length * .45) { const u = uzaklik(w, x); if (u <= x.length * .45) l.push([w, u]); } return l.sort((a, b) => a[1] - b[1]).slice(0, 25); };
    if (p.length > 1) { // "Kara Şimşek": her sözün en yakınları birleştirilir
      let l = [['', 0]];
      for (const x of p) { const y = S.has(x) ? [[x, 0]] : yakin(x).slice(0, 5); l = l.flatMap(([a, u]) => y.map(([b, v]) => [(a + ' ' + b).trim(), u + v])).slice(0, 25); }
      for (const [w, u] of l) { sozler.add(w); kabul.set(w, u <= h.length * .2); }
    }
    const y = p.length > 1 ? [] : yakin(h).filter(([w]) => !YEM.includes(w) || w === h);
    // Ad sözlükteyse benzerleri başka söz demektir. Değilse en az üç söz bulunana kadar sınır gevşer.
    const sinir = S.has(h) ? .2 : [.25, .3, .35, .4, .45].find(q => y.filter(x => x[1] <= h.length * q).length >= 3) ?? .45;
    for (const [w, u] of y) { sozler.add(w); if (u <= h.length * sinir) kabul.set(w, u <= h.length * .2); }
    if (h.length > 3 && !S.has(h)) for (let i = 1; i < h.length; i++) { const w = h.slice(0, i) + ' ' + h.slice(i); if (S.has(h.slice(0, i)) && S.has(h.slice(i))) { sozler.add(w); kabul.set(w, true); } }
    return kabul.size ? { sozler: [...[...sozler, ...YEM.filter(w => S.has(w) && !kabul.has(w))].map(yaz), '[unk]'], kabul } : null;
  }
  // İkinci tanıyıcının yazdığında ad başta (ya da bir selamdan sonra) mı? { emin, bas, son } söz sıraları ya da null.
  function varyantBul(metin, v) {
    const k = noktasiz(metin).split(' ').filter(Boolean);
    for (let i = 0; v && i < 2 && i < k.length; i++) {
      if (i && !SELAM.test(k[0])) break;
      for (let w = 3; w; w--) { const x = k.slice(i, i + w); if (x.length === w && v.kabul.has(x.join(' '))) return { emin: v.kabul.get(x.join(' ')), bas: i, son: i + w }; }
    }
    return null;
  }
  // Adın bittiği andan sonraki sözler. Ada bitişik başlayıp hemen biten söz adın son hecesidir ("Pati" -> "fatih iyi"), komut değil.
  const kalan = (sozler, bit) => duzelt(sozler.filter(x => x.start >= bit - .1 && !(x.start < bit + .03 && x.end < bit + .25)).map(x => noktasiz(x.word)).join(' '));
  // İki tanıyıcının duyduğundan seslenmeyi çıkarır. sozler ve adSozler: [{ word, start, end }]. { komut, emin } ya da null döner.
  function seslenme({ metin, sozler = [], adMetni, adSozler = [] }, ad, duyulan, v) {
    const c = cagri(metin, ad, duyulan);
    if (c?.emin) return { komut: c.komut, emin: true };
    const g = varyantBul(adMetni, v), bit = g ? adSozler[g.son - 1]?.end : c?.son ? sozler[c.son - 1]?.end : undefined;
    if (!g && !c) return null;
    const komut = c && !c.son ? c.komut : bit !== undefined && sozler.length ? kalan(sozler, bit) : c ? c.komut : duzelt(normalize(metin).split(' ').filter(Boolean).slice(g.son).join(' '));
    return { komut, emin: !!g?.emin };
  }
  // Ad öğretilirken duyulan söz. Çok sık geçen sözler ad yerine kabul edilmez, yoksa her cümlede uyanır.
  const SIK = new Set('ve bir bu şu o ne evet hayır var yok ben sen biz siz da de mi mı ki çok daha ama için gibi iyi tamam şey hey ya hadi peki bana sana'.split(' '));
  const sade = metin => { const k = normalize(metin).split(' ').filter(Boolean); while (k.length > 1 && SELAM.test(k[0])) k.shift(); return k.length && k.length <= 3 && k.join('').length > 1 && !k.every(x => SIK.has(x)) ? k.join(' ') : ''; };
  const api = { sade, bul, ayikla, uzaklik, cagri, varyant, varyantBul, seslenme };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PetAd = api;
})(globalThis);
