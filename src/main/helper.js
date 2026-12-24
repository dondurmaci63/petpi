// Windows yardımcısı: fare, klavye, ekran. Yalnızca gerektiğinde açılır, 2 dakika boş kalınca kapanır.
const { spawn } = require('child_process');
const readline = require('readline');
const { BIN } = require('./guvenlik');

class Helper {
  constructor(script) { this.script = script; this.proc = null; this.waiting = new Map(); this.id = 0; }
  #start() {
    const p = spawn(BIN.powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-MTA', '-ExecutionPolicy', 'Bypass', '-File', this.script], { windowsHide: true });
    this.proc = p;
    let err = '';
    p.stderr.on('data', d => { err = (err + d).slice(-600); });
    p.stdin.on('error', () => {});
    readline.createInterface({ input: p.stdout }).on('line', l => {
      let m; try { m = JSON.parse(l); } catch { return; }
      const w = this.waiting.get(m.id);
      if (!w) return;
      this.waiting.delete(m.id); clearTimeout(w.timer);
      m.hata ? w.reject(new Error(m.hata)) : w.resolve(m.sonuc);
    });
    const end = why => { if (this.proc !== p) return; this.proc = null; for (const w of this.waiting.values()) { clearTimeout(w.timer); w.reject(new Error('Windows yardımcısı kapandı. ' + why)); } this.waiting.clear(); };
    p.on('error', e => end(e.message));
    p.on('exit', () => end(err));
  }
  call(cmd, args = {}) {
    if (process.platform !== 'win32') return Promise.reject(new Error('Bu özellik yalnızca Windows üzerinde çalışır.'));
    if (!this.proc) this.#start();
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.stop(), 120000);
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      const timer = setTimeout(() => { this.waiting.delete(id); reject(new Error('Windows yardımcısı zamanında cevap vermedi.')); this.stop(); }, 30000);
      this.waiting.set(id, { resolve, reject, timer });
      this.proc.stdin.write(JSON.stringify({ id, komut: cmd, ...args }) + '\n');
    });
  }
  stop() { clearTimeout(this.idle); if (this.proc) this.proc.kill(); }
}
module.exports = { Helper };
