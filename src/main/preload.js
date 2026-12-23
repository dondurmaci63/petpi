// Arayüz ile ana süreç arasındaki tek kapı. Sayfalar Node'a erişemez.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('petpi', {
  cagir: (ad, veri) => ipcRenderer.invoke('petpi', ad, veri).then(r => { if (r.hata) throw new Error(r.hata); return r.sonuc; }),
  dinle: fn => ipcRenderer.on('olay', (_, o) => fn(o)),
});
