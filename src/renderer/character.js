// Karakteri tek bir 2B tuvale çizer. Görsel dosyası, WebGL ya da kütüphane yok; zayıf ekran kartında da akıcı.
/* global PetMoves */
const TAU = Math.PI * 2;
function shade(hex, k) { // k<0 koyulaştırır, k>0 açar
  const n = parseInt(hex.slice(1), 16), to = k < 0 ? 0 : 255; k = Math.abs(k);
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(c => Math.round(c + (to - c) * k).toString(16).padStart(2, '0')).join('');
}

class Character {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d');
    this.state = { konusuyor: false, dinliyor: false, dusunuyor: false, uyuyor: false, yuruyor: false, yon: 1, bakis: [0, 0] };
    this.queue = []; this.speed = 1; this.stage = 2; this.nextBlink = 2000; this.look = null;
  }
  setLook(g) {
    if (g.resim && g.resim !== this.look?.resim) { this.img = new Image(); this.img.src = g.resim; }
    this.look = { ...g };
  }
  play(ids) { this.queue = ids.slice(0, 12).map(id => ({ id, t0: null })); }
  get busy() { return this.queue.length > 0 || this.state.konusuyor || this.state.dinliyor || this.state.dusunuyor || this.state.yuruyor; }

  pose(t) {
    const s = this.state, o = { x: 0, y: 0, tilt: 0, squash: Math.sin(t / 700) * .018, flip: 1, armL: 0, armR: 0, blink: 0, mouth: 0, smile: 0, wide: 0, happy: 0 };
    if (t > this.nextBlink) { if (t > this.nextBlink + 150) this.nextBlink = t + 2200 + Math.random() * 3500; else o.blink = 1; }
    if (s.uyuyor) { o.blink = 1; o.squash = .1 + Math.sin(t / 1100) * .03; }
    if (s.yuruyor) { o.y = -5 * Math.abs(Math.sin(t / 110)); o.tilt = .06 * Math.sin(t / 110); o.step = Math.sin(t / 110); }
    if (s.dusunuyor) { o.tilt = .07; o.armR = 1.9; o.lookUp = 1; }
    if (s.dinliyor) { o.tilt = -.09; o.wide = 1; }
    if (s.konusuyor) { o.mouth = Math.max(0, .45 + .4 * Math.sin(t / 62) * Math.sin(t / 151)); o.armL = .25 + .25 * Math.sin(t / 260); }
    const q = this.queue[0];
    if (q) {
      q.t0 ??= t;
      const m = PetMoves.MOVES[q.id], p = (t - q.t0) * this.speed / m.sure;
      if (p >= 1) this.queue.shift(); else Object.assign(o, m.poz(p));
    }
    return o;
  }

  draw(t) {
    const { c, cv, look: g } = this;
    if (!g) return;
    const k = cv.width / 240;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(k, 0, 0, k, cv.width / 2, cv.height - 12 * k);
    c.lineJoin = c.lineCap = 'round';
    const o = this.pose(t), size = [.78, .85, .92, .97, 1][this.stage];
    this.t = t; this.o = o;
    c.save(); c.globalAlpha = .16; c.fillStyle = '#1b1526';
    c.beginPath(); c.ellipse(o.x, 2, 44 * size * (1 + o.y / 130), 7, 0, 0, TAU); c.fill(); c.restore();
    c.save();
    c.translate(o.x, o.y); c.scale(size, size);
    c.translate(0, -78); c.rotate(o.tilt); c.translate(0, 78);
    c.scale((o.flip || .01) * (1 + o.squash * .6) * (this.state.yon < 0 ? -1 : 1), 1 - o.squash);
    if (g.resim && this.img?.complete && this.img.naturalWidth) {
      const r = Math.min(170 / this.img.naturalWidth, 180 / this.img.naturalHeight), w = this.img.naturalWidth * r, h = this.img.naturalHeight * r;
      c.drawImage(this.img, -w / 2, -h, w, h);
    } else this.body(g, o);
    c.restore();
    this.effects(g, o);
  }

  // --- küçük çizim yardımcıları ---
  fill(color, line = 3) { const { c } = this; c.fillStyle = color; c.fill(); if (line) { c.strokeStyle = shade(typeof color === 'string' ? color : '#444444', -.42); c.lineWidth = line; c.stroke(); } }
  el(x, y, rx, ry, col, line, rot = 0) { this.c.beginPath(); this.c.ellipse(x, y, rx, ry, rot, 0, TAU); this.fill(col, line); }
  path(d, col, line) { const p = new Path2D(d), { c } = this; c.fillStyle = col; c.fill(p); if (line !== 0) { c.strokeStyle = shade(col, -.42); c.lineWidth = line || 3; c.stroke(p); } }
  mirror(fn) { const { c } = this; fn(1); c.save(); c.scale(-1, 1); fn(-1); c.restore(); }
  curve(pts, w, col) { // kalın, kenar çizgili eğri (kuyruk, kol)
    const { c } = this; const go = () => { c.beginPath(); c.moveTo(pts[0], pts[1]); c.bezierCurveTo(...pts.slice(2)); c.stroke(); };
    c.strokeStyle = shade(col, -.42); c.lineWidth = w + 5; go(); c.strokeStyle = col; c.lineWidth = w; go();
  }

  body(g, o) {
    const human = g.vucut === 'insan', hy = human ? -116 : g.vucut === 'bulut' ? -92 : -108;
    this.tail(g, o); this.wings(g, o);
    if (g.kiyafet === 'pelerin') this.path('M-22 -78 C-50 -50 -52 -20 -56 -4 Q0 8 56 -4 C52 -20 50 -50 22 -78 Z', g.kiyafetRenk);
    this.hairBack(g, hy);
    if (g.vucut === 'bulut') this.cloud(g, o); else if (g.vucut === 'robot') this.robot(g, o); else if (human) this.human(g, o); else this.chubby(g, o);
    this.head(g, o, hy);
  }

  arms(col, y, x, w, o) {
    this.mirror(side => {
      const a = side > 0 ? o.armR || 0 : o.armL || 0, ang = 1.15 - a, L = 30;
      this.curve([x, y, x + 8, y + 6, x + L * .6 * Math.cos(ang), y + L * .6 * Math.sin(ang), x + L * Math.cos(ang), y + L * Math.sin(ang)], w, col);
    });
  }
  chubby(g, o) {
    const st = (o.step || 0) * 5, arm = g.kiyafet === 'yok' || g.kiyafet === 'pelerin' ? g.govde : g.kiyafetRenk;
    this.el(-19, -7 - Math.max(0, st), 16, 9, g.govde); this.el(19, -7 + Math.min(0, st), 16, 9, g.govde);
    this.el(0, -42, 38, 38, g.govde);
    if (g.kiyafet === 'yok' || g.kiyafet === 'pelerin') this.el(0, -38, 24, 27, g.karin, 0);
    else { this.c.save(); this.c.beginPath(); this.c.ellipse(0, -42, 38, 38, 0, 0, TAU); this.c.clip(); this.c.fillStyle = g.kiyafetRenk; this.c.fillRect(-40, -84, 80, 66); this.outfit(g, 1.5); this.c.restore(); this.c.beginPath(); this.c.ellipse(0, -42, 38, 38, 0, 0, TAU); this.c.strokeStyle = shade(g.govde, -.42); this.c.lineWidth = 3; this.c.stroke(); }
    if (g.desen === 'pul') { this.c.strokeStyle = shade(g.karin, -.2); this.c.lineWidth = 2; for (let i = 0; i < 4; i++) { this.c.beginPath(); this.c.arc(0, -64 + i * 13, 17, .5, Math.PI - .5); this.c.stroke(); } }
    this.arms(arm, -58, 31, 12, o);
  }
  human(g, o) {
    const st = (o.step || 0) * 5;
    if (g.kuyruk !== 'yilan') {
      const leg = g.kiyafet === 'zirh' ? g.kiyafetRenk : '#3a3f55';
      this.mirror(side => { const d = Math.max(0, side * st); this.path(`M3 -34 L4 ${-8 - d} L18 ${-8 - d} L19 -34 Z`, leg); this.el(12, -5 - d, 12, 6.5, shade(g.kiyafetRenk, -.45)); });
    }
    const wide = g.kiyafet === 'kimono' || g.kiyafet === 'okul' ? 30 : 23;
    this.path(`M-17 -78 Q0 -84 17 -78 Q23 -54 ${wide} -24 Q0 -16 ${-wide} -24 Q-23 -54 -17 -78 Z`, g.kiyafet === 'yok' ? g.karin : g.kiyafet === 'pelerin' ? shade(g.kiyafetRenk, .35) : g.kiyafetRenk);
    this.outfit(g, 1);
    this.arms(g.kiyafet === 'yok' ? g.govde : g.kiyafetRenk, -72, 17, 11, o);
    this.mirror(side => { const a = 1.15 - ((side > 0 ? o.armR : o.armL) || 0); this.el(17 + 33 * Math.cos(a), -72 + 33 * Math.sin(a), 6.5, 6.5, g.govde, 2.5); });
  }
  outfit(g, w) {
    const { c } = this, L = shade(g.kiyafetRenk, .75), D = shade(g.kiyafetRenk, -.35);
    c.lineWidth = 3; c.strokeStyle = L;
    const line = d => c.stroke(new Path2D(d));
    if (g.kiyafet === 'okul') { this.path('M-15 -78 L0 -58 L15 -78 L8 -80 L0 -70 L-8 -80 Z', '#ffffff', 2); this.path('M0 -60 L-9 -52 L-8 -64 Z M0 -60 L9 -52 L8 -64 Z', g.vurgu, 2); c.strokeStyle = L; line(`M${-27 * w} -30 Q0 -22 ${27 * w} -30`); }
    if (g.kiyafet === 'kapsonlu') { c.strokeStyle = D; line('M-14 -76 Q0 -62 14 -76'); c.strokeStyle = '#fff'; line('M-5 -68 L-6 -54 M5 -68 L6 -54'); c.strokeStyle = D; line('M-13 -30 L-9 -42 L9 -42 L13 -30'); }
    if (g.kiyafet === 'kimono') { line('M-13 -78 L6 -50 M13 -78 L-8 -48'); c.fillStyle = g.vurgu; c.fillRect(-23 * w, -51, 46 * w, 12); c.fillStyle = shade(g.vurgu, .55); c.fillRect(-23 * w, -46.5, 46 * w, 3); }
    if (g.kiyafet === 'zirh') { this.path('M-15 -76 Q0 -66 15 -76 L17 -54 Q0 -42 -17 -54 Z', shade(g.kiyafetRenk, .3), 2.5); this.el(0, -60, 5, 5, '#f2c14e', 2); }
    if (g.kiyafet === 'tisort') { c.strokeStyle = D; line('M-10 -78 Q0 -68 10 -78'); this.star(0, -52, 8, shade(g.kiyafetRenk, .7)); }
    if (g.kiyafet === 'pelerin') this.el(0, -76, 6, 6, '#f2c14e', 2);
  }
  cloud(g, o) {
    const w = i => Math.sin(this.t / 300 + i) * 4;
    this.path(`M-50 -86 C-52 -152 52 -152 50 -86 L52 ${-14 + w(0)} Q39 ${2 + w(1)} 27 ${-13 + w(2)} Q13 ${3 + w(3)} 0 ${-12 + w(4)} Q-13 ${3 + w(5)} -27 ${-13 + w(6)} Q-39 ${2 + w(7)} -52 ${-14 + w(8)} Z`, g.govde);
    if (g.kiyafet !== 'yok') { this.c.save(); this.c.translate(0, 24); this.path('M-40 -80 Q0 -66 40 -80 L44 -46 Q0 -32 -44 -46 Z', g.kiyafetRenk); this.c.restore(); }
    this.arms(g.govde, -60, 44, 13, o);
  }
  robot(g, o) {
    this.mirror(() => { this.path('M8 -24 L8 -8 L22 -8 L22 -24 Z', shade(g.govde, -.25)); this.path('M4 -10 Q4 -15 14 -15 Q27 -15 27 -2 L4 -2 Z', g.govde); });
    this.path('M-32 -66 Q-32 -76 -22 -76 L22 -76 Q32 -76 32 -66 L28 -26 Q27 -19 20 -19 L-20 -19 Q-27 -19 -28 -26 Z', g.kiyafet === 'yok' ? g.govde : g.kiyafetRenk);
    if (g.kiyafet === 'yok') { this.el(0, -48, 13, 13, g.karin); this.star(0, -48, 8 + Math.sin(this.t / 500), g.goz); } else this.outfit(g, 1.1);
    this.arms(shade(g.govde, -.2), -62, 32, 10, o);
  }

  tail(g, o) {
    const sw = Math.sin(this.t / (this.state.uyuyor ? 1400 : o.happy ? 130 : 520)) * 10, { govde: G, vurgu: V } = g, { c } = this;
    const col = g.vucut === 'insan' ? g.sacRenk : G;
    const fluffy = (rot, tip) => { c.save(); c.translate(0, -26); c.rotate(rot); this.path('M0 0 C-26 -20 -26 -62 0 -84 C26 -62 26 -20 0 0 Z', col, 2.5); this.path('M-15 -58 Q-9 -76 0 -84 Q9 -76 15 -58 Q7 -64 0 -57 Q-7 -64 -15 -58 Z', tip, 0); c.restore(); };
    if (g.kuyruk === 'ince') { this.curve([26, -20, 62, -14, 74 + sw, -40, 62 + sw, -66], 9, g.tur === 'seytan' ? V : col); if (g.tur === 'seytan') this.path(`M${62 + sw} -88 l12 20 l-24 0 Z`, V); }
    if (g.kuyruk === 'tilki') { c.save(); c.translate(12, 8); c.scale(1.2, 1.2); fluffy(.95 + sw / 90, g.sac === 'yele' ? g.sacRenk : '#fffaf2'); c.restore(); }
    if (g.kuyruk === 'dokuz') for (const i of [-4, 4, -3, 3, -2, 2, -1, 1, 0]) { c.save(); c.scale(1.22, 1.22); c.translate(0, 6); fluffy(i * .36 + sw / 140 * (1 + Math.abs(i) / 4), V); c.restore(); }
    if (g.kuyruk === 'ejder') { this.path(`M20 -30 C56 -26 78 -20 ${88 + sw} -46 C80 -4 40 0 14 -6 Z`, G); this.path(`M${88 + sw} -64 l11 20 l-22 2 Z`, V); }
    if (g.kuyruk === 'yilan') { this.curve([-6, -30, -76, -26, -56, 4, 4, -5], 22, V); this.curve([0, -5, 70, -4, 82, -30, 60 + sw, -50], 13, V); this.curve([60 + sw, -50, 56 + sw, -56, 58 + sw, -60, 64 + sw, -64], 5, '#f2c14e'); }
    if (g.kuyruk === 'alev') for (const [r, k] of [[.9, 1], [1.3, .85], [1.7, .7]]) { c.save(); c.translate(6, -22); c.rotate(r + sw / 80); c.scale(k, k); this.flame(0, 0, 1.15, V); c.restore(); }
  }
  flame(x, y, k, col) {
    const { c } = this, f = Math.sin(this.t / 120 + x) * 4; c.save(); c.translate(x, y); c.scale(k, k);
    this.path(`M0 0 C-20 -14 -16 -38 -4 -50 Q-4 -42 2 -40 Q0 -58 ${8 + f} -76 C10 -56 26 -44 18 -18 Q14 -4 0 0 Z`, col, 2.5);
    this.path(`M1 -6 C-9 -16 -6 -30 2 -36 Q4 -44 ${7 + f / 2} -50 C10 -36 16 -28 10 -14 Q7 -7 1 -6 Z`, '#ffe08a', 0); c.restore();
  }
  wings(g) {
    if (g.kanat === 'yok') return;
    const { c } = this, f = Math.sin(this.t / (this.state.uyuyor ? 1500 : 380)) * .16;
    this.mirror(() => {
      c.save(); c.translate(20, -66); c.rotate(f);
      if (g.kanat === 'melek') { this.path('M0 0 C20 -46 62 -56 82 -44 Q78 -30 70 -26 Q74 -14 60 -10 Q60 2 44 4 Q28 18 0 14 Z', '#ffffff'); c.strokeStyle = '#c9c4d8'; c.lineWidth = 2; c.stroke(new Path2D('M70 -26 Q48 -28 34 -20 M60 -10 Q42 -14 28 -6')); }
      if (g.kanat === 'ejder') { this.path('M0 4 C16 -40 40 -60 78 -62 Q70 -40 80 -22 Q62 -24 54 -6 Q40 -12 28 8 Q14 2 0 14 Z', g.vurgu); c.strokeStyle = shade(g.vurgu, -.42); c.lineWidth = 2.5; c.stroke(new Path2D('M4 4 L78 -62 M14 -6 Q50 -30 80 -22 M10 2 Q34 -14 54 -6')); }
      if (g.kanat === 'peri') { c.globalAlpha = .82; this.el(40, -30, 38, 20, g.vurgu, 2.5, -.6); this.el(32, 8, 26, 14, shade(g.vurgu, .3), 2.5, .45); }
      if (g.kanat === 'alev') { c.rotate(1); this.flame(0, 0, 1.1, g.vurgu); c.rotate(.55); this.flame(4, 4, .85, g.vurgu); }
      c.restore();
    });
  }
  hairBack(g, hy) {
    const { c } = this, H = g.sacRenk, s = Math.sin(this.t / 800) * 2; c.save(); c.translate(0, hy);
    if (g.sac === 'uzun') this.path(`M-49 -6 C-56 -66 56 -66 49 -6 C54 26 ${54 + s} 54 ${46 + s} 72 Q24 62 0 68 Q-24 62 ${-46 + s} 72 C${-54 + s} 54 -54 26 -49 -6 Z`, H);
    if (g.sac === 'ikiz') this.mirror(() => { this.path(`M40 -26 C76 -40 88 6 ${74 + s} 62 Q${66 + s} 48 ${58 + s} 56 C56 26 48 4 38 -6 Z`, H); this.el(43, -19, 6, 9, g.vurgu, 2, .3); });
    if (g.sac === 'topuz') this.el(0, -54, 20, 17, H);
    if (g.sac === 'yele') this.path(`M-10 -54 C-66 -58 -72 6 -58 ${58 + s} Q-44 52 -34 30 L-20 -30 Z`, H);
    if (g.sac !== 'yok' && g.sac !== 'yele') this.path('M-48 8 C-60 -64 60 -64 48 8 Q0 34 -48 8 Z', shade(H, -.12));
    c.restore();
  }

  head(g, o, hy) {
    const { c } = this, human = g.vucut === 'insan', robot = g.vucut === 'robot', cloud = g.vucut === 'bulut';
    c.save(); c.translate(0, hy);
    const earCol = human && g.kulak !== 'elf' ? g.sacRenk : g.kulak === 'panda' ? g.vurgu : g.govde;
    const tw = this.state.dinliyor ? Math.sin(this.t / 110) * .08 : 0;
    this.mirror(() => {
      c.save(); c.rotate(tw);
      if (g.kulak === 'kedi') { this.path('M14 -40 L42 -72 Q54 -44 47 -18 Z', earCol); this.path('M26 -42 L41 -60 Q47 -42 43 -29 Z', '#f6a5a5', 0); }
      if (g.kulak === 'tavsan') { this.path('M8 -38 C4 -92 14 -104 24 -102 C38 -100 38 -66 32 -34 Z', earCol); this.path('M15 -44 C12 -84 18 -94 23 -93 C31 -90 30 -64 26 -42 Z', '#f7b6c2', 0); }
      if (g.kulak === 'panda') this.el(38, -36, 16, 16, earCol);
      if (g.kulak === 'elf') this.path('M42 -8 Q60 -24 78 -24 Q68 2 42 10 Z', earCol);
      c.restore();
    });
    this.horns(g, 'arka');
    if (robot) { this.path('M-50 -26 Q-50 -42 -34 -42 L34 -42 Q50 -42 50 -26 L50 18 Q50 34 34 34 L-34 34 Q-50 34 -50 18 Z', g.govde); this.path('M-40 -20 Q-40 -30 -30 -30 L30 -30 Q40 -30 40 -20 L40 12 Q40 24 30 24 L-30 24 Q-40 24 -40 12 Z', g.karin); this.mirror(() => this.el(53, -4, 6, 12, g.vurgu)); }
    else if (human) this.path('M-45 -8 C-45 -56 45 -56 45 -8 C45 20 24 38 0 40 C-24 38 -45 20 -45 -8 Z', g.govde);
    else if (!cloud) this.el(0, 0, 54, 46, g.govde);
    if (!robot) this.pattern(g);
    if (!human && !robot && !cloud) { if (g.boynuz === 'sorguc') this.path('M-10 10 Q0 4 10 10 L0 24 Z', '#f2b134', 2.5); else this.el(0, 18, 19, 13, g.karin, 0); }
    this.face(g, o, human, robot);
    this.hairFront(g);
    if (g.kulak === 'kopek') this.mirror(() => this.path('M34 -38 C64 -42 72 -4 60 22 C46 24 42 -6 34 -38 Z', human ? g.sacRenk : shade(g.govde, -.22)));
    this.horns(g, 'on'); this.accessory(g, human);
    c.restore();
  }
  pattern(g) {
    const { c } = this, D = shade(g.govde, -.24);
    if (g.desen === 'cizgi') { c.strokeStyle = D; c.lineWidth = 5; c.stroke(new Path2D('M0 -41 L0 -27 M-13 -39 L-11 -29 M13 -39 L11 -29 M-49 -3 L-39 -1 M-48 9 L-39 8 M49 -3 L39 -1 M48 9 L39 8')); }
    if (g.desen === 'benek') { this.el(22, -9, 18, 19, D, 0, .3); this.el(-30, -30, 6, 5, D, 0); }
    if (g.desen === 'maske') this.mirror(() => this.el(21, -3, 15, 18, g.vurgu, 0, .45));
    if (g.desen === 'pul') { c.strokeStyle = D; c.lineWidth = 2.5; for (const [x, y] of [[0, -34], [-14, -30], [14, -30], [-40, 8], [40, 8], [-33, 18], [33, 18]]) { c.beginPath(); c.arc(x, y, 6, .3, Math.PI - .3); c.stroke(); } }
  }
  face(g, o, human, robot) {
    const { c } = this, [bx, by] = this.state.bakis, ex = human ? 20 : 21, ey = human ? 2 : -3, dx = bx * 4, dy = (o.lookUp ? -5 : by * 3);
    const type = g.gozTipi, dark = '#2b2233';
    this.mirror(side => {
      const x = ex, mx = dx * side;
      if (o.blink || o.happy) { c.strokeStyle = type === 'led' || robot ? g.goz : g.desen === 'maske' ? '#fff' : dark; c.lineWidth = 3.5; c.beginPath(); o.happy ? c.arc(x, ey + 4, 9, Math.PI + .3, -.3) : c.arc(x, ey - 2, 9, .3, Math.PI - .3); c.stroke(); return; }
      const w = o.wide ? 1.13 : 1;
      if (type === 'led') { c.fillStyle = g.goz; c.beginPath(); c.roundRect(x - 7 + mx, ey - 10 * w + dy, 14, 20 * w, 6); c.fill(); return; }
      if (type === 'nokta') { this.el(x + mx / 2, ey, 11 * w, 14 * w, g.goz, 0, -.35); this.el(x - 3 * side + mx / 2, ey - 5, 3.5, 4, '#fff', 0); return; }
      const rx = type === 'anime' ? 11 : 11.5, ry = (type === 'anime' ? 16 : 12.5) * w;
      this.el(x, ey, rx, ry, '#ffffff', type === 'anime' ? 0 : 2.5);
      c.save(); c.beginPath(); c.ellipse(x, ey, rx, ry, 0, 0, TAU); c.clip();
      this.el(x + mx, ey + dy + 1, type === 'anime' ? 9.5 : 8.5, type === 'anime' ? 13.5 : 9.5, g.goz, 0);
      if (type === 'anime') { this.el(x + mx, ey + dy + 9, 7, 6, shade(g.goz, .5), 0); this.el(x + mx, ey + dy - 1, 4.5, 6.5, shade(g.goz, -.65), 0); }
      else if (type === 'kedi') this.el(x + mx, ey + dy + 1, 2.4, 8.5, '#1d1420', 0);
      c.restore();
      this.el(x - 3.5 * side + mx, ey - 5 + dy, 3.6, 4, '#fff', 0); if (type === 'anime') this.el(x + 3.5 * side + mx, ey + 6 + dy, 1.8, 2, '#fff', 0);
      if (type === 'anime') { c.strokeStyle = dark; c.lineWidth = 4; c.beginPath(); c.ellipse(x, ey, rx + 1, ry, 0, Math.PI + .35, -.2); c.stroke(); c.lineWidth = 2.5; c.stroke(new Path2D(`M${x + 10} ${ey - 8} l5 -3`)); }
    });
    if (!robot) { c.globalAlpha = .45; this.mirror(() => this.el(human ? 30 : 36, 17, 7, 4, '#ff7f8c', 0)); c.globalAlpha = 1; }
    if (g.boynuz === 'sorguc' && !human) return;
    const my = human ? 23 : robot ? 13 : 19;
    if (!human && !robot && g.vucut !== 'bulut') this.path('M-5 9 Q0 6 5 9 Q3 14 0 14 Q-3 14 -5 9 Z', shade(g.govde, -.62), 0);
    const line = robot ? g.goz : dark;
    if (o.mouth > .08) { this.el(0, my + 2, 7, 2 + o.mouth * 7, robot ? g.goz : '#7a2438', 0); if (!robot && o.mouth > .4) this.el(0, my + 5 + o.mouth * 2, 4, 2.5, '#f28a94', 0); }
    else { c.strokeStyle = line; c.lineWidth = 2.6; c.beginPath(); if (human || robot || g.vucut === 'bulut') c.arc(0, my - 5, o.smile ? 9 : 7, .5, Math.PI - .5); else { c.arc(-5, my - 2, 5, .1, Math.PI - .3); c.moveTo(10, my - 2); c.arc(5, my - 2, 5, 0, Math.PI - .1); } c.stroke(); }
  }
  hairFront(g) {
    const H = g.sacRenk;
    if (g.sac === 'kisa') this.path('M-48 0 C-56 -62 56 -62 48 0 Q42 -14 36 -22 Q8 -14 -8 -30 Q-22 -14 -38 -16 Q-44 -8 -48 0 Z', H);
    if (g.sac === 'dikenli') this.path('M-48 4 L-62 -14 L-50 -20 L-62 -42 L-42 -42 L-40 -64 L-20 -52 L-4 -72 L10 -53 L34 -66 L37 -45 L60 -42 L50 -22 L62 -12 L48 4 L40 -20 L28 -6 L20 -24 L6 -4 L-4 -24 L-20 -4 L-26 -24 L-38 -6 Z', H);
    if (g.sac === 'uzun' || g.sac === 'ikiz' || g.sac === 'topuz') this.path('M-49 14 C-60 -64 60 -64 49 14 Q42 0 38 -18 Q30 -10 24 -10 L20 -24 Q10 -8 -2 -8 L-6 -24 Q-14 -10 -26 -9 L-28 -20 Q-40 0 -49 14 Z', H);
    if (g.sac === 'yele') this.path('M-14 -46 C-4 -66 26 -58 20 -30 Q12 -14 2 -16 Q8 -28 -4 -30 Q-18 -28 -14 -46 Z', H);
  }
  horns(g, layer) {
    const V = g.vurgu, { c } = this, b = g.boynuz;
    if (layer === 'arka') {
      if (b === 'ejder') this.mirror(() => this.path('M14 -38 C14 -58 26 -72 44 -76 C38 -62 40 -50 36 -32 Z', V));
      if (b === 'sorguc') { for (const r of [-.45, 0, .45]) { c.save(); c.translate(0, -36); c.rotate(r); c.scale(.6, .6); this.flame(0, 0, 1, V); c.restore(); } }
      if (b === 'anten') { const s = Math.sin(this.t / 400) * 3; this.mirror(() => { this.curve([16, -36, 18, -54, 24, -60, 30 + s, -66], 3, shade(g.govde, -.3)); this.el(30 + s, -69, 6, 6, V); }); }
    } else {
      if (b === 'tek') { this.path('M-10 -40 L2 -88 L12 -40 Q0 -34 -10 -40 Z', V); c.strokeStyle = shade(V, -.3); c.lineWidth = 2.5; c.stroke(new Path2D('M-7 -52 L9 -48 M-4 -64 L7 -60 M-1 -75 L5 -72')); }
      if (b === 'koc') this.mirror(() => this.path('M20 -40 C36 -64 66 -50 60 -24 C58 -10 42 -12 46 -24 C48 -32 40 -40 28 -28 Z', V));
    }
  }
  accessory(g, human) {
    const { c } = this, a = g.aksesuar, V = g.vurgu, top = g.vucut === 'robot' ? -38 : -42;
    if (a === 'gozluk') { c.strokeStyle = '#2b2233'; c.lineWidth = 3.5; this.mirror(() => { c.beginPath(); c.arc(21, human ? 2 : -3, 16, 0, TAU); c.stroke(); }); c.stroke(new Path2D('M-5 -3 Q0 -7 5 -3')); }
    if (a === 'papyon') { this.path('M0 47 L-20 37 L-20 58 Z M0 47 L20 37 L20 58 Z', V); this.el(0, 47, 5.5, 5.5, V); }
    if (a === 'sapka') { this.path(`M-24 ${top} L-22 ${top - 40} Q0 ${top - 46} 22 ${top - 40} L24 ${top} Z`, '#2f2b3a'); this.path(`M-24 ${top - 4} L-23 ${top - 14} L23 ${top - 14} L24 ${top - 4} Z`, V, 0); this.el(0, top, 40, 7, '#2f2b3a'); }
    if (a === 'buyucu') { this.path(`M-30 ${top + 4} Q-16 ${top - 34} 16 ${top - 62} Q10 ${top - 40} 30 ${top + 4} Z`, g.kiyafetRenk); this.star(-2, top - 18, 7, '#f7d154'); this.el(0, top + 4, 50, 8, g.kiyafetRenk); }
    if (a === 'tac') { this.path(`M-24 ${top + 4} L-28 ${top - 22} L-13 ${top - 8} L0 ${top - 28} L13 ${top - 8} L28 ${top - 22} L24 ${top + 4} Q0 ${top + 10} -24 ${top + 4} Z`, '#f2c14e'); this.el(0, top - 4, 4, 4, V, 1.5); }
    if (a === 'kulaklik') { c.strokeStyle = '#2f2b3a'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 53, Math.PI + .2, -.2); c.stroke(); this.mirror(() => this.el(52, 0, 10, 17, V)); }
    if (a === 'atki') { this.path('M-34 34 Q0 54 34 34 L36 46 Q0 66 -36 46 Z', V); this.path('M12 50 L28 46 L32 80 L16 82 Z', V); }
    if (a === 'cicek') { for (let i = 0; i < 5; i++) this.el(32 + 8 * Math.cos(i * TAU / 5), -34 + 8 * Math.sin(i * TAU / 5), 6, 6, '#ff9ec2', 1.5); this.el(32, -34, 5, 5, '#ffd55c', 0); }
  }
  star(x, y, r, col) { const { c } = this; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } c.closePath(); c.fillStyle = col; c.fill(); }
  heart(x, y, r, col) { const { c } = this; c.fillStyle = col; c.fill(new Path2D(`M${x} ${y + r} C${x - r * 2} ${y - r * .4} ${x - r * .8} ${y - r * 1.5} ${x} ${y - r * .4} C${x + r * .8} ${y - r * 1.5} ${x + r * 2} ${y - r * .4} ${x} ${y + r} Z`)); }

  effects(g, o) {
    const { c, t } = this, s = this.state;
    if (g.aura !== 'yok') for (let i = 0; i < 6; i++) {
      const p = (t / (g.aura === 'kar' ? 4200 : 2600) + i / 6) % 1, a = i * 2.4, x = Math.cos(a) * (62 + 24 * ((i * 7) % 3) / 2), y = -30 - ((i * 53) % 130);
      c.globalAlpha = Math.sin(p * Math.PI) * .9;
      if (g.aura === 'yildiz') this.star(x, y - p * 10, 5 + (i % 3), '#ffd84d');
      if (g.aura === 'kivilcim') this.el(x, y - p * 40, 3 - p * 1.5, 4 - p * 2, i % 2 ? '#ff8a2b' : '#ffd15c', 0);
      if (g.aura === 'kar') this.el(x, y + p * 40, 3, 3, i % 2 ? '#bcd4ff' : '#ffffff', 1);
      if (g.aura === 'kalp') this.heart(x, y - p * 22, 5, '#ff6f91');
    }
    c.globalAlpha = 1;
    if (o.hearts) for (let i = 0; i < 4; i++) { c.globalAlpha = 1 - o.hearts; this.heart((i - 1.5) * 34, -140 - o.hearts * 36 - (i % 2) * 14, 8, '#ff5d7d'); }
    if (o.food > .05) { c.globalAlpha = 1; this.el(44, -76, 13 * o.food, 13 * o.food, '#e2453c', 2); }
    c.globalAlpha = 1;
    if (s.uyuyor) { c.fillStyle = '#6a5fa8'; for (let i = 0; i < 3; i++) { const p = (t / 2600 + i / 3) % 1; c.globalAlpha = Math.sin(p * Math.PI); c.font = `700 ${12 + p * 12}px sans-serif`; c.fillText('Z', 46 + p * 22, -140 - p * 40); } }
    if (s.dusunuyor) for (let i = 0; i < 3; i++) { c.globalAlpha = .35 + .6 * Math.max(0, Math.sin(t / 220 - i)); this.el(54 + i * 13, -168 - i * 8, 4 + i * 1.5, 4 + i * 1.5, '#8f86c9', 0); }
    if (s.dinliyor) { c.strokeStyle = '#2fa98c'; c.lineWidth = 3.5; for (let i = 0; i < 3; i++) { c.globalAlpha = .25 + .7 * Math.max(0, Math.sin(t / 170 - i)); c.beginPath(); c.arc(66, -120, 10 + i * 9, -.8, .8); c.stroke(); } }
    c.globalAlpha = 1;
  }
}
