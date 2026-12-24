/* global petpi, Character, PetMoves, PetLooks, Konusma, sesListesi */
const $ = s => document.querySelector(s);
const { PARTS, COLORS, SPECIES, preset } = PetLooks, { MOVES } = PetMoves;
let D, A, sekme = 'karakter', taslak = { ad: '', adimlar: [], eski: null };
const kar = new Character($('#onizleme')); kar.stage = 4;

// h('button.ana', {onclick}, 'Metin', ...) -> öğe
function h(tag, props, ...ic) {
  const [ad, ...sinif] = tag.split('.'), e = document.createElement(ad);
  if (sinif.length) e.className = sinif.join(' ');
  for (const k in props) k.startsWith('aria') || k === 'role' ? e.setAttribute(k.replace(/^aria(?=[A-Z])/, 'aria-').toLowerCase(), props[k]) : (e[k] = props[k]);
  e.append(...ic.flat().filter(x => x !== null && x !== undefined && x !== false)); return e;
}
let bt, dene = null;
let ogrenSonuc = '';
function bildir(m, hata) { const b = $('#bildirim'); b.textContent = m; b.className = hata ? 'hata' : ''; b.hidden = false; clearTimeout(bt); bt = setTimeout(() => { b.hidden = true; }, hata ? 7000 : 2500); }
const cagir = (ad, v) => petpi.cagir(ad, v).catch(e => { bildir(e.message, true); throw e; });
let kt, bekleyen = {};
function kaydet(p) { Object.assign(A, p); Object.assign(bekleyen, p); clearTimeout(kt); kt = setTimeout(gonder, 150); }
function gonder() { clearTimeout(kt); const p = bekleyen; bekleyen = {}; return Object.keys(p).length ? cagir('ayar-kaydet', JSON.parse(JSON.stringify(p))) : Promise.resolve(); }
const alt = (grup, p) => kaydet({ [grup]: { ...A[grup], ...p } });
function gorunum(p, yenile) { alt('gorunum', p); kar.setLook(A.gorunum); if (yenile) ciz(); }

// --- Ortak parçalar ---
const secenek = (sec, deger, fn) => h('div.secenek', {}, Object.entries(sec).map(([k, ad]) => h('button' + (k === String(deger) ? '.secili' : ''), { type: 'button', ariaPressed: String(k === String(deger)), onclick: () => { fn(k); ciz(); } }, ad)));
const satir = (ad, ic, not) => h('div.satir', {}, h('span', {}, ad, not && h('small', {}, not)), ic);
const kutu = (ad, not, deger, fn) => h('label.onay', {}, h('input', { type: 'checkbox', checked: deger, onchange: e => fn(e.target.checked) }), h('span', {}, ad, not && h('small', {}, not)));
const kaydirma = (ad, d, min, max, step, fn) => satir(ad, h('input', { type: 'range', min, max, step, value: d, ariaLabel: ad, oninput: e => fn(Number(e.target.value)) }));

const SEKME = {
  karakter: ['Karakter', () => {
    const g = A.gorunum, gruplar = [...new Set(Object.values(SPECIES).map(s => s.grup))];
    return [
      h('h2', {}, 'Karakterini seç'), h('p.soluk', {}, 'Bir türle başla, sonra her parçasını ve rengini istediğin gibi değiştir.'),
      gruplar.map(gr => [h('p.grup', {}, gr), h('div.turler', {}, Object.entries(SPECIES).filter(([, s]) => s.grup === gr).map(([id, s]) => {
        const k = h('canvas', { width: 168, height: 176 }), c = new Character(k); c.stage = 4; c.nextBlink = 1e12; c.setLook(preset(id)); c.draw(1);
        return h('button' + (g.tur === id && !g.resim ? '.secili' : ''), { type: 'button', onclick: async () => { if (A.gorunum.resim) A.gorunum = await cagir('resim-kaldir'); gorunum(preset(id), true); kar.play(['sevin']); } }, k, s.ad);
      }))]).flat(),
      h('h2', {}, 'Parçalar'), Object.entries(PARTS).map(([k, p]) => satir(p.ad, secenek(p.sec, g[k], v => gorunum({ [k]: v })))),
      h('h2', {}, 'Renkler'), h('div.renkler', {}, Object.entries(COLORS).map(([k, ad]) => h('label', {}, h('input', { type: 'color', value: g[k], oninput: e => gorunum({ [k]: e.target.value }) }), ad))),
      h('div.yan', { style: 'margin-top:14px' }, h('button', { type: 'button', onclick: rastgele }, 'Bana sürpriz yap')),
      h('h2', {}, 'Boyut ve kendi resmin'), kaydirma('Boyut', g.boyut, .6, 1.6, .05, v => gorunum({ boyut: v })),
      satir('Kendi resmin', h('div.yan', {}, h('button', { type: 'button', onclick: async () => { await gonder(); const r = await cagir('resim-sec'); if (r) { A.gorunum = r; kar.setLook(r); ciz(); } } }, 'Resim seç'), g.resim && h('button', { type: 'button', onclick: async () => { A.gorunum = await cagir('resim-kaldir'); kar.setLook(A.gorunum); ciz(); } }, 'Resmi kaldır')), 'Arka planı saydam PNG en iyi sonucu verir'),
    ];
  }],
  kisilik: ['Kişilik ve ses', () => {
    const s = A.ses, sesler = h('select', { onchange: e => alt('ses', { windowsSesi: e.target.value }) }, h('option', {}, 'Yükleniyor…')), not = h('small.soluk', {});
    sesListesi().then(v => { const tr = v.filter(x => /^tr/i.test(x.lang)); sesler.replaceChildren(...tr.map(x => h('option', { value: x.name, selected: x.name === s.windowsSesi }, x.name))); if (!tr.length) { sesler.replaceChildren(h('option', {}, 'Türkçe ses yüklü değil')); not.replaceChildren('Windows ayarlarından Türkçe konuşma paketini ekle ya da Gemini sesini kullan. ', h('button', { type: 'button', onclick: () => cagir('windows-sesleri') }, 'Ses ayarlarını aç')); } });
    const G = ['Puck', 'Kore', 'Leda', 'Zephyr', 'Aoede', 'Charon', 'Fenrir', 'Orus'];
    return [
      h('h2', {}, 'Tanışalım'), satir('Sana nasıl seslensin?', h('input', { type: 'text', maxLength: 40, value: A.kullaniciAdi, placeholder: 'Adın ya da lakabın', oninput: e => kaydet({ kullaniciAdi: e.target.value }) })),
      satir('Kişiliği', secenek({ neseli: 'Neşeli', sakin: 'Sakin', bilge: 'Bilge', haylaz: 'Haylaz', ciddi: 'Ciddi', tsundere: 'Tsundere' }, A.kisilik, v => kaydet({ kisilik: v }))),
      h('h2', {}, 'Sesi'), kutu('Cevaplarını sesli söylesin', '', s.konussun, v => alt('ses', { konussun: v })),
      kutu('Kesintisiz sohbet', 'Sesli konuştuğunda cevabını verir, sonra seni yeniden dinler. Susarsan adını söylemeni bekler.', s.surekliSohbet, v => alt('ses', { surekliSohbet: v })),
      h('h2', {}, 'Seslenince cevap'),
      kutu('Adını söyleyince cevap versin', 'Bilgisayarın ve kulaklığın mikrofonunu sürekli dinler. Dinleme bu bilgisayarda yapılır, kaydedilmez. Yalnızca ona seslendiğin ya da adını duyar gibi olduğu cümle Google’a gider.', s.adiyla, v => { alt('ses', { adiyla: v }); ciz(); }),
      s.adiyla && satir('Adını sesinden öğret', h('button', { type: 'button', onclick: async () => { await gonder(); await cagir('ad-ogret'); bildir('Karakterinin yanındaki yazıyı izle.'); } }, 'Öğret'), 'Seslendiğinde duymuyorsa üç kez söyleyip öğret'),
      s.adiyla && satir('Mikrofonu dene', h('button', { type: 'button', onclick: async () => { await gonder(); dene = { bas: Date.now(), enYuksek: 0 }; ciz(); await cagir('mikrofon-dene'); } }, 'Dene'), 'Sesin geliyor mu, ne duyuyor, buradan bak'),
      s.adiyla && dene && h('div.deneme', { id: 'deneme' }, h('p', {}, 'Hazırlanıyor…')),
      s.adiyla && (A.mikler || []).map(m => kutu(m, /bluetooth|hands-free|airpods|buds/i.test(m) ? 'Bluetooth kulaklıkta mikrofon açıkken müzik kalitesi düşebilir.' : '', !s.kapaliMikler.includes(m), v => alt('ses', { kapaliMikler: v ? A.ses.kapaliMikler.filter(x => x !== m) : [...A.ses.kapaliMikler, m] }))),
      satir('Ses kaynağı', secenek({ windows: 'Windows sesi', gemini: 'Gemini sesi' }, s.motor, v => alt('ses', { motor: v })), s.motor === 'gemini' ? 'Daha doğal, günlük ücretsiz sınırı var' : 'Sınırsız, internetsiz çalışır'),
      s.motor === 'gemini' ? satir('Ses', secenek(Object.fromEntries(G.map(x => [x, x])), s.geminiSesi, v => alt('ses', { geminiSesi: v })))
        : [satir('Ses', h('div', {}, sesler, not)), kaydirma('Konuşma hızı', s.hiz, .7, 1.5, .05, v => alt('ses', { hiz: v })), kaydirma('İncelik', s.ton, .5, 2, .05, v => alt('ses', { ton: v }))],
      h('button', { type: 'button', onclick: async e => { const b = e.target; b.disabled = true; try { await gonder(); const v = await sesListesi(); if (A.ses.motor === 'windows' && !v.some(x => /^tr/i.test(x.lang)) && !A.anahtarVar) return bildir('Bu bilgisayarda Türkçe Windows sesi yok. Ses paketini ekle ya da Gemini anahtarı gir.', true); await Konusma.soyle(`Merhaba, ben ${A.petAdi}. Sesim böyle, beğendin mi?`, A.ses, () => cagir('ses-dene', A.ses.geminiSesi), () => { kar.state.konusuyor = true; }); } finally { kar.state.konusuyor = false; b.disabled = false; } } }, 'Sesi dene'),
    ];
  }],
  animasyon: ['Animasyonlar', () => {
    const c = A.canlilik, adim = h('div.adimlar', {}, taslak.adimlar.length ? taslak.adimlar.map((id, i) => h('button', { type: 'button', title: 'Çıkar', onclick: () => { taslak.adimlar.splice(i, 1); ciz(); } }, `${i + 1}. ${MOVES[id].ad} ×`)) : h('span.soluk', {}, 'Aşağıdan sırayla hareket ekle'));
    const ad = h('input', { type: 'text', maxLength: 40, value: taslak.ad, placeholder: 'Örneğin: Zafer dansı', oninput: e => { taslak.ad = e.target.value; } });
    return [
      h('h2', {}, 'Animasyonların'), h('p.soluk', {}, 'Adını söylediğinde ya da yazdığında oynatır. Bazen de canı isteyince kendi yapar.'),
      h('ul', {}, A.animasyonlar.map((a, i) => h('li', {}, h('span', {}, h('b', {}, a.ad), h('small', {}, a.adimlar.map(x => MOVES[x]?.ad).join(', '))), h('div.yan', {}, h('button', { type: 'button', onclick: () => kar.play(a.adimlar) }, 'Oynat'), h('button', { type: 'button', onclick: () => { taslak = { ad: a.ad, adimlar: [...a.adimlar], eski: i }; ciz(); } }, 'Düzenle'), h('button', { type: 'button', onclick: () => { taslak = { ad: '', adimlar: [], eski: null }; kaydet({ animasyonlar: A.animasyonlar.filter((_, k) => k !== i) }); ciz(); } }, 'Sil'))))),
      h('h2', {}, taslak.eski === null ? 'Yeni animasyon yap' : 'Animasyonu düzenle'), ad, adim,
      h('div.secenek', {}, Object.entries(MOVES).map(([id, m]) => h('button', { type: 'button', onclick: () => { if (taslak.adimlar.length < 12) taslak.adimlar.push(id); kar.play([id]); ciz(); } }, '+ ' + m.ad))),
      h('div.yan', { style: 'margin-top:14px' }, h('button', { type: 'button', disabled: !taslak.adimlar.length, onclick: () => kar.play(taslak.adimlar) }, 'Önizle'), h('button.ana', { type: 'button', onclick: () => {
        const isim = taslak.ad.trim(), ayni = A.animasyonlar.findIndex(x => PetMoves.normalize(x.ad) === PetMoves.normalize(isim));
        if (!PetMoves.normalize(isim)) return bildir('Animasyona bir ad ver.', true); if (!taslak.adimlar.length) return bildir('En az bir hareket ekle.', true); if (ayni >= 0 && ayni !== taslak.eski) return bildir('Bu adda bir animasyon zaten var.', true);
        const l = [...A.animasyonlar], y = { ad: isim, adimlar: taslak.adimlar }; taslak.eski === null ? l.push(y) : (l[taslak.eski] = y); kaydet({ animasyonlar: l }); taslak = { ad: '', adimlar: [], eski: null }; kar.play(y.adimlar); bildir(`“${isim}” kaydedildi`); ciz();
      } }, 'Kaydet'), taslak.eski !== null && h('button', { type: 'button', onclick: () => { taslak = { ad: '', adimlar: [], eski: null }; ciz(); } }, 'Vazgeç')),
      h('h2', {}, 'Kendi istekleri'), satir('Ne sıklıkta?', secenek({ kapali: 'Hiç', az: 'Az', normal: 'Normal', cok: 'Çok' }, c.istekler, v => alt('canlilik', { istekler: v })), 'Acıkır, uykusu gelir, ilgi ister, sana sorular sorar'),
      kutu('İsteklerini sesli söylesin', 'Kapalıysa yalnızca konuşma balonu çıkar.', c.istekleriSeslendir, v => alt('canlilik', { istekleriSeslendir: v })),
      kutu('Ekranda gezinsin', '', c.gezinsin, v => alt('canlilik', { gezinsin: v })), kaydirma('Hareket hızı', c.animasyonHizi, .5, 2, .1, v => { alt('canlilik', { animasyonHizi: v }); kar.speed = v; }),
    ];
  }],
  zeka: ['Zekâ', () => {
    const k = h('input', { type: 'password', placeholder: A.anahtarVar ? 'Kayıtlı. Değiştirmek için yenisini yapıştır' : 'Anahtarı buraya yapıştır', autocomplete: 'off' });
    return [
      h('h2', {}, A.anahtarVar ? 'Zekâsı açık' : 'Zekâsını aç'),
      h('p', {}, 'Sohbet, sesini anlama, araştırma ve bilgisayarı kullanma Google Gemini ile çalışır. Ağır iş internette yapıldığı için bilgisayarın yorulmaz. Ücretsiz anahtar yeterlidir.'),
      h('ol', {}, h('li', { style: 'display:list-item;list-style:decimal;border:0;padding:3px 0' }, 'Anahtar sayfasını aç ve Google hesabınla gir.'), h('li', { style: 'display:list-item;list-style:decimal;border:0;padding:3px 0' }, '“Create API key” düğmesine bas, çıkan anahtarı kopyala.'), h('li', { style: 'display:list-item;list-style:decimal;border:0;padding:3px 0' }, 'Buraya yapıştır ve kaydet.')),
      h('div.yan', {}, h('button', { type: 'button', onclick: () => cagir('anahtar-al') }, 'Anahtar sayfasını aç'), k, h('button.ana', { type: 'button', onclick: async e => { const b = e.target; if (!k.value.trim()) return bildir('Önce anahtarı yapıştır.', true); b.disabled = true; b.textContent = 'Deneniyor…'; try { await cagir('anahtar-kaydet', k.value); A.anahtarVar = true; bildir('Zekâsı açıldı!'); kar.play(['sevin']); ciz(); } finally { b.disabled = false; b.textContent = 'Kaydet'; } } }, 'Kaydet'), A.anahtarVar && h('button', { type: 'button', onclick: async () => { await cagir('anahtar-kaydet', ''); A.anahtarVar = false; ciz(); } }, 'Anahtarı sil')),
      h('div.uyari', {}, h('b', {}, 'Bilmen gereken: '), 'yazdıkların, ses kayıtların ve bir iş için ekrana baktığında ekran görüntün Google’a gönderilir. Ücretsiz kullanımda Google bunları ürünlerini geliştirmek için kullanabilir. Şifre gibi gizli bilgileri paylaşma ve ekranda açık bırakma.'),
      h('p.soluk', {}, 'Anahtar olmadan da animasyon, saat, not, hatırlatıcı, uygulama ve site açma komutlarını yazarak kullanabilirsin.'),
    ];
  }],
  hafiza: ['Hafıza', () => {
    const y = h('input', { type: 'text', maxLength: 300, placeholder: 'Örneğin: Kahveyi sütsüz severim' });
    const guncelle = d => { D = d; ciz(); }, o = D.ogrenme, konu = h('input', { type: 'text', maxLength: 60, placeholder: 'Örneğin: Blender', ariaLabel: 'Öğreneceği program ya da konu' });
    const ogren = async (ad, v) => { ogrenSonuc = ''; o.calisiyor = true; ciz(); try { const d = await cagir(ad, v); ogrenSonuc = d.sonuc || ''; guncelle(d); } catch { D = await petpi.cagir('ayar-getir'); ciz(); } };
    return [
      h('h2', {}, 'Öğrenme modu'), h('p', {}, 'Düğmeye bas, bilgisayarına bakıp seni tanımaya çalışsın. Örneğin Creality Print kuruluysa 3D yazıcın olduğunu anlar, programın rehberini kendi veri setine indirir ve sorularına oradan hemen cevap verir.'),
      h('p.soluk', {}, 'Kurulu programların adlarına bakar ve klasörlerinde kaç resim, kaç belge gibi dosya türlerini sayar. Dosyalarını açmaz, adlarını kaydetmez. Program adları, bu sayılar ve hakkında bildikleri Gemini’ye gider. Banka, şifre, sağlık gibi hassas programlar ve gizli pencere listendekiler gitmez.'),
      A.gizlilik && h('p.uyari', {}, 'Gizlilik modu açık. Öğrenmesi için önce İzinler bölümünden kapat.'),
      !A.anahtarVar && h('p.uyari', {}, 'Gemini anahtarı yokken yalnızca basit çıkarımlar yapar, rehber indiremez.'),
      h('div.yan', {}, o.calisiyor ? h('button', { type: 'button', onclick: () => cagir('ogrenme-durdur') }, 'Durdur') : h('button.ana', { type: 'button', disabled: A.gizlilik, onclick: () => ogren('ogrenme-baslat') }, 'Beni öğren'),
        h('span.soluk', { id: 'ogrenmeAdim', role: 'status' }, o.calisiyor ? (o.adim || 'Başlıyorum') + '…' : ogrenSonuc || (o.son ? 'Son bakış: ' + new Date(o.son).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''))),
      h('h2', {}, 'Rehberleri'), o.rehberler.length ? h('ul', {}, o.rehberler.map(r => h('li', {}, h('span', {}, h('b', {}, r.program), h('small', {}, `${r.ne ? r.ne + '. ' : ''}${r.parca} bölüm, ${r.internet ? `${r.kaynak} kaynaktan indirildi` : 'internetten değil, Gemini’nin kendi bilgisinden. Hata olabilir'}`)), h('button', { type: 'button', onclick: async () => guncelle(await cagir('rehber-sil', r.program)) }, 'Sil')))) : h('p.soluk', {}, 'Henüz rehberi yok.'),
      h('form.yan', { onsubmit: e => { e.preventDefault(); if (konu.value.trim()) ogren('rehber-ekle', konu.value.trim()); } }, konu, h('button', { disabled: o.calisiyor || A.gizlilik || !A.anahtarVar }, 'Rehberini indir')),
      h('h2', {}, 'Senin hakkında bildikleri'), h('p.soluk', {}, 'Sohbet ettikçe kendi öğrenir. Yanlış olanı silebilir, istediğini ekleyebilirsin.'),
      h('form.yan', { onsubmit: async e => { e.preventDefault(); if (y.value.trim()) guncelle(await cagir('bilgi-ekle', y.value)); } }, y, h('button', {}, 'Ekle')),
      D.bilgiler.length ? h('ul', {}, [...D.bilgiler].reverse().map(b => h('li', {}, h('span', {}, b.metin, b.kaynak === 'öğrenme modu' && h('small', {}, 'Bilgisayarından tahmin etti')), h('button', { type: 'button', onclick: async () => guncelle(await cagir('bilgi-sil', b.id)) }, 'Unut')))) : h('p.soluk', { style: 'margin-top:12px' }, 'Henüz bir şey bilmiyor. Sohbet edince burası dolacak.'),
      h('h2', {}, 'Öğrendiği beceriler'), D.beceriler.length ? h('ul', {}, D.beceriler.map(b => h('li', {}, h('span', {}, h('b', {}, b.ad), h('small', {}, b.adimlar)), h('button', { type: 'button', onclick: async () => guncelle(await cagir('beceri-sil', b.ad)) }, 'Unut')))) : h('p.soluk', {}, 'Bir işi başarınca tarifini buraya yazar ve sonra daha hızlı yapar.'),
      h('h2', {}, 'Veri klasörü'), h('p', {}, 'Her şey bilgisayarında, bu klasörde durur: ', h('code', {}, D.klasor)), h('p.soluk', {}, `Kendi veri setinde ${D.ornekSayisi} konuşma örneği var. Cevaplarına “İyi” ya da “Olmadı” dedikçe buna göre öğrenir.`), h('button', { type: 'button', onclick: () => cagir('klasor-ac') }, 'Klasörü aç'),
    ];
  }],
  asistan: ['Asistan', () => {
    const as = A.asistan, guncelle = d => { D = d; ciz(); };
    const yeni = h('input', { type: 'text', maxLength: 200, placeholder: 'Örneğin: Faturayı öde' }), ad = h('input', { type: 'text', maxLength: 40, placeholder: 'Ad: çalışma', ariaLabel: 'Rutin adı' }), hedef = h('input', { type: 'text', maxLength: 400, placeholder: 'chrome, spotify, youtube.com', ariaLabel: 'Açılacaklar' });
    return [
      h('h2', {}, 'Günün'), satir('Şehrin', h('input', { type: 'text', maxLength: 60, value: as.sehir, placeholder: 'Örneğin: İzmir', oninput: e => alt('asistan', { sehir: e.target.value }) }), 'Hava durumu için. Yalnızca şehir adı hava servisine (Open-Meteo) gider'),
      kutu('Sabah özeti', 'Günün ilk açılışında tarih, hava, hatırlatıcılar ve işlerini söyler.', as.sabah, v => alt('asistan', { sabah: v })),
      satir('Mola hatırlat', secenek({ 0: 'Kapalı', 30: '30 dk', 45: '45 dk', 60: '1 saat', 90: '1,5 saat' }, as.mola, v => alt('asistan', { mola: Number(v) })), 'Aralıksız çalışınca haber verir'),
      h('h2', {}, 'Yapılacaklar'),
      h('form.yan', { onsubmit: async e => { e.preventDefault(); if (yeni.value.trim()) guncelle(await cagir('is-ekle', yeni.value)); } }, yeni, h('button', {}, 'Ekle')),
      D.yapilacaklar.length ? h('ul', {}, D.yapilacaklar.map(t => h('li', {}, h('span' + (t.bitti ? '.bitti' : ''), {}, t.metin), h('div.yan', {}, !t.bitti && h('button', { type: 'button', onclick: async () => guncelle(await cagir('is-bitir', t.id)) }, 'Bitti'), h('button', { type: 'button', onclick: async () => guncelle(await cagir('is-sil', t.id)) }, 'Sil'))))) : h('p.soluk', { style: 'margin-top:12px' }, 'Listen boş. “Listeme süt al ekle” diyerek de ekleyebilirsin.'),
      h('h2', {}, 'Hatırlatıcılar'),
      D.hatirlaticilar.length ? h('ul', {}, D.hatirlaticilar.map(t => h('li', {}, h('span', {}, t.metin, h('small', {}, t.yazi)), h('button', { type: 'button', onclick: async () => guncelle(await cagir('hatirlatici-sil', t.id)) }, 'Sil')))) : h('p.soluk', {}, '“Yarın 9’da toplantıyı hatırlat” ya da “her gün 22’de ilacımı hatırlat” de.'),
      h('h2', {}, 'Rutinler'), h('p.soluk', {}, 'Tek sözle birkaç uygulama ve siteyi birlikte açar. Söylemen yeterli: “çalışma rutinini başlat”.'),
      as.rutinler.length > 0 && h('ul', {}, as.rutinler.map((t, i) => h('li', {}, h('span', {}, h('b', {}, t.ad), h('small', {}, t.hedefler.join(', '))), h('button', { type: 'button', onclick: () => { alt('asistan', { rutinler: A.asistan.rutinler.filter((_, j) => j !== i) }); ciz(); } }, 'Sil')))),
      h('form.yan', { onsubmit: e => {
        e.preventDefault(); const isim = ad.value.trim(), hedefler = hedef.value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 8);
        if (!PetMoves.normalize(isim) || !hedefler.length) return bildir('Bir ad ve açılacak en az bir şey yaz.', true);
        if (A.asistan.rutinler.length >= 20) return bildir('En çok 20 rutin olabilir.', true);
        if (A.asistan.rutinler.some(t => PetMoves.normalize(t.ad) === PetMoves.normalize(isim))) return bildir('Bu adda bir rutin zaten var.', true);
        alt('asistan', { rutinler: [...A.asistan.rutinler, { ad: isim, hedefler }] }); ciz(); bildir(`“${isim}” rutini hazır`);
      } }, ad, hedef, h('button', {}, 'Ekle')),
      h('h2', {}, 'Neler diyebilirsin?'), h('ul', {}, [['Öğrenme modunu aç', 'Bilgisayarına bakıp seni tanımaya çalışır'], ['Blender rehberini öğren', 'Rehberi indirir, sorularına oradan cevap verir'], ['Hava nasıl? Yarın hava nasıl?', 'Hava durumu'], ['25 dakika odaklan', 'Süre bitene kadar seni rahatsız etmez'], ['Seçili yazıyı oku', 'Seçtiğin yazıyı sesli okur'], ['Sonraki şarkı, müziği durdur', 'Müziği yönetir'], ['450’nin yüzde 20’si kaç?', 'Hesap yapar'], ['Bilgisayarın durumu nasıl?', 'Bellek, disk ve pil'], ['Zar at, yazı tura, taş kağıt makas', 'Oyun oynar'], ['Bilgisayarı kilitle', 'Ekranı kilitler']].map(([a, b]) => h('li', {}, h('b', {}, a), h('span', {}, b)))),
    ];
  }],
  izin: ['İzinler', () => [
    h('h2', {}, 'Ekranını okuma'),
    kutu('Gizlilik modu', 'Açıkken seni sürekli dinlemez, ekranına ve kopyaladığın yazıya bakmaz, fare ve klavyeyi kullanmaz. Ctrl+Alt+G ile de açıp kapatırsın.', A.gizlilik, v => { kaydet({ gizlilik: v }); ciz(); }),
    satir('Ekranımı okusun mu?', secenek({ kapali: 'Hiç', sor: 'Her iş için sor', acik: 'Ben isteyince sormadan' }, A.ekran, v => kaydet({ ekran: v })), 'Kendiliğinden bakmaz, yalnızca bir iş istediğinde'),
    A.ekran !== 'kapali' && satir('Neyi görsün?', secenek({ tum: 'Tüm ekran', pencere: 'Yalnızca öndeki pencere' }, A.ekranAlan, v => kaydet({ ekranAlan: v }))),
    satir('Gizli pencereler', h('textarea', { rows: 4, value: A.gizliPencereler.join(', '), ariaLabel: 'Gizli pencereler', onchange: e => { const l = [...new Set(e.target.value.split(/[,\n]/).map(x => x.trim()).filter(x => x.length > 1))].slice(0, 100); kaydet({ gizliPencereler: l }); e.target.value = l.join(', '); } }), 'Başlığında bu sözler geçen pencereleri siyah görür, yazılarını okuyamaz. Virgülle ayır'),
    h('h2', {}, 'Bilgisayarını ne kadar kullanabilsin?'),
    [['dikkatli', 'Dikkatli', 'Fareyi ve klavyeyi kullanmadan önce her iş için bir kez sorar.'], ['normal', 'Normal', 'Ayar değiştirme, uygulama açma ve tıklamayı kendisi yapar. Komut çalıştırma ve dosya değiştirmede sorar.'], ['serbest', 'Serbest', 'Basit komutları ve yeni dosyaları da sormadan yapar.']].map(([id, ad, not]) => h('label.onay', {}, h('input', { type: 'radio', name: 'izin', checked: A.izin === id, onchange: () => kaydet({ izin: id }) }), h('span', {}, h('b', {}, ad), h('small', {}, not)))),
    h('div.uyari', {}, 'Hangi seviyeyi seçersen seç silme, ödeme, mesaj gönderme ve riskli komutlardan önce sana sorması istenir. Yapay zekâ yine de hata yapabilir, önemli işlerde ekrana göz at. ', h('b', {}, 'Ctrl+Alt+S'), ' her şeyi anında durdurur.'),
    h('h2', {}, 'Neler yaptı?'), h('p.soluk', {}, 'Bilgisayarında yaptığı işlerin günlüğü. Yalnızca bu bilgisayarda durur.'),
    D.islemler.length ? h('ul.gunluk', {}, [...D.islemler].reverse().map(t => h('li', {}, h('span', {}, ARAC[t.arac] || t.arac, h('small', {}, t.ozet)), h('small', {}, `${new Date(t.zaman).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${t.sonuc}`)))) : h('p.soluk', {}, 'Henüz bir işlem yok.'),
    h('div.yan', {}, D.islemler.length > 0 && h('button', { type: 'button', onclick: async () => { D = await cagir('gunluk-sil'); ciz(); } }, 'Günlüğü sil'), sohbetSil()),
    h('h2', {}, 'Uygulama'), kutu('Bilgisayar açılınca ekrana gelsin', '', A.bilgisayarlaAcil, v => kaydet({ bilgisayarlaAcil: v })),
    kutu('Düşük sistem modu', 'Daha az kare çizer ve ekran kartını kullanmaz. Değişiklik uygulamayı kapatıp açınca tamamlanır.', A.dusukSistem, v => kaydet({ dusukSistem: v })),
    h('h2', {}, 'Kısayollar'), h('ul', {}, [['Ctrl+Alt+Boşluk', 'Sesli konuşmaya başla'], ['Ctrl+Alt+S', 'Yaptığı işi ve konuşmayı durdur'], ['Ctrl+Alt+G', 'Gizlilik modunu aç ya da kapat'], ['Tıkla', 'Sev'], ['Çift tıkla', 'Konuş'], ['Basılı tut', 'Taşı'], ['Sağ tıkla', 'Menü']].map(([a, b]) => h('li', {}, h('b', {}, a), h('span', {}, b)))),
    h('p.soluk', {}, 'PetPi ' + D.surum + '. Güncellemede ayarların, hafızan ve sohbetlerin korunur, öncesinde yedekleri alınır.'),
  ]],
};
const ARAC = { ekrana_bak: 'Ekrana baktı', ekran_yazisi: 'Ekrandaki yazıyı okudu', tikla: 'Tıkladı', yaz: 'Yazı yazdı', tus: 'Tuşa bastı', kaydir: 'Sayfayı kaydırdı', windows_ayari_ac: 'Ayar açtı', uygulama_ac: 'Uygulama açtı', site_ac: 'Site açtı', internette_ara: 'İnternette aradı', sayfa_oku: 'Sayfa okudu', komut_calistir: 'Komut çalıştırdı', dosya_yaz: 'Dosya yazdı', dosya_oku: 'Dosya okudu', dosya_sil: 'Dosya sildi', klasor_listele: 'Klasöre baktı', hatirla: 'Bilgi öğrendi', beceri_ogren: 'Beceri öğrendi', hatirlatici_kur: 'Hatırlatıcı kurdu', hava: 'Havaya baktı', pano_oku: 'Kopyalanan yazıyı okudu', pano_yaz: 'Panoya yazdı', bilgisayar_durumu: 'Bilgisayarın durumuna baktı', yapilacaklar: 'Yapılacaklara baktı', bilgisayari_kilitle: 'Bilgisayarı kilitledi', odak: 'Odak süresi', bekle: 'Bekledi', not_al: 'Not aldı', hatirlatici_listele: 'Hatırlatıcılara baktı', hatirlatici_iptal: 'Hatırlatıcıyı iptal etti', hareket_yap: 'Hareket yaptı', onay_iste: 'Onay istedi' };
// Geri alınamaz: ikinci tıklamada siler
function sohbetSil() {
  const b = h('button', { type: 'button', onclick: async () => {
    if (!b.dataset.emin) { b.dataset.emin = 1; b.textContent = 'Emin misin? Silmek için yine bas'; setTimeout(() => { delete b.dataset.emin; b.textContent = 'Sohbet geçmişini sil'; }, 5000); return; }
    D = await cagir('sohbet-sil'); ciz(); bildir('Sohbet geçmişi silindi.');
  } }, 'Sohbet geçmişini sil');
  return b;
}
function rastgele() {
  const r = o => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; }, g = preset(r(SPECIES)), renk = () => '#' + [0, 0, 0].map(() => (70 + Math.floor(Math.random() * 180)).toString(16)).join('');
  for (const k of ['aksesuar', 'aura', 'kanat', 'kuyruk']) if (Math.random() < .6) g[k] = r(PARTS[k].sec);
  for (const k of ['sacRenk', 'kiyafetRenk', 'vurgu', 'goz']) g[k] = renk(); if (g.vucut !== 'insan') g.govde = renk();
  gorunum(g, true); kar.play(['don']);
}
let onceki;
function ciz() {
  const ic = $('#icerik'), y = onceki === sekme ? ic.scrollTop : 0; onceki = sekme;
  $('#sekmeler').replaceChildren(...Object.entries(SEKME).map(([k, [ad]]) => h('button', { type: 'button', role: 'tab', ariaSelected: String(k === sekme), onclick: () => { sekme = k; ['hafiza', 'asistan', 'izin'].includes(k) ? yukle() : ciz(); } }, ad)));
  ic.replaceChildren(...SEKME[sekme][1]().flat(3).filter(Boolean)); ic.scrollTop = y;
  yan();
}
function yan() {
  const d = D.durum; $('#evre').textContent = d.evre; $('#xp').textContent = d.sonraki ? `${d.xp} / ${d.sonraki} deneyim` : `${d.xp} deneyim`;
  $('#xpbar').value = d.sonraki ? (d.xp - d.oncekiEsik) / (d.sonraki - d.oncekiEsik) : 1;
  $('#calistir').textContent = D.calisiyor ? 'Durdur' : 'Çalıştır'; $('#calistir').classList.toggle('acik', D.calisiyor);
}
async function yukle() { await gonder(); D = await cagir('ayar-getir'); A = D.ayarlar; ciz(); }
$('#petAdi').oninput = e => { if (e.target.value.trim()) kaydet({ petAdi: e.target.value }); };
$('#petAdi').onblur = e => { if (!e.target.value.trim()) e.target.value = A.petAdi; };
$('#onizleme').onclick = () => kar.play([Object.keys(MOVES)[Math.floor(Math.random() * 11)]]);
$('#calistir').onclick = async () => { await gonder(); await cagir(D.calisiyor ? 'durdur' : 'calistir'); };
$('#guncelle').onclick = async e => {
  const b = e.currentTarget, eski = b.textContent; b.disabled = true; b.textContent = 'Denetleniyor…';
  try {
    await gonder(); const s = await cagir('guncelle');
    if (s) { b.textContent = 'Kuruluyor, yeniden açılacak…'; return; }
    bildir('Zaten en güncel sürümdesin.'); b.textContent = 'Güncelle';
  } catch { b.textContent = eski; }
  b.disabled = false;
};
cagir('guncelleme-denetle').then(s => { if (s && !$('#guncelle').disabled) { $('#guncelle').textContent = `Güncelle: ${s} çıktı`; $('#guncelle').classList.add('yeni'); } });
// Mikrofon denemesinin canlı görüntüsü
function deneCiz(o) {
  const k = $('#deneme'); if (!dene || !k) return;
  dene.enYuksek = Math.max(dene.enYuksek, ...o.mikler.map(m => m.ses));
  const d = o.duyulan, sure = Date.now() - dene.bas, dugme = (y, ad) => h('button', { type: 'button', onclick: () => cagir(ad) }, y);
  const not = A.gizlilik ? ['Gizlilik modu açık, bu yüzden dinlemiyor.'] : !o.mikler.length ? (sure < 8000 ? ['Mikrofon açılıyor…'] : ['Açık mikrofon yok. Aşağıdan birini aç ya da Windows iznine bak. ', dugme('Mikrofon izni', 'mikrofon-izni')])
    : !o.hazir ? ['Dinleme hazırlanıyor…'] : dene.enYuksek < .0018 && sure > 6000 ? ['Sesin gelmiyor. Windows’ta mikrofon kısık, kapalı ya da yanlış seçilmiş olabilir. ', dugme('Ses ayarları', 'mikrofon-ayari')]
      : d ? [`Duyduğu: “${d.metin || '…'}” `, h('b', {}, d.ad ? 'Ona seslendiğini anladı.' : 'Adını duymadı.')] : [`Şimdi seslen: “${A.petAdi}, saat kaç?”`];
  k.replaceChildren(...o.mikler.map(m => h('div', {}, h('small', {}, m.ad || 'Mikrofon'), h('meter', { min: 0, max: 1, value: Math.max(0, Math.min(1, (20 * Math.log10(m.ses + 1e-6) + 70) / 60)) }))), h('p', {}, ...(o.bitti && !d ? ['Deneme bitti. Yeniden denemek için düğmeye bas.'] : not)),
    !A.anahtarVar && h('small', {}, 'Gemini anahtarı yok: adını, saati ve basit işleri anlar, sohbet edemez.') || '');
  if (o.bitti) dene = null;
}
petpi.dinle(async o => {
  if (o.tip === 'ogrenme') {
    if (o.bitti || (o.adim && !D.ogrenme.calisiyor)) { D = { ...D, ...(({ ogrenme, bilgiler, durum }) => ({ ogrenme, bilgiler, durum }))(await petpi.cagir('ayar-getir')) }; if (sekme === 'hafiza') ciz(); }
    else { D.ogrenme.adim = o.adim; const e = $('#ogrenmeAdim'); if (e && o.adim) e.textContent = o.adim + '…'; }
    return;
  }
  if (o.tip === 'mikrofon') return deneCiz(o);  if (o.tip === 'guncelleme') $('#guncelle').textContent = `İndiriliyor %${o.yuzde}`; if (o.tip === 'durum') { const d = await petpi.cagir('ayar-getir'); D.durum = d.durum; D.calisiyor = d.calisiyor; yan();
  if (A.gizlilik !== d.ayarlar.gizlilik && bekleyen.gizlilik === undefined) { A.gizlilik = d.ayarlar.gizlilik; if (sekme === 'izin') ciz(); } } });
yukle().then(() => { $('#petAdi').value = A.petAdi; kar.setLook(A.gorunum); kar.speed = A.canlilik.animasyonHizi; (function d() { if (!document.hidden) kar.draw(performance.now()); setTimeout(d, kar.busy ? 33 : 80); })(); });
