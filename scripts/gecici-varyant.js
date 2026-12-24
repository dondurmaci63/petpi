const {uzaklik}=require('../src/shared/ad.js');const {normalize}=require('../src/shared/moves.js');
const K=require('fs').readFileSync('kelimeler.txt','utf8').split('\n').filter(w=>/^[a-zçğıöşü]+$/.test(w)),KS=new Set(K);
const YEM='hadi evet hayır tamam bugün yarın akşam ben bana bu bir ne var yok çok saat hava kapı bence şimdi merhaba günaydın annem telefon okul uzun yeni kaç aynı buna maç film'.split(' ');const N=+process.argv[2]||25,o={};
for(const a of 'Pati|Minnoş|Boncuk|Luna|Zeus|Umay|Miko|Asena|Ejder|Karabaş|Şila|Yuki|Tulpar|Leo|Jarvis|Sakura'.split('|')){const h=normalize(a);
 const r=K.map(w=>[w,uzaklik(w,h)]).sort((x,y)=>x[1]-y[1]).slice(0,N).filter(x=>x[1]<=h.length*.45).map(x=>x[0]);
 for(let i=1;i<h.length;i++){const p=h.slice(0,i),q=h.slice(i);if(KS.has(p)&&KS.has(q)&&h.length>3)r.push(p+' '+q)}
 o[a]=[...new Set([...r,...(process.argv[4]?YEM:[]),'[unk]'])];}
require('fs').writeFileSync(process.argv[3],JSON.stringify(o))
