// Tüm hazır karakterleri tek görselde gösterir ve uygulama logosunu üretir. Kullanım: electron scripts/karakterleri-ciz.js [cikti.png]
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 1300, height: 1100 });
  await w.loadFile(path.join(__dirname, 'bos.html'));
  const logo = await w.webContents.executeJavaScript(`(() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
    c.fillStyle = '#1f6f63'; c.beginPath(); c.roundRect(16, 16, 480, 480, 118); c.fill();
    c.fillStyle = '#f6c453'; c.beginPath(); c.arc(256, 292, 188, 0, 7); c.fill();
    const k = document.createElement('canvas'); k.width = 960; k.height = 960; const ch = new Character(k); ch.stage = 4; ch.nextBlink = 1e9; ch.setLook({ ...PetLooks.preset('kedi') }); ch.draw(1);
    c.save(); c.beginPath(); c.roundRect(16, 16, 480, 480, 118); c.clip(); c.drawImage(k, 180, 160, 600, 600, 0, 34, 512, 512); c.restore();
    return cv.toDataURL(); })()`);
  fs.writeFileSync(path.join(__dirname, '..', 'build', 'icon.png'), Buffer.from(logo.split(',')[1], 'base64'));
  const out = process.argv.find(a => a.endsWith('.png'));
  if (out) {
    const sheet = await w.webContents.executeJavaScript(`(() => { const ids = Object.keys(PetLooks.SPECIES), cv = document.createElement('canvas'); cv.width = 1250; cv.height = 1080; const c = cv.getContext('2d'); c.fillStyle = '#eef3f0'; c.fillRect(0,0,1250,1080);
      ids.forEach((id, i) => { const k = document.createElement('canvas'); k.width = 240; k.height = 250; const ch = new Character(k); ch.stage = 4; ch.nextBlink = 1e9; ch.setLook(PetLooks.preset(id)); ch.draw(900); const x = (i % 5) * 250, y = Math.floor(i / 5) * 270; c.drawImage(k, x + 5, y); c.fillStyle = '#223'; c.font = '16px sans-serif'; c.textAlign = 'center'; c.fillText(PetLooks.SPECIES[id].ad, x + 125, y + 264); }); return cv.toDataURL(); })()`);
    fs.writeFileSync(out, Buffer.from(sheet.split(',')[1], 'base64'));
  }
  app.quit();
});
