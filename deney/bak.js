const fs=require('fs'),path=require('path'),{spawn}=require('child_process');const bekle=ms=>new Promise(r=>setTimeout(r,ms));
async function kos(ad,kis){
  const V=path.resolve('veri-'+ad);fs.mkdirSync(V,{recursive:true});fs.writeFileSync(V+'/ayarlar.json','{"karsilandi":true}');
  const p=spawn(require('electron'),['--no-sandbox','--remote-debugging-port=9444','--user-data-dir='+V+'/ud','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+path.resolve('deney/hepsi.wav'),'.','--arka-planda'],{env:{...process.env,PETPI_VERI:V},stdio:'ignore'});
  let t;for(let i=0;i<40&&!t;i++){await bekle(500);t=(await fetch('http://127.0.0.1:9444/json').then(r=>r.json()).catch(()=>[])).find(x=>x.url.includes('pet.html'))}
  const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let n=0;const B={};
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)B[m.id]?.(m.result?.exceptionDetails?JSON.stringify(m.result.exceptionDetails).slice(0,400):m.result?.result?.value)};
  const js=x=>new Promise(r=>{B[++n]=r;ws.send(JSON.stringify({id:n,method:'Runtime.evaluate',params:{expression:x,awaitPromise:true,returnByValue:true}}))});
  await js(`window.L=[];Kulak.olay.bitti=async s=>{L.push({metin:s.metin,sn:+(s.ses.length/16000).toFixed(2),tepe:+s.ses.reduce((a,x)=>Math.max(a,Math.abs(x)),0).toFixed(3),ses:s.ses})};Kulak.olay.aday=()=>true;
   window.G=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=c=>G({audio:{...c.audio,...${JSON.stringify(kis)}}});1`);
  // mikrofonu yeni ayarla yeniden aç
  await js(`(async()=>{while(!Kulak.mikler.size)await new Promise(r=>setTimeout(r,200));for(const k of [...Kulak.mikler.keys()])Kulak.mikKapat(k);L.length=0;await Kulak.yenile();return Kulak.mikler.size})()`);
  await bekle(50000);
  console.log('=== canlı',ad);console.log(JSON.parse(await js('JSON.stringify(L.map(({ses,...x})=>x))')).map(x=>JSON.stringify(x)).join('\n'));
  // yakalanan sesi ayrı, temiz tanıyıcıyla çöz; dosyayı doğrudan çöz
  const COZ=`window.coz=(f,son=.7)=>new Promise(r=>{const k=new Kulak.model.KaldiRecognizer(16000);let bek=0,t='';const z=e=>{t+=' '+(e.event==='result'?e.result.text:'');if(--bek===0)r(t.trim())};k.on('result',z);k.on('partialresult',z);const y=new Float32Array(Math.ceil((f.length+son*16000)/1024)*1024);y.set(f);for(let i=0;i<y.length;i+=1024){bek++;k.acceptWaveformFloat(y.slice(i,i+1024),16000)}bek++;k.retrieveFinalResult()});1`;
  await js(`Kulak.acik=true;Kulak.durakli=true;${COZ}`);
  console.log('--- aynı kayıt, temiz tanıyıcı');console.log(await js(`(async()=>{const o=[];for(const x of L.slice(0,9))o.push(await coz(x.ses,0));return o.join('\\n')})()`));
  if(ad==='simdiki'){console.log('--- dosya doğrudan');for(let i=0;i<8;i++)console.log(i,await js(`(async()=>{const b=Uint8Array.from(atob('${fs.readFileSync('deney/'+i+'.wav').toString('base64')}'),c=>c.charCodeAt(0));const c=new OfflineAudioContext(1,16000,16000);const a=await c.decodeAudioData(b.buffer);const f=a.getChannelData(0);const g=new Float32Array(f.length+8000);g.set(f,8000);return await coz(g)})()`));}
  p.kill();await bekle(2000);
}
(async()=>{await kos('simdiki',{});await kos('ham',{noiseSuppression:false,autoGainControl:false});await kos('agc',{noiseSuppression:false,autoGainControl:true});await kos('ns',{noiseSuppression:true,autoGainControl:false});process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
