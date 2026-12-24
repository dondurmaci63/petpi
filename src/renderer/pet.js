/* global petpi, Character, PetMoves, Mikrofon, Konusma, Kulak, PetAd */
const $ = id => document.getElementById(id), cv = $('tuval'), pet = new Character(cv), st = pet.state;
let ayar = null, sonSes = false, gizle = 0, gorunur = true, sonId = null, mesgul = false, onayId = null, sira = 0, durakla = false, bosta = false, onayAn = 0;

function uygula(o) {
  ayar = o.ayarlar;
  pet.setLook(ayar.gorunum); pet.speed = ayar.canlilik.animasyonHizi; pet.stage = o.evre;
  const b = ayar.gorunum.boyut, k = Math.min(devicePixelRatio, ayar.dusukSistem ? 1.5 : 2);
  cv.style.width = 240 * b + 'px'; cv.style.height = 250 * b + 'px'; cv.width = Math.round(240 * b * k); cv.height = Math.round(250 * b * k);
  document.body.classList.toggle('gizlilik', ayar.gizlilik); $('kulak').title = ayar.gizlilik ? 'Gizlilik modu açık' : 'Adını söylemeni bekliyor';
  kulakAyarla();
}
const kulakAyarla = () => Kulak.ayarla(ayar.ses.adiyla && !ayar.gizlilik && !durakla, ayar.ses.kapaliMikler, ayar.petAdi);
// Boştayken yavaş, hareket ederken akıcı çizer; işlemciyi yormaz.
function dongu() {
  const ciz = gorunur && !durakla;
  if (ciz) pet.draw(performance.now());
  setTimeout(dongu, !ciz ? 1000 : pet.busy ? (ayar.dusukSistem ? 42 : 25) : bosta ? 330 : st.uyuyor ? 200 : 83);
}

// --- Balon ---
function balon(metin, { adim, id, sure, onay } = {}) {
  clearTimeout(gizle);
  $('balon').hidden = false; $('balon').classList.toggle('adim', !!adim);
  $('yazi').textContent = metin; $('yazi').scrollTop = 0;
  $('onay').hidden = !onay; $('puan').hidden = !id; sonId = id || null;
  if (sure) kapat(sure);
}
function kapat(ms) { clearTimeout(gizle); gizle = setTimeout(() => { if ($('balon').matches(':hover') || onayId) return kapat(2000); $('balon').hidden = true; }, ms); }
const okuma = m => 3500 + m.length * 55;

async function konus(o) {
  const no = ++sira; soz = { metin: o.metin, bitis: performance.now() };
  balon(o.metin, { id: o.id, sure: o.kalici ? 120000 : okuma(o.metin) + 4000 });
  if (o.soru) yaziAc(true);
  if (ayar.ses.konussun && !o.sessiz && gorunur) {
    if (kayitta) Mikrofon.kes();
    komutKapat();
    await Konusma.soyle(o.metin, o.yerel ? { ...ayar.ses, motor: 'windows' } : ayar.ses, async t => o.yerel ? null : petpi.cagir('seslendir', t), () => { if (no === sira) { st.konusuyor = true; clearTimeout(gizle); } });
    if (no !== sira) return;
    st.konusuyor = false; soz.bitis = performance.now(); durum();
    if (!o.kalici) kapat(o.id ? 7000 : 3500);
  }
  if (o.cevap && sonSes && ayar.ses.surekliSohbet) komutBekle();
}
function sus() { sira++; if (st.konusuyor) soz.bitis = performance.now(); Konusma.sus(); st.konusuyor = false; Mikrofon.kes(); komutKapat(); sonSes = false; durum(); }

async function dinle(mikrofon) {
  if (kayitta) return Mikrofon.bitir();
  if (!ayar.anahtarVar && Kulak.mikler.size) { sus(); return komutBekle(); } // anahtarsız da bu bilgisayarda anlar
  komutKapat(); duydu(false);
  sira++; Konusma.sus(); st.konusuyor = false;
  if (typeof mikrofon !== 'string') mikrofon = undefined; // düğmeden gelen olay
  kayitta = true; st.uyuyor = false; durum(); if (!onayId) balon('Dinliyorum…', { adim: true });
  let kayit = null, hata = null;
  try { kayit = await Mikrofon.dinle(v => document.body.style.setProperty('--seviye', v), mikrofon); } catch (e) { hata = e; }
  kayitta = false; durum();
  if (hata) return balon(hata.name === 'NotFoundError' ? 'Mikrofon bulamadım. Takılı mı?' : hata.name === 'NotAllowedError' ? 'Mikrofon izni yok. Windows Ayarlar > Gizlilik > Mikrofon bölümünden masaüstü uygulamalarına izin ver.' : 'Mikrofonu açamadım: ' + hata.message, { sure: 9000 });
  if (!kayit) { sonSes = false; if (!onayId) $('balon').hidden = true; return; }
  sonSes = true; st.dusunuyor = true; if (!onayId) balon('Anlamaya çalışıyorum…', { adim: true });
  const t = await petpi.cagir('ses', kayit).catch(() => '');
  if (!t) { sonSes = false; st.dusunuyor = mesgul; durum(); }
}
function durum() { Kulak.durakli = kayitta; st.dinliyor = kayitta || adDuyuldu || !!komutAn; document.body.classList.toggle('dinliyor', st.dinliyor); document.body.classList.toggle('mesgul', mesgul || st.konusuyor); $('dur').hidden = !(mesgul || st.konusuyor); }

// --- Seslenince cevap ---
// kayitta: düğmeyle kayıt sürüyor. adDuyuldu: cümlede adı geçti, cümlenin bitmesi bekleniyor. komutAn: adı söylendi, sıradaki cümle komut.
let soz = { metin: '', bitis: 0 }, ders = null, kayitta = false, adDuyuldu = false, komutAn = 0, komutSaat = 0, sonDuyulan = null;
const duyulan = () => (ayar.seslenme.ad === ayar.petAdi ? ayar.seslenme.duyulan : []);
const EFENDIM = ['Efendim?', 'Buyur?', 'Buradayım!'];
const cagriMi = s => (komutAn ? { komut: s.metin.replace(/^(efendim|buyur|buradayım) ?/, ''), emin: true } : PetAd.seslenme(s, ayar.petAdi, duyulan(), Kulak.varyant));
// Hoparlörden kendi sesini duyup kendine cevap vermesin
const kendiSesi = basla => !komutAn && (st.konusuyor || basla < soz.bitis + 400) && (PetAd.bul(soz.metin, ayar.petAdi) || duyulan().some(d => PetAd.bul(soz.metin, d)) || PetMoves.normalize(soz.metin).split(' ').some(w => Kulak.varyant?.kabul.has(w)));
function duydu(acik) { if (acik === adDuyuldu) return; adDuyuldu = acik; document.body.classList.toggle('duydu', acik); durum(); }
const balonKapat = () => { if (!onayId && !mesgul) $('balon').hidden = true; };
// Adını duyduğu an: dinleme duruşu ve balon. Tını çalmaz, hoparlörden mikrofona karışıp komutu bozar.
function kulakKesil() {
  st.uyuyor = false; duydu(true);
  if (!onayId) balon('Dinliyorum…', { adim: true });
}
function komutKapat() { clearTimeout(komutSaat); if (komutAn) { komutAn = 0; durum(); } }
// Sıradaki cümleyi adını söylemeden de dinler. Sürekli dinleme kapalıysa düğmedeki gibi kayıt alır.
function komutBekle() {
  if (!Kulak.mikler.size) return dinle();
  clearTimeout(komutSaat); komutAn = performance.now(); durum();
  if (!onayId) balon('Dinliyorum…', { adim: true });
  komutSaat = setTimeout(function son() {
    if (Kulak.parca && performance.now() - komutAn < 25000) { komutSaat = setTimeout(son, 500); return; } // cümlesi bitsin
    komutKapat(); sonSes = false; balonKapat();
  }, 8000);
}
// Yalnızca adını duydu: cevap verip komutu bekler
async function efendim() {
  const no = ++sira, m = EFENDIM[no % 3];
  if (!onayId) balon(m, { adim: true });
  if (ayar.ses.konussun) { st.konusuyor = true; soz = { metin: m, bitis: 0 }; await Konusma.soyle(m, { ...ayar.ses, motor: 'windows' }, async () => null, () => {}); if (no !== sira) return; st.konusuyor = false; soz.bitis = performance.now(); }
  komutBekle();
}
Kulak.olay = {
  durum: (acik, mikler) => { document.body.classList.toggle('kulak', acik); petpi.cagir('mikrofonlar', mikler); },
  hata: m => balon(m, { sure: 12000 }),
  aday: s => {
    if (ders || kendiSesi(s.basla)) return null;
    const c = cagriMi(s);
    if (c && !adDuyuldu && !komutAn) kulakKesil();
    return c;
  },
  birakti: () => { duydu(false); if (!komutAn && !kayitta) balonKapat(); },
  bitti: async s => {
    const acildi = adDuyuldu; duydu(false);
    if (ders) return dersAl(s.metin);
    if (kayitta) return;
    const kendi = kendiSesi(s.basla); let c = kendi ? null : cagriMi(s);
    // Cümle sürerken adını net duyup sonunda başka bir şey yazdıysa boşa gitmesin: anahtar varsa ses kesin yazıya dökülür, yoksa "Efendim?" der
    if (!c && !kendi && acildi && s.goruldu > 3) c = { komut: ayar.anahtarVar ? s.metin : '', emin: false };
    if (s.metin || s.adMetni) sonDuyulan = { metin: s.metin, ad: !!c, an: Date.now() };
    if (!c || (komutAn && !c.komut)) { if (acildi && !komutAn) balonKapat(); return; }
    const bekleniyordu = !!komutAn; komutKapat();
    if (st.konusuyor) sus();
    await petpi.cagir('seslenildi');
    // Adından sonra konuşmaya devam etmiş ama yazıya dökülememiş olabilir
    if (!c.komut && !(ayar.anahtarVar && s.sesli > ayar.petAdi.length * .1 + .4)) {
      return efendim();
    }
    sonSes = true; if (!onayId) balon(c.komut ? '“' + c.komut + '”' : 'Bir saniye…', { adim: true, sure: 6000 });
    // Bir işe izin verirken yanlış duymaya yer yok: "evet" ancak kesin yazıya dökümle ya da düğmeyle geçer
    const yanit = await petpi.cagir('seslen', { komut: c.komut, emin: c.emin, ses: toB64(wav(s.ses, 16000)) });
    if (yanit === 'efendim') return efendim();
    if (yanit === 'degil') { sonSes = false; if (!bekleniyordu) balonKapat(); else if (!onayId) balon('Seni duyamadım, bir daha söyler misin?', { adim: true, sure: 4000 }); }
  },
};
function ogret() {
  if (!ayar.ses.adiyla) return balon('Önce Ayarlardan "Adını söyleyince cevap versin" seçeneğini aç.', { sure: 8000 });
  sus(); ders = []; balon(`Bana üç kez seslen, arada biraz bekle: “${ayar.petAdi}”`, { sure: 60000 });
  clearTimeout(ogret.t); ogret.t = setTimeout(() => { if (ders) { ders = null; balon('Bu sefer duyamadım. Mikrofonunu kontrol edip menüden yeniden deneyelim.', { sure: 8000 }); } }, 60000);
}
async function dersAl(metin) {
  const m = PetAd.sade(metin);
  if (!m || m.split(' ').length > ayar.petAdi.trim().split(/\s+/).length + 1) return balon(`Anlayamadım. Yalnızca adımı söyle: “${ayar.petAdi}”`, { sure: 30000 });
  ders.push(m);
  if (ders.length < 3) return balon(`${ders.length}/3 tamam. Bir daha söyle.`, { sure: 30000 });
  const d = ders; ders = null; clearTimeout(ogret.t);
  await petpi.cagir('ad-ogrenildi', d); pet.play(['sevin']); konus({ metin: 'Öğrendim! Artık bana seslenmen yeterli.' });
}

function yaziAc(sessizce) { $('giris').hidden = false; if (!sessizce) { petpi.cagir('odak', true); setTimeout(() => $('metin').focus(), 60); } }
function yaziKapat() { $('giris').hidden = true; $('metin').value = ''; petpi.cagir('odak', false); }

// Ayarlardaki mikrofon denemesi: seviyeleri ve son duyulanı bir dakika boyunca bildirir
function dene() {
  clearInterval(dene.t); sonDuyulan = null; const bas = Date.now();
  dene.t = setInterval(() => {
    const bitti = Date.now() - bas > 60000; if (bitti) clearInterval(dene.t);
    petpi.cagir('mikrofon-durum', { bitti, acik: Kulak.acik, hazir: !!Kulak.adTanima, mikler: [...Kulak.mikler.values()].map(m => ({ ad: m.ad, ses: m.rms || 0 })), duyulan: sonDuyulan });
  }, 200);
}

petpi.dinle(o => ({
  dene,
  ayar: () => uygula(o),
  evre: () => { pet.stage = o.evre; },
  hareket: () => pet.play(o.adimlar),
  uyku: () => { st.uyuyor = o.acik; if (o.acik) sus(); },
  yuru: () => { st.yuruyor = o.acik; if (o.yon) st.yon = o.yon; if (!o.acik) st.yon = 1; },
  dusun: () => { mesgul = st.dusunuyor = o.acik; durum(); if (o.acik) balon('Düşünüyorum…', { adim: true }); },
  adim: () => { if (!onayId) balon(o.metin, { adim: true, sure: mesgul ? 0 : 4000 }); },
  duydum: () => balon('“' + o.metin + '”', { adim: true }),
  balon: () => konus(o),
  onay: () => { 
    onayId = o.id; onayAn = performance.now(); pet.play(['sasir']);
    const m = o.metin.replace(/[\u0000-\u0008\u000b-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').replace(/\s*\n\s*/g, '\n').replace(/[^\S\n]{3,}/g, ' … ');
    balon(m, { onay: true });
    $('uzun').hidden = $('yazi').scrollHeight <= $('yazi').clientHeight + 4;
    $('evet').disabled = true; setTimeout(() => { $('evet').disabled = false; }, 600); // yanlışlıkla tıklanmasın
  },
  onaybitti: () => { onayId = null; $('balon').hidden = true; },
  dinle: () => dinle(), yaz: () => yaziAc(), sus, ogren: ogret,
  durakla: () => { durakla = o.acik; kulakAyarla(); }, bosta: () => { bosta = o.acik; },
  gorunur: () => { gorunur = o.acik; if (!gorunur) sus(); },
}[o.tip]?.()));

// --- Fare: karaktere basıp sürükle, tıkla sev, çift tıkla konuş, sağ tıkla menü ---
let fareIc = null, bas = null, tik = 0;
const uzerinde = (x, y) => {
  const el = document.elementFromPoint(x, y);
  if (el?.closest('.ui')) return true;
  if (el !== cv) return false;
  const r = cv.getBoundingClientRect(), dx = (x - r.left - r.width / 2) / (r.width * .33), dy = (y - r.top - r.height * .56) / (r.height * .42);
  return dx * dx + dy * dy < 1;
};
addEventListener('mousemove', e => {
  const ic = !!bas || uzerinde(e.clientX, e.clientY);
  const r = cv.getBoundingClientRect(); st.bakis = [Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 90)), Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / 90))];
  if (ic !== fareIc) { fareIc = ic; petpi.cagir('fare', !ic); document.body.classList.toggle('yakin', ic); }
  if (bas && !bas.suruk && Math.hypot(e.screenX - bas.x, e.screenY - bas.y) > 6) { bas.suruk = true; petpi.cagir('tut'); }
});
document.addEventListener('mouseleave', () => { if (bas) return; fareIc = false; st.bakis = [0, 0]; petpi.cagir('fare', true); document.body.classList.remove('yakin'); });
cv.addEventListener('pointerdown', e => { if (e.button) return; cv.setPointerCapture(e.pointerId); bas = { x: e.screenX, y: e.screenY }; });
const birak = () => { if (!bas) return; const s = bas.suruk; bas = null; if (s) { petpi.cagir('birak'); return; }
  if (tik) { clearTimeout(tik); tik = 0; dinle(); } else tik = setTimeout(() => { tik = 0; petpi.cagir('oksa'); }, 260); };
cv.addEventListener('pointerup', birak); cv.addEventListener('lostpointercapture', birak);
addEventListener('contextmenu', e => { if (uzerinde(e.clientX, e.clientY) && e.target.tagName !== 'INPUT') petpi.cagir('menu'); });

$('mik').onclick = dinle; $('yazac').onclick = () => ($('giris').hidden ? yaziAc() : yaziKapat()); $('menu').onclick = () => petpi.cagir('menu');
$('dur').onclick = () => petpi.cagir('durdur');
$('evet').onclick = () => performance.now() - onayAn > 550 && petpi.cagir('onay', { id: onayId, evet: true }); $('hayir').onclick = () => petpi.cagir('onay', { id: onayId, evet: false });
const puanla = p => () => { petpi.cagir('puan', { id: sonId, puan: p }); $('puan').hidden = true; pet.play([p > 0 ? 'sevin' : 'egil']); };
$('iyi').onclick = puanla(1); $('kotu').onclick = puanla(-1);
$('metin').onfocus = () => petpi.cagir('odak', true);
$('metin').onpointerdown = () => petpi.cagir('odak', true);
$('metin').onkeydown = e => { if (e.key === 'Escape') yaziKapat(); };
$('giris').onsubmit = e => { e.preventDefault(); const t = $('metin').value.trim(); if (!t) return; $('metin').value = ''; sonSes = false; petpi.cagir('mesaj', t); };

petpi.cagir('pet-hazir').then(o => { uygula(o); dongu(); });
navigator.getBattery?.().then(b => {
  if (b.charging && b.chargingTime === 0 && b.level === 1 && b.dischargingTime === Infinity) { /* masaüstü olabilir: pil yok sayılır, değişirse bildirilir */ }
  else bildirPil();
  function bildirPil() { petpi.cagir('pil', { yuzde: b.level * 100, sarj: b.charging }); }
  b.onlevelchange = b.onchargingchange = bildirPil;
}).catch(() => {});
