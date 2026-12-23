// Karakter türleri ve parçaları. Tür seçmek hazır bir görünüm verir; sonra her parça ayrı ayrı değiştirilebilir.
(function (root) {
  const PARTS = {
    vucut: { ad: 'Vücut', sec: { tombul: 'Tombul', insan: 'İnsan', bulut: 'Bulut', robot: 'Robot' } },
    kulak: { ad: 'Kulak', sec: { yok: 'Yok', kedi: 'Sivri', kopek: 'Sarkık', tavsan: 'Uzun', panda: 'Yuvarlak', elf: 'Elf' } },
    sac: { ad: 'Saç', sec: { yok: 'Yok', kisa: 'Kısa', dikenli: 'Dikenli', uzun: 'Uzun', ikiz: 'İkiz kuyruk', topuz: 'Topuz', yele: 'Yele' } },
    boynuz: { ad: 'Boynuz', sec: { yok: 'Yok', tek: 'Tek boynuz', ejder: 'Ejder', koc: 'Koç', anten: 'Anten', sorguc: 'Sorguç' } },
    kanat: { ad: 'Kanat', sec: { yok: 'Yok', melek: 'Tüylü', ejder: 'Ejder', peri: 'Peri', alev: 'Alev' } },
    kuyruk: { ad: 'Kuyruk', sec: { yok: 'Yok', ince: 'İnce', tilki: 'Kabarık', dokuz: 'Dokuz kuyruk', ejder: 'Ejder', yilan: 'Yılan', alev: 'Alev' } },
    gozTipi: { ad: 'Göz', sec: { yuvarlak: 'Yuvarlak', anime: 'Anime', kedi: 'Çizgi bebek', nokta: 'Nokta', led: 'Işıklı' } },
    desen: { ad: 'Desen', sec: { yok: 'Yok', cizgi: 'Çizgili', benek: 'Benekli', maske: 'Göz maskesi', pul: 'Pullu' } },
    kiyafet: { ad: 'Kıyafet', sec: { yok: 'Yok', tisort: 'Tişört', okul: 'Okul forması', kapsonlu: 'Kapüşonlu', kimono: 'Kimono', zirh: 'Zırh', pelerin: 'Pelerin' } },
    aksesuar: { ad: 'Aksesuar', sec: { yok: 'Yok', gozluk: 'Gözlük', papyon: 'Papyon', sapka: 'Silindir şapka', buyucu: 'Büyücü şapkası', tac: 'Taç', kulaklik: 'Kulaklık', atki: 'Atkı', cicek: 'Çiçek' } },
    aura: { ad: 'Işıltı', sec: { yok: 'Yok', yildiz: 'Yıldız', kivilcim: 'Kıvılcım', kar: 'Kar', kalp: 'Kalp' } },
  };
  const COLORS = { govde: 'Gövde / ten', karin: 'Karın / iç', goz: 'Göz', sacRenk: 'Saç', kiyafetRenk: 'Kıyafet', vurgu: 'Boynuz, kanat, vurgu' };
  const base = { vucut: 'tombul', kulak: 'yok', sac: 'yok', boynuz: 'yok', kanat: 'yok', kuyruk: 'yok', gozTipi: 'yuvarlak', desen: 'yok', kiyafet: 'yok', aksesuar: 'yok', aura: 'yok', govde: '#f2a65a', karin: '#fff1dc', goz: '#3a2c4a', sacRenk: '#4a3040', kiyafetRenk: '#3d6fb6', vurgu: '#e2574c' };
  const p = (ad, grup, o) => ({ ad, grup, ...base, ...o });
  const SPECIES = {
    kedi: p('Kedi', 'Hayvan', { kulak: 'kedi', kuyruk: 'ince', desen: 'cizgi' }),
    kopek: p('Köpek', 'Hayvan', { kulak: 'kopek', kuyruk: 'ince', govde: '#c98d5b', desen: 'benek' }),
    tavsan: p('Tavşan', 'Hayvan', { kulak: 'tavsan', govde: '#e9e3ee', karin: '#ffffff', goz: '#b03a5b' }),
    tilki: p('Tilki', 'Hayvan', { kulak: 'kedi', kuyruk: 'tilki', govde: '#e8743b', gozTipi: 'kedi', goz: '#7a4a12' }),
    panda: p('Panda', 'Hayvan', { kulak: 'panda', govde: '#f7f5f0', karin: '#ffffff', desen: 'maske', vurgu: '#2f2d35' }),
    animekiz: p('Anime (ikiz kuyruk)', 'İnsan ve anime', { vucut: 'insan', sac: 'ikiz', gozTipi: 'anime', kiyafet: 'okul', govde: '#ffe0cc', goz: '#2f8fd8', sacRenk: '#f28db2', kiyafetRenk: '#33456f' }),
    animeerkek: p('Anime (dikenli saç)', 'İnsan ve anime', { vucut: 'insan', sac: 'dikenli', gozTipi: 'anime', kiyafet: 'kapsonlu', govde: '#ffdcc2', goz: '#d9572b', sacRenk: '#2d2f45', kiyafetRenk: '#d8483e' }),
    nekomimi: p('Kedi kulaklı anime', 'İnsan ve anime', { vucut: 'insan', sac: 'uzun', kulak: 'kedi', kuyruk: 'ince', gozTipi: 'anime', kiyafet: 'kimono', govde: '#ffe3d1', goz: '#5a9e3d', sacRenk: '#e9e6f2', kiyafetRenk: '#8b4fa8' }),
    insan: p('İnsan', 'İnsan ve anime', { vucut: 'insan', sac: 'kisa', kiyafet: 'tisort', govde: '#eab890', sacRenk: '#4b2e20', kiyafetRenk: '#2f9e83' }),
    buyucu: p('Büyücü', 'İnsan ve anime', { vucut: 'insan', sac: 'uzun', gozTipi: 'anime', kiyafet: 'pelerin', aksesuar: 'buyucu', aura: 'yildiz', govde: '#f4cfb2', goz: '#8456d6', sacRenk: '#c9cede', kiyafetRenk: '#4a3a8c' }),
    ejderha: p('Ejderha', 'Efsane ve mitoloji', { boynuz: 'ejder', kanat: 'ejder', kuyruk: 'ejder', gozTipi: 'kedi', desen: 'pul', govde: '#4fae7b', karin: '#f3e6a8', goz: '#b0481e', vurgu: '#e9b44c' }),
    tekboynuz: p('Tek boynuzlu at', 'Efsane ve mitoloji', { boynuz: 'tek', sac: 'yele', kulak: 'kedi', kuyruk: 'tilki', aura: 'yildiz', gozTipi: 'anime', govde: '#fbf7ff', karin: '#f3e8ff', goz: '#6a4fc9', sacRenk: '#f59ac4', vurgu: '#f3c14b' }),
    anka: p('Anka kuşu', 'Efsane ve mitoloji', { boynuz: 'sorguc', kanat: 'alev', kuyruk: 'alev', aura: 'kivilcim', govde: '#e2502f', karin: '#ffcf5c', goz: '#4a1420', vurgu: '#ff9d2e' }),
    kitsune: p('Kitsune', 'Efsane ve mitoloji', { kulak: 'kedi', kuyruk: 'dokuz', gozTipi: 'kedi', kiyafet: 'kimono', govde: '#fbf6ee', karin: '#ffffff', goz: '#c02f3a', vurgu: '#d8404a', kiyafetRenk: '#c02f3a' }),
    sahmeran: p('Şahmeran', 'Efsane ve mitoloji', { vucut: 'insan', sac: 'uzun', kuyruk: 'yilan', aksesuar: 'tac', gozTipi: 'anime', kiyafet: 'zirh', govde: '#f0c49c', goz: '#1f8a70', sacRenk: '#26212e', kiyafetRenk: '#1f8a70', vurgu: '#2c9c7c' }),
    seytan: p('Minik iblis', 'Efsane ve mitoloji', { boynuz: 'koc', kanat: 'ejder', kuyruk: 'ince', gozTipi: 'kedi', govde: '#9d4edd', karin: '#d9b3f5', goz: '#ffcc33', vurgu: '#3c2352' }),
    robot: p('Robot', 'Hayal ürünü', { vucut: 'robot', boynuz: 'anten', gozTipi: 'led', govde: '#a9b8c9', karin: '#22304a', goz: '#58e6d9', vurgu: '#ff7a59' }),
    hayalet: p('Hayalet', 'Hayal ürünü', { vucut: 'bulut', govde: '#f1f4ff', karin: '#ffffff', goz: '#2d3350', aura: 'kar' }),
    uzayli: p('Uzaylı', 'Hayal ürünü', { boynuz: 'anten', gozTipi: 'nokta', govde: '#8ed26b', karin: '#d6f5bd', goz: '#1a2b1e', vurgu: '#c7f464' }),
    peri: p('Peri', 'Hayal ürünü', { vucut: 'insan', kulak: 'elf', sac: 'topuz', kanat: 'peri', gozTipi: 'anime', aksesuar: 'cicek', aura: 'yildiz', kiyafet: 'tisort', govde: '#ffe2cf', goz: '#2f9e83', sacRenk: '#e6a93c', kiyafetRenk: '#7ac07a', vurgu: '#9fe0ec' }),
  };
  function preset(tur) { const { ad, grup, ...g } = SPECIES[tur] || SPECIES.kedi; return { tur: SPECIES[tur] ? tur : 'kedi', ...g }; }
  const api = { PARTS, COLORS, SPECIES, preset };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PetLooks = api;
})(globalThis);
