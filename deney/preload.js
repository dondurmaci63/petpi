const {contextBridge,ipcRenderer}=require('electron');contextBridge.exposeInMainWorld('api',{send:(a,b)=>ipcRenderer.send(a,b),invoke:a=>ipcRenderer.invoke(a)});
