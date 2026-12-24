// Dinleme modelinin sözlüğünü çıkarır: tar xzOf model.tar.gz <model>/Gr.fst | node scripts/kelimeler.js dinleme/kelimeler.txt
// Sözlük "i" harfini yer yer birleşik noktayla (U+0307) yazar; o yazım korunur, ad.js sadeleştirir.
// Uygulama, sözlükte olmayan bir adı ("Pati") en yakın sözlerden yakalamak için bu listeyi kullanır.
const fs = require('fs'), b = fs.readFileSync(0), k = [];
let o = b.indexOf('words.txt') + 9; // OpenFst sembol tablosu: ad, sıradaki numara, adet, sonra (uzunluk, söz, numara)
if (o < 9) throw new Error('Gr.fst içinde sözlük yok');
o += 8; const adet = Number(b.readBigInt64LE(o)); o += 8;
for (let i = 0; i < adet; i++) { const l = b.readInt32LE(o); o += 4; k.push(b.toString('utf8', o, o + l)); o += l + 8; }
const temiz = k.filter(x => /^(?:[a-zçğıöşü]|i\u0307)+$/.test(x));
if (temiz.length < 50000) throw new Error('Sözlük eksik: ' + temiz.length);
fs.writeFileSync(process.argv[2], temiz.join('\n')); console.log(temiz.length, 'söz');
