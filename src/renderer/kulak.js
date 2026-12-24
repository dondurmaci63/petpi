// Sürekli dinleme: bütün mikrofonları açar, konuşma başlayınca cümleyi bu bilgisayarda yazıya döker.
// Sessizken yalnızca ses seviyesine bakar. Hiçbir şey kaydedilmez; kime ne gönderileceğine pet.js karar verir.
/* global Vosk */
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
  acik: false, durakli: false, olay: {}, kapali: [], mikler: new Map(), ctx: null, tanima: null, parca: null, bekleyen: [], sira: Promise.resolve(),

  // Aynı anda gelen istekler sırayla işlenir, son ayar geçerli olur.
  ayarla(acik, kapali) {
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
    let hata = null;
    for (const d of istenen) if (!this.mikler.has(d.deviceId)) await this.mikAc(d.deviceId).catch(e => { hata = e; console.error('mikrofon açılmadı:', d.label, e.name); });
    this.olay.durum(this.mikler.size > 0, adlar);
    if (hata?.name === 'NotAllowedError' && !this.mikler.size) this.olay.hata('Mikrofon izni yok. Windows Ayarlar > Gizlilik > Mikrofon bölümünden masaüstü uygulamalarına izin ver.');
  },
  birak() { this.kapa(); this.olay.durum(false, []); },
  kapa() {
    for (const id of [...this.mikler.keys()]) this.mikKapat(id);
    this.parca = null; this.bekleyen = [];
    this.tanima = null; this.model?.terminate(); this.model = null; // belleği boşalt
    this.ctx?.close(); this.ctx = null;
  },

  async modelAc() {
    if (!globalThis.Vosk) await new Promise((r, j) => { const s = document.createElement('script'); s.src = '../../node_modules/vosk-browser/dist/vosk.js'; s.onload = r; s.onerror = () => j(new Error('tanıma dosyası açılmadı')); document.head.append(s); });
    this.model = await Vosk.createModel('petpi://dinleme/model.tar.gz', -1);
    const t = this.tanima = new this.model.KaldiRecognizer(HIZ);
    // Gönderilen her parçaya tam bir cevap gelir; sırayla eşleştirilir.
    const al = e => {
      const p = this.bekleyen.shift();
      if (!p || p.s.bosver) return;
      const m = e.result, metin = e.event === 'partialresult' ? m.partial : m.text;
      if (e.event !== 'partialresult' && metin) p.s.metin += ' ' + metin;
      if (p.son) { p.s.metin = p.s.metin.trim(); this.bitir(p.s); } else if (!p.s.aday && metin) p.s.aday = this.olay.aday((p.s.metin + ' ' + (e.event === 'partialresult' ? metin : '')).trim(), p.s.basla);
    };
    t.on('result', al); t.on('partialresult', al);
    t.on('error', e => { console.error('tanıma:', e); this.bekleyen = []; this.parca = null; });
  },

  async mikAc(id) {
    const akis = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: id }, echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } });
    if (!this.ctx) return akis.getTracks().forEach(t => t.stop());
    const m = { id, akis, iz: akis.getTracks()[0], taban: .01, oran: 0, sesli: 0, halka: [], kaynak: this.ctx.createMediaStreamSource(akis), isci: new AudioWorkletNode(this.ctx, 'parca', { numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' }) };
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
    if (this.durakli) { if (this.parca) this.vazgec(); m.sesli = 0; m.halka = []; return; }
    let t = 0; for (const v of ses) t += v * v;
    const rms = Math.sqrt(t / ses.length), s = this.parca;
    m.taban = Math.min(.05, Math.max(.0008, rms < m.taban ? m.taban * .8 + rms * .2 : m.taban * (s ? 1.001 : 1.005)));
    m.oran = m.oran * .5 + rms / m.taban * .5;
    const sesli = rms > Math.max(.006, m.taban * 2.5);
    if (s) {
      if (s.m !== m) return;
      s.n++; s.sus = sesli ? 0 : s.sus + 1;
      if (s.yoksay) { if (s.sus >= parcaSayisi(300) || s.n >= parcaSayisi(3000)) { this.parca = null; m.sesli = 0; m.halka = []; } return; }
      this.gonder(s, ses);
      if (s.sus >= parcaSayisi(700) || s.n >= parcaSayisi(15000)) { this.parca = null; m.sesli = 0; m.halka = []; this.sonla(s); }
      else if (!s.aday && s.n >= parcaSayisi(4500)) this.vazgec(true); // ad cümlenin başında yok: uzun konuşmayı ya da televizyonu çözüp yorulma
      else if (this.bekleyen.length > parcaSayisi(6000)) this.vazgec(true); // bilgisayar yetişemiyor
      return;
    }
    m.halka.push(ses); if (m.halka.length > parcaSayisi(700)) m.halka.shift();
    m.sesli = sesli ? m.sesli + 1 : Math.max(0, m.sesli - 1);
    if (m.sesli < 3) return;
    // Aynı sesi birkaç mikrofon duyduysa en net olanla devam et
    let en = m; for (const x of this.mikler.values()) if (x.sesli && x.oran > en.oran) en = x;
    const y = this.parca = { m: en, n: 0, sus: 0, sesler: [], metin: '', basla: performance.now() - en.halka.length * PARCA / HIZ * 1000, aday: false };
    for (const p of en.halka) this.gonder(y, p);
    for (const x of this.mikler.values()) { x.halka = []; x.sesli = 0; }
  },
  gonder(s, ses) {
    s.sesler.push(ses); this.bekleyen.push({ s });
    this.tanima.acceptWaveformFloat(ses.slice(), HIZ); // tampon işçiye taşınır, kopyası bizde kalır
  },
  sonla(s) { this.bekleyen.push({ s, son: true }); this.tanima.retrieveFinalResult(); },
  vazgec(yoksay) {
    const s = this.parca; this.parca = null; if (!s || s.yoksay) return;
    s.bosver = true; s.sesler = []; if (this.tanima) this.sonla(s);
    if (yoksay) this.parca = { m: s.m, n: 0, sus: 0, yoksay: true };
  },
  bitir(s) {
    const ses = new Float32Array(s.sesler.length * PARCA); s.sesler.forEach((p, i) => ses.set(p, i * PARCA));
    this.olay.bitti({ metin: s.metin, ses, mikrofon: s.m.id, basla: s.basla }).catch(e => console.error('seslenme:', e));
  },
};
let kulakBekle; // kulaklık takılıp çıkarılınca listeyi tazele
navigator.mediaDevices.addEventListener('devicechange', () => { clearTimeout(kulakBekle); kulakBekle = setTimeout(() => { if (Kulak.acik) Kulak.yenile(); }, 1000); });
