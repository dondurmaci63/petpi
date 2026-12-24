// Sürekli dinleme: bütün mikrofonları açar, konuşma başlayınca cümleyi bu bilgisayarda yazıya döker.
// Sessizken yalnızca ses seviyesine bakar. Hiçbir şey kaydedilmez; kime ne gönderileceğine pet.js karar verir.
/* global Vosk, PetAd */
const PARCA = 1024, HIZ = 16000; // bir parça 64 ms
const parcaSayisi = ms => Math.ceil(ms / 1000 * HIZ / PARCA);
const ISCI = `registerProcessor('parca', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(${PARCA}); this.n = 0; }
  process([g]) {
    const s = g[0]; if (!s) return true;
    for (let i = 0; i < s.length; i++) { this.b[this.n++] = s[i]; if (this.n === ${PARCA}) { this.port.postMessage(this.b); this.n = 0; } }
    return true;
  }
});`;

const Kulak = {
  acik: false, durakli: false, olay: {}, kapali: [], mikler: new Map(), ctx: null, parca: null, sira: Promise.resolve(),
  tanima: null, adTanima: null, ad: '', varyant: null, // adTanima yalnızca petin adına benzeyen sözleri arar

  // Aynı anda gelen istekler sırayla işlenir, son ayar geçerli olur.
  ayarla(acik, kapali, ad) {
    if (ad !== this.ad) { this.ad = ad; clearTimeout(this.adBekle); this.adBekle = setTimeout(() => { if (this.acik) this.yenile(); }, 1200); } // ad harf harf yazılırken bekle
    if (acik === this.acik && String(kapali) === String(this.kapali)) return;
    this.acik = acik; this.kapali = kapali;
    this.yenile();
  },
  yenile() { return this.sira = this.sira.then(() => (this.acik ? this.ac() : this.birak())).catch(e => { console.error('dinleme:', e); this.olay.hata('Seni sürekli dinleyemiyorum: ' + e.message); }); },

  async ac() {
    const md = navigator.mediaDevices;
    let hepsi = (await md.enumerateDevices()).filter(d => d.kind === 'audioinput' && !/stereo mix|stereo karışımı/i.test(d.label));
    const tek = hepsi.filter(d => !['default', 'communications'].includes(d.deviceId));
    hepsi = (tek.length ? tek : hepsi).slice(0, 12);
    const istenen = hepsi.filter(d => !this.kapali.includes(d.label)).slice(0, 4);
    for (const [id, m] of this.mikler) if (!istenen.some(d => d.deviceId === id) || m.iz.readyState === 'ended') this.mikKapat(id);
    const adlar = hepsi.map(d => d.label).filter(Boolean);
    if (!istenen.length) { this.kapa(); return this.olay.durum(false, adlar); } // mikrofon yokken tanıma belleği boşuna tutulmaz
    if (!this.ctx) {
      this.ctx = new AudioContext({ sampleRate: HIZ, sinkId: { type: 'none' } }); // hoparlörü meşgul etmez
      await this.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([ISCI], { type: 'text/javascript' })));
    }
    if (!this.tanima) await this.modelAc();
    if (this.adTanima?.ad !== this.ad) await this.adAc();
    let hata = null;
    for (const d of istenen) if (!this.mikler.has(d.deviceId)) await this.mikAc(d.deviceId).catch(e => { hata = e; console.error('mikrofon açılmadı:', d.label, e.name); });
    this.olay.durum(this.mikler.size > 0, adlar);
    if (hata?.name === 'NotAllowedError' && !this.mikler.size) this.olay.hata('Mikrofon izni yok. Windows Ayarlar > Gizlilik > Mikrofon bölümünden masaüstü uygulamalarına izin ver.');
  },
  birak() { this.kapa(); this.olay.durum(false, []); },
  kapa() {
    for (const id of [...this.mikler.keys()]) this.mikKapat(id);
    this.vazgec();
    this.tanima = this.adTanima = this.varyant = null; this.model?.terminate(); this.model = null; // belleği boşalt
    this.ctx?.close(); this.ctx = null;
  },

  async modelAc() {
    if (!globalThis.Vosk) await new Promise((r, j) => { const s = document.createElement('script'); s.src = '../../node_modules/vosk-browser/dist/vosk.js'; s.onload = r; s.onerror = () => j(new Error('tanıma dosyası açılmadı')); document.head.append(s); });
    try { this.model = await this.modelYukle(); } catch (e) { // önbellekteki kopya yarım kalmış olabilir: silip bir kez daha kur
      console.error('dinleme: model yeniden kuruluyor', e.message);
      await new Promise(r => { const q = indexedDB.deleteDatabase('/vosk'); q.onsuccess = q.onerror = r; });
      this.model = await this.modelYukle();
    }
    this.tanima = this.taniyici('metin', 'sozler');
  },
  modelYukle() {
    return new Promise((r, j) => {
      const m = new Vosk.Model('petpi://dinleme/model.tar.gz', -1);
      const hata = n => { clearTimeout(t); m.worker.terminate(); j(new Error(n)); }, t = setTimeout(() => hata('ses tanıma dosyası açılamadı'), 180000);
      m.on('load', e => { if (!e.result) return hata('ses tanıma dosyası bozuk'); clearTimeout(t); r(m); });
      m.on('error', () => { if (!m.hazir) hata('ses tanıma açılamadı'); });
    }).then(m => { m.hazir = true; return m; });
  },
  // Ad değişince yalnızca küçük tanıyıcı yenilenir. Sözlük yoksa ya da ada benzer söz yoksa tek tanıyıcıyla sürer.
  async adAc() {
    const ad = this.ad, sozluk = await fetch('petpi://dinleme/kelimeler.txt').then(y => (y.ok ? y.text() : '')).catch(() => '');
    this.vazgec(); this.adTanima?.t.remove();
    this.varyant = PetAd.varyant(ad, sozluk.split('\n').filter(Boolean));
    this.adTanima = this.varyant ? this.taniyici('adMetni', 'adSozler', JSON.stringify(this.varyant.sozler)) : { ad: '', t: { remove() {} }, bekleyen: [], yok: true };
    this.adTanima.ad = ad;
  },
  taniyici(metinAdi, sozAdi, liste) {
    const t = liste ? new this.model.KaldiRecognizer(HIZ, liste) : new this.model.KaldiRecognizer(HIZ), k = { t, bekleyen: [] };
    t.setWords(true);
    // Gönderilen her parçaya tam bir cevap gelir; sırayla eşleştirilir.
    const al = e => {
      const p = k.bekleyen.shift();
      if (!p || p.s.bosver) return;
      const s = p.s, m = e.result, yarim = e.event === 'partialresult', metin = (yarim ? m.partial : m.text) || '';
      if (!yarim && metin) { s[metinAdi] = (s[metinAdi] + ' ' + metin).trim(); s[sozAdi].push(...(m.result || [])); }
      if (p.son) { if (!--s.kalan) this.bitir(s); return; }
      if (!metin) return;
      s.yarim[metinAdi] = yarim ? metin : '';
      const birlesik = x => (s[x] + ' ' + (s.yarim[x] || '')).trim();
      const c = this.olay.aday({ metin: birlesik('metin'), adMetni: birlesik('adMetni'), basla: s.basla });
      if (c) { s.aday = true; s.komut = !!c.komut; if (yarim) s.goruldu++; }
    };
    t.on('result', al); t.on('partialresult', al);
    t.on('error', e => { console.error('tanıma:', e); k.bekleyen = []; this.vazgec(); });
    return k;
  },
  get taniyicilar() { return [this.tanima, this.adTanima].filter(k => k && !k.yok); },

  async mikAc(id) {
    const akis = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: id }, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    if (!this.ctx) return akis.getTracks().forEach(t => t.stop());
    const m = { id, akis, iz: akis.getTracks()[0], ad: akis.getAudioTracks()[0].label, taban: .01, oran: 0, sesli: 0, sus: 0, yok: 0, halka: [], kaynak: this.ctx.createMediaStreamSource(akis), isci: new AudioWorkletNode(this.ctx, 'parca', { numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' }) };
    m.isci.port.onmessage = e => this.duy(m, e.data);
    m.iz.onended = () => this.yenile();
    m.kaynak.connect(m.isci).connect(this.ctx.destination); // çalışması için bağlı olmalı, ses çıkarmaz
    this.mikler.set(id, m);
  },
  mikKapat(id) {
    const m = this.mikler.get(id); if (!m) return;
    this.mikler.delete(id); m.isci.port.onmessage = null; m.iz.onended = null; m.akis.getTracks().forEach(t => t.stop()); m.kaynak.disconnect(); m.isci.disconnect();
    if (this.parca?.m === m) this.vazgec();
  },

  duy(m, ses) {
    let t = 0; for (const v of ses) t += v * v;
    const rms = Math.sqrt(t / ses.length), s = this.parca;
    m.rms = rms;
    if (this.durakli) { if (s) this.vazgec(); m.sesli = 0; m.halka = []; return; }
    m.taban = Math.min(.05, Math.max(.0005, rms < m.taban ? m.taban * .8 + rms * .2 : m.taban * (s ? 1.001 : 1.005)));
    m.oran = m.oran * .5 + rms / m.taban * .5;
    const sesli = rms > Math.max(.0018, m.taban * 2.3); // kısık mikrofonu da duysun
    if (s?.m === m) {
      s.n++; s.sus = sesli ? 0 : s.sus + 1; if (sesli) s.sesli++;
      this.gonder(s, ses);
      // Adını duyunca komut için daha uzun bekler; ada benzer bir şey yoksa cümleyi hemen bırakır
      const bekle = !s.aday ? 700 : s.komut ? 900 : 1500;
      if (s.sus >= parcaSayisi(bekle) || s.n >= parcaSayisi(15000)) { this.parca = null; m.sesli = 0; m.halka = []; this.sonla(s); }
      else if (!s.aday && s.n >= parcaSayisi(4000)) this.vazgec(true); // ad cümlenin başında yok: uzun konuşmayı ya da televizyonu çözüp yorulma
      else if (this.tanima.bekleyen.length > parcaSayisi(6000)) this.vazgec(true); // bilgisayar yetişemiyor
      return;
    }
    m.halka.push(ses); if (m.halka.length > parcaSayisi(700)) m.halka.shift();
    const once = m.sesli;
    m.sesli = sesli ? Math.min(8, m.sesli + 1) : Math.max(0, m.sesli - 1); m.sus = sesli ? 0 : m.sus + 1;
    if (m.yok) { m.yok = m.sus >= parcaSayisi(200) ? 0 : m.yok - 1; if (!m.yok) m.sesli = 0; return; }
    if (m.sesli < 3) return;
    if (s) { // başka mikrofondaki gürültü sürerken burada belirgin bir konuşma başladıysa buna geç
      if (s.aday || once >= 3 || m.oran < s.m.oran * 1.5) return;
      this.vazgec(true);
    }
    // Aynı sesi birkaç mikrofon duyduysa en net olanla devam et
    let en = m; for (const x of this.mikler.values()) if (x.sesli && !x.yok && x.oran > en.oran) en = x;
    const y = this.parca = { m: en, n: 0, sus: 0, sesler: [], kazanc: 20, metin: '', sozler: [], adMetni: '', adSozler: [], yarim: {}, goruldu: 0, sesli: 3, basla: performance.now() - en.halka.length * PARCA / HIZ * 1000, aday: false, komut: false };
    for (const p of en.halka) y.kazanc = Math.min(y.kazanc, this.kazanc(p));
    for (const p of en.halka) this.gonder(y, p);
    for (const x of this.mikler.values()) { x.halka = []; x.sesli = 0; }
  },
  // Kısık sesi yükseltir (en çok 20 kat), yüksek sese dokunmaz.
  kazanc(ses) { let t = 0; for (const v of ses) t = Math.max(t, Math.abs(v)); return Math.max(1, Math.min(20, .5 / (t || 1e-6))); },
  gonder(s, ham) {
    s.kazanc = Math.min(s.kazanc, this.kazanc(ham));
    const ses = s.kazanc > 1 ? ham.map(v => v * s.kazanc) : ham;
    s.sesler.push(ses);
    for (const k of this.taniyicilar) { k.bekleyen.push({ s }); k.t.acceptWaveformFloat(ses.slice(), HIZ); } // tampon işçiye taşınır, kopyası bizde kalır
  },
  sonla(s) { const l = this.taniyicilar; s.kalan = l.length; for (const k of l) { k.bekleyen.push({ s, son: true }); k.t.retrieveFinalResult(); } },
  vazgec(yoksay) {
    const s = this.parca; this.parca = null; if (!s) return;
    s.bosver = true; s.sesler = []; this.sonla(s);
    if (yoksay) { s.m.yok = parcaSayisi(1000); s.m.sus = 0; }
    if (s.aday) this.olay.birakti();
  },
  bitir(s) {
    const ses = new Float32Array(s.sesler.length * PARCA); s.sesler.forEach((p, i) => ses.set(p, i * PARCA));
    this.olay.bitti({ metin: s.metin, sozler: s.sozler, adMetni: s.adMetni, adSozler: s.adSozler, ses, mikrofon: s.m.id, basla: s.basla, goruldu: s.goruldu, sesli: s.sesli * PARCA / HIZ }).catch(e => console.error('seslenme:', e));
  },
};
let kulakBekle; // kulaklık takılıp çıkarılınca listeyi tazele
navigator.mediaDevices.addEventListener('devicechange', () => { clearTimeout(kulakBekle); kulakBekle = setTimeout(() => { if (Kulak.acik) Kulak.yenile(); }, 1000); });
