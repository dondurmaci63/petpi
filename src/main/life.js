// Petin iç dünyası: ihtiyaçlar, kendi istekleri ve yavaş yavaş büyüme.
const STAGES = [[0, 'Yavru'], [60, 'Minik'], [200, 'Genç'], [500, 'Yetişkin'], [1200, 'Bilge']];

const WISHES = {
  tokluk: ['Karnım guruldadı, bana bir şeyler verir misin?', 'Şöyle küçük bir atıştırmalık olsa ne güzel olurdu.'],
  enerji: ['Gözlerim kapanıyor, biraz kestirsem olur mu?', 'Esneyip duruyorum, minik bir uyku iyi gelir.'],
  ilgi: ['Biraz başımı okşar mısın?', 'Canım oyun çekti, bana bir hareket yaptırsana!', 'Seni özledim, iki laf edelim mi?'],
};
const QUESTIONS = [
  ['yemek', 'En sevdiğin yemek ne?', 'En sevdiği yemek'],
  ['muzik', 'Ne tür müzik dinlersin?', 'Dinlediği müzik'],
  ['is', 'Gün içinde ne işle uğraşırsın?', 'Uğraştığı iş'],
  ['oyun', 'En sevdiğin oyun hangisi?', 'En sevdiği oyun'],
  ['film', 'Tekrar tekrar izleyebileceğin film ya da dizi hangisi?', 'En sevdiği film veya dizi'],
  ['renk', 'En sevdiğin renk ne?', 'En sevdiği renk'],
  ['hedef', 'Bu aralar başarmak istediğin bir şey var mı?', 'Bu aralar hedefi'],
  ['uyku', 'Sabahçı mısın, gece kuşu mu?', 'Uyku düzeni'],
  ['hobi', 'Boş vaktinde ne yapmayı seversin?', 'Hobisi'],
];
const GAP = { kapali: Infinity, az: 60, normal: 25, cok: 8 }; // dakika
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = v => Math.max(0, Math.min(100, v));

class Life {
  constructor(store) { this.store = store; this.lastWish = Date.now(); this.pending = null; if (!store.pet.dogum) { store.pet.dogum = Date.now(); store.save('pet'); } }
  get stage() { let i = 0; STAGES.forEach(([x], n) => { if (this.store.pet.xp >= x) i = n; }); return i; }
  status() {
    const p = this.store.pet, i = this.stage;
    return { tokluk: Math.round(p.tokluk), enerji: Math.round(p.enerji), ilgi: Math.round(p.ilgi), merak: Math.round(p.merak), xp: p.xp, evre: STAGES[i][1], evreNo: i, sonraki: STAGES[i + 1] ? STAGES[i + 1][0] : null, oncekiEsik: STAGES[i][0] };
  }
  // Büyüdüyse yeni evrenin adını döndürür.
  gain(xp) { const old = this.stage; this.store.pet.xp += xp; this.store.save('pet'); return this.stage > old ? STAGES[this.stage][1] : null; }
  change(d) { for (const k in d) this.store.pet[k] = clamp(this.store.pet[k] + d[k]); this.store.save('pet'); }

  tick(now = Date.now(), sleeping = false) {
    const p = this.store.pet;
    const h = p.sonTik ? Math.min(8, Math.max(0, (now - p.sonTik) / 3600e3)) : 0;
    p.sonTik = now;
    this.change({ tokluk: -7 * h, enerji: sleeping ? 60 * h : -5 * h, ilgi: -10 * h, merak: 15 * h });
  }
  wish(now = Date.now()) {
    const gap = GAP[this.store.ayarlar.canlilik.istekler] ?? GAP.normal;
    if ((now - this.lastWish) / 60e3 < gap) return null;
    const p = this.store.pet;
    const need = ['tokluk', 'enerji', 'ilgi'].filter(k => p[k] < 40).sort((a, b) => p[a] - p[b])[0];
    let w = null;
    if (need) w = { tur: need, metin: pick(WISHES[need]), hareket: { tokluk: 'titre', enerji: 'esne', ilgi: 'salla' }[need] };
    else if (p.merak > 50) {
      const q = QUESTIONS.find(([id]) => !p.sorulan.includes(id));
      if (q) { p.sorulan.push(q[0]); this.pending = { etiket: q[2], bitis: now + 5 * 60e3 }; w = { tur: 'merak', metin: q[1], hareket: 'sasir' }; }
      p.merak = 0; this.store.save('pet');
    }
    if (!w && this.store.ayarlar.animasyonlar.length) w = { tur: 'oyun', metin: '', animasyon: pick(this.store.ayarlar.animasyonlar).ad };
    if (w) this.lastWish = now;
    return w;
  }
  // Petin sorduğu soruya gelen cevabı hafızaya yazar.
  answer(text, now = Date.now()) {
    const q = this.pending;
    if (!q) return null;
    this.pending = null;
    if (now > q.bitis || /\?\s*$/.test(text) || text.length > 160) return null;
    const bilgi = `${q.etiket}: ${text}`;
    this.store.addFact(bilgi, 'petin sorusu');
    return bilgi;
  }
}
module.exports = { Life };
