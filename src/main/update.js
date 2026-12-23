// Tek tuşla güncelleme. Veri klasörü kurulumdan ayrıdır; yine de her güncellemeden önce yedeklenir.
const fs = require('fs');
const path = require('path');

const icinde = (alt, ust) => { const r = path.relative(ust, alt); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };

function yedekle(dir, surum) {
  const kok = path.join(dir, 'yedekler'), ad = `${new Date().toISOString().replace(/[:.]/g, '-')}-v${surum}`, gecici = path.join(kok, 'yarim');
  fs.rmSync(gecici, { recursive: true, force: true });
  fs.mkdirSync(gecici, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f !== 'yedekler') fs.cpSync(path.join(dir, f), path.join(gecici, f), { recursive: true });
  fs.renameSync(gecici, path.join(kok, ad)); // yarım kalan kopya yedek sayılmaz
  for (const eski of fs.readdirSync(kok).filter(f => /-v\d/.test(f)).sort().slice(0, -3)) fs.rmSync(path.join(kok, eski), { recursive: true, force: true });
  return path.join(kok, ad);
}

class Updater {
  constructor({ app, store, dir, tell, before }) { Object.assign(this, { app, store, dir, tell, before, calisiyor: false }); }
  get motor() {
    if (!this._motor) {
      const { autoUpdater: m } = require('electron-updater');
      m.autoDownload = false; m.autoInstallOnAppQuit = false; m.logger = null;
      m.on('error', () => {}); // hata zaten çağrıdan dönüyor
      m.on('download-progress', p => this.tell({ tip: 'guncelleme', yuzde: Math.floor(p.percent) }));
      this._motor = m;
    }
    return this._motor;
  }
  // Yeni sürüm varsa numarası, yoksa null
  async denetle() {
    if (!this.app.isPackaged) return null;
    const r = await this.motor.checkForUpdates();
    return r?.isUpdateAvailable ? r.updateInfo.version : null;
  }
  async guncelle() {
    if (this.calisiyor) return null;
    this.calisiyor = true;
    try {
      if (icinde(this.dir, path.dirname(this.app.getPath('exe')))) throw new Error('Veri klasörün kurulum klasörünün içinde. Verilerin silinmesin diye güncellemeyi durdurdum.');
      let surum;
      try {
        surum = await this.denetle();
        if (surum) await this.motor.downloadUpdate();
      } catch (e) { console.error('güncelleme:', e.message); throw new Error('Güncellemeyi indiremedim. İnternetini kontrol edip tekrar dene. Verilerine dokunulmadı.'); }
      if (!surum) return null;
      this.before(); this.store.flush();
      try { yedekle(this.dir, this.app.getVersion()); } catch (e) { throw new Error('Verilerini yedekleyemedim, bu yüzden güncellemedim: ' + e.message); }
      setTimeout(() => this.motor.quitAndInstall(true, true), 300); // cevap pencereye ulaşsın
      return surum;
    } finally { this.calisiyor = false; }
  }
}
module.exports = { Updater, yedekle, icinde };
