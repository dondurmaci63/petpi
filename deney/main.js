const {app,BrowserWindow,protocol,ipcMain}=require('electron');const fs=require('fs'),P=require('path');
protocol.registerSchemesAsPrivileged([{scheme:'petpi',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
ipcMain.on('l',(_,m)=>console.log(m));ipcMain.on('son',()=>app.exit());
ipcMain.handle('mem',()=>app.getAppMetrics().map(m=>m.type+' '+Math.round(m.memory.workingSetSize/1024)+'MB').join(', '));
ipcMain.handle('w',()=>fs.readdirSync(P.join(__dirname,'w')).filter(f=>f.endsWith('.f32')).map(f=>({n:f,t:fs.readFileSync(P.join(__dirname,'w',f.replace('f32','txt')),'utf8'),d:fs.readFileSync(P.join(__dirname,'w',f))})));
app.whenReady().then(()=>{protocol.handle('petpi',()=>new Response(fs.readFileSync(P.join(__dirname,'model.tar.gz')),{headers:{'access-control-allow-origin':'*'}}));
const w=new BrowserWindow({show:false,webPreferences:{preload:P.join(__dirname,'preload.js')}});w.webContents.on('console-message',e=>{if(/LOG|WARN|ERR/.test(e.message))console.log('>>',e.message.slice(0,300))});w.loadFile(P.join(__dirname,'t.html'));setTimeout(()=>app.exit(1),900000)});
