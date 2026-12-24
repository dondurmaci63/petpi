// Düğmeyle konuşma kaydı ve petin sesi. Adını bekleyen sürekli dinleme kulak.js içindedir.
/* global petpi */
// 16 kHz tek kanal WAV
function wav(samples, rate) {
  const b = new DataView(new ArrayBuffer(44 + samples.length * 2)), str = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); b.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, 'data'); b.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Uint8Array(b.buffer);
}
const toB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const Mikrofon = {
  aktif: null,
  // Konuşma bitince WAV (base64), hiç konuşulmadıysa null döner.
  async dinle(seviye, mikrofon) {
    if (this.aktif) return null;
    const oturum = this.aktif = { iptal: false, bitir: false };
    let akis, ctx;
    try {
      akis = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1, ...(mikrofon && { deviceId: mikrofon }) } });
      ctx = new AudioContext();
      const an = ctx.createAnalyser(); an.fftSize = 1024;
      ctx.createMediaStreamSource(akis).connect(an);
      const kayit = new MediaRecorder(akis), parca = [], buf = new Float32Array(an.fftSize);
      kayit.ondataavailable = e => parca.push(e.data);
      const bitti = new Promise(r => { kayit.onstop = r; });
      kayit.start();
      const t0 = performance.now(); let taban = 1, konustu = 0, son = 0;
      while (!oturum.iptal && !oturum.bitir) {
        await new Promise(r => setTimeout(r, 50));
        an.getFloatTimeDomainData(buf);
        const rms = Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length), t = performance.now() - t0;
        if (t < 300) { taban = Math.min(taban, rms); continue; }
        const ses = rms > Math.max(.012, Math.min(taban, .03) * 2.5);
        seviye(Math.min(1, rms * 8));
        if (ses) { konustu++; son = t; }
        if (konustu > 2 ? t - son > 1300 || t > 30000 : t > 7000) break;
      }
      kayit.stop(); await bitti;
      if (oturum.iptal || konustu < 3) return null;
      const ham = await ctx.decodeAudioData(await new Blob(parca).arrayBuffer());
      const off = new OfflineAudioContext(1, Math.ceil(ham.duration * 16000), 16000), src = off.createBufferSource();
      src.buffer = ham; src.connect(off.destination); src.start();
      return toB64(wav((await off.startRendering()).getChannelData(0), 16000));
    } finally { akis?.getTracks().forEach(t => t.stop()); ctx?.close(); this.aktif = null; seviye(0); }
  },
  kes() { if (this.aktif) this.aktif.iptal = true; },
  bitir() { if (this.aktif) this.aktif.bitir = true; },
};

function sesListesi() { // Windows sesleri bazen geç yüklenir
  return new Promise(r => { const v = speechSynthesis.getVoices(); if (v.length) return r(v); const t = setTimeout(() => r(speechSynthesis.getVoices()), 1500); speechSynthesis.addEventListener('voiceschanged', () => { clearTimeout(t); r(speechSynthesis.getVoices()); }, { once: true }); });
}
const Konusma = {
  no: 0, kaynak: null,
  sus() { this.no++; speechSynthesis.cancel(); try { this.kaynak?.stop(); } catch { /* zaten durmuş */ } this.kaynak = null; },
  // Bitince çözülür. basla: ses gerçekten başladığında çağrılır (ağız hareketi için).
  async soyle(metin, a, getir, basla) {
    this.sus(); const no = this.no;
    const v = await sesListesi(), tr = v.filter(x => /^tr/i.test(x.lang));
    if (a.motor === 'gemini' || !tr.length) {
      const s = await getir(metin).catch(() => null);
      if (no !== this.no) return;
      if (s && await this.cal(s, basla)) return;
    }
    if (no !== this.no || !tr.length) return; // Türkçe ses yoksa yabancı aksanla okumak yerine balon yeterli
    await new Promise(r => {
      const u = new SpeechSynthesisUtterance(metin);
      u.voice = tr.find(x => x.name === a.windowsSesi) || tr[0]; u.lang = 'tr-TR'; u.rate = a.hiz; u.pitch = a.ton;
      u.onstart = basla; u.onend = u.onerror = r; this.u = u;
      speechSynthesis.speak(u);
      setTimeout(r, 8000 + metin.length * 130); // bazı Windows sesleri bitişi bildirmez
    });
  },
  async cal({ mime, data }, basla) {
    const ctx = new AudioContext();
    try {
      const u = fromB64(data), rate = Number(/rate=(\d+)/.exec(mime)?.[1]) || 24000;
      const pcm = /l16|pcm/i.test(mime) && String.fromCharCode(...u.subarray(0, 4)) !== 'RIFF';
      const b = await ctx.decodeAudioData((pcm ? wav(Float32Array.from(new Int16Array(u.buffer, 0, u.length >> 1), x => x / 32768), rate) : u).buffer);
      await new Promise(r => { const s = this.kaynak = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.onended = r; s.start(); basla(); });
      return true;
    } catch (e) { console.error('ses çalınamadı', e); return false; } finally { ctx.close(); }
  },
};
