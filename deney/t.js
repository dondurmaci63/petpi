const ipcRenderer=window.api;
(async()=>{ const L=(...a)=>ipcRenderer.send('l',a.join(' '));
const S=await ipcRenderer.invoke('w'); let t=performance.now();
const m=await Vosk.createModel('petpi://dinleme/model.tar.gz',0); L('yukleme',Math.round(performance.now()-t)); L(await ipcRenderer.invoke('mem'));
const coz=(data,g)=>new Promise(r=>{const k=g?new m.KaldiRecognizer(16000,JSON.stringify(g)):new m.KaldiRecognizer(16000);k.setWords(true);let bek=0,out=[],son=false,p=[];
 k.on('error',e=>{r('HATA '+JSON.stringify(e).slice(0,200))});
 const al=e=>{if(e.event==='partialresult')p.push(e.result.partial);else out.push(e.result.text+(e.result.result?' ['+e.result.result.map(x=>x.word+':'+x.conf.toFixed(2)+'@'+x.start.toFixed(1)).join(' ')+']':'')); if(--bek===0){k.remove();r(out.join(' / '))}};
 k.on('result',al);k.on('partialresult',al); const n=4096; for(let i=0;i<data.length;i+=n){bek++;k.acceptWaveformFloat(data.slice(i,i+n),16000)} bek++;k.retrieveFinalResult();});
const adlar=['pati','boncuk','mia','zeytin','zuzu','naruto','ejder'];
for(const s of S){const d=new Float32Array(s.d.buffer.slice(s.d.byteOffset,s.d.byteOffset+s.d.byteLength));const sn=d.length/16000;
 let a=performance.now();const f=await coz(d);const b=performance.now();
 const ad=adlar.find(x=>s.t.toLocaleLowerCase('tr').includes(x))||'pati';
 const g=await coz(d,[ad,'[unk]']);const c=performance.now();
 const h=await coz(d,[ad]);
 L(s.n,'|',s.t.trim(),`(${sn.toFixed(1)}sn)`,'\n   F',f,Math.round(b-a)+'ms','\n   G',g,Math.round(c-b)+'ms','\n   H',h);}
L(await ipcRenderer.invoke('mem')); ipcRenderer.send('son');})().catch(e=>{ipcRenderer.send('l','HATA '+e.stack);ipcRenderer.send('son')});
