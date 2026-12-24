// C# 5 ile sınırlı: her Windows 10/11'de hazır gelen derleyici kullanılır.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;
using System.Windows.Forms;

namespace PetPi {
  public static class Yardimci {
    [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public int mouseData; public uint dwFlags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk, wScan; public uint dwFlags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Explicit)] struct UNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
    [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNION u; }
    [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] i, int size);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetTopWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int val, int size);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);

    static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
    static List<AutomationElement> son = new List<AutomationElement>();

    public static void Calis() {
      SetProcessDPIAware();
      var enc = new UTF8Encoding(false);
      var giris = new StreamReader(Console.OpenStandardInput(), enc);
      var cikis = new StreamWriter(Console.OpenStandardOutput(), enc) { AutoFlush = true };
      string satir;
      while ((satir = giris.ReadLine()) != null) {
        object id = null;
        var cevap = new Dictionary<string, object>();
        try {
          var a = Json.Deserialize<Dictionary<string, object>>(satir);
          id = a["id"];
          cevap["sonuc"] = Yap((string)a["komut"], a);
        } catch (Exception e) { cevap["hata"] = e.Message; }
        cevap["id"] = id;
        cikis.WriteLine(Json.Serialize(cevap));
      }
    }

    static int Int(Dictionary<string, object> a, string k, int v) { return a.ContainsKey(k) && a[k] != null ? Convert.ToInt32(a[k]) : v; }
    static string Str(Dictionary<string, object> a, string k) { return a.ContainsKey(k) && a[k] != null ? a[k].ToString() : ""; }

    static object Yap(string komut, Dictionary<string, object> a) {
      switch (komut) {
        case "ping": return "tamam";
        case "ekran": return Ekran(a);
        case "yazi": return Yazi(a);
        case "ogeler": {
          IntPtr h = Pencere(Int(a, "haric", 0));
          if (Gizli(h, Liste(a))) { var g = Bilgi(h); g["gizli"] = true; g["baslik"] = ""; g["ogeler"] = new object[0]; son = new List<AutomationElement>(); return g; }
          return Ogeler(h);
        }
        case "onplan": return Onplan(Int(a, "haric", 0));
        case "nokta": return Nokta(a);
        case "tikla": return Tikla(a);
        case "yaz": Yaz(Str(a, "metin")); return "yazıldı";
        case "tus": Tus(Str(a, "tuslar")); return "basıldı";
        case "kaydir": Fare(0x0800, Int(a, "miktar", -3) * 120); return "kaydırıldı";
        default: throw new Exception("Bilinmeyen komut: " + komut);
      }
    }

    // --- Pencereler ---
    static bool Uygun(IntPtr h, int haric) {
      if (h == IntPtr.Zero || !IsWindowVisible(h) || IsIconic(h)) return false;
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (pid == haric) return false;
      int gizli; if (DwmGetWindowAttribute(h, 14, out gizli, 4) == 0 && gizli != 0) return false;
      return Metin(h).Length > 0;
    }
    static string Metin(IntPtr h) { var s = new StringBuilder(256); GetWindowText(h, s, 256); return s.ToString(); }
    static IntPtr Pencere(int haric) {
      IntPtr h = GetForegroundWindow();
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (h != IntPtr.Zero && pid != haric) return h;
      for (h = GetTopWindow(IntPtr.Zero); h != IntPtr.Zero; h = GetWindow(h, 2))
        if (Uygun(h, haric)) { SetForegroundWindow(h); Thread.Sleep(120); return h; }
      return IntPtr.Zero;
    }
    static Dictionary<string, object> Bilgi(IntPtr h) {
      var r = new Dictionary<string, object>();
      var c = new StringBuilder(128); GetClassName(h, c, 128);
      uint pid; GetWindowThreadProcessId(h, out pid);
      string ad = ""; try { ad = Process.GetProcessById((int)pid).ProcessName; } catch { }
      r["baslik"] = Metin(h); r["sinif"] = c.ToString(); r["surec"] = ad;
      return r;
    }

    static object Onplan(int haric) {
      var r = Bilgi(Pencere(haric)); r["odak"] = "";
      var t = new Thread(delegate() { try { var ad = AutomationElement.FocusedElement.Current.Name; lock (r) r["odak"] = ad; } catch { } });
      t.IsBackground = true; t.Start(); t.Join(1500);
      lock (r) return new Dictionary<string, object>(r);
    }

    // --- Gizli tutulacak pencereler ---
    static string Sade(string t) { return t.Replace('\u0130', 'i').Replace('\u0131', 'i').Replace('I', 'i').ToLowerInvariant(); }
    static List<string> Liste(Dictionary<string, object> a) {
      var l = new List<string>();
      if (a.ContainsKey("gizli") && a["gizli"] is System.Collections.IEnumerable) foreach (object o in (System.Collections.IEnumerable)a["gizli"]) { string k = Sade(o.ToString().Trim()); if (k.Length > 1) l.Add(k); }
      return l;
    }
    static bool Gizli(IntPtr h, List<string> liste) {
      for (int n = 0; liste.Count > 0 && h != IntPtr.Zero && n < 6; n++, h = GetWindow(h, 4)) { // sahibi gizliyse iletişim kutusu da gizli
        uint pid; GetWindowThreadProcessId(h, out pid);
        string ad = ""; try { ad = Process.GetProcessById((int)pid).ProcessName; } catch { }
        string t = Sade(Metin(h) + "\n" + ad);
        foreach (string k in liste) if (t.Contains(k)) return true;
      }
      return false;
    }
    // Gizli pencerelerin ekranda görünen kısımları. Emin olunamayan yer karartılır.
    static void Karart(Region kara, List<string> liste, int haric) {
      if (liste.Count == 0) return;
      using (var ust = new Region()) {
        ust.MakeEmpty();
        for (IntPtr h = GetTopWindow(IntPtr.Zero); h != IntPtr.Zero; h = GetWindow(h, 2)) {
          uint pid; GetWindowThreadProcessId(h, out pid);
          int c; RECT k;
          if (pid == haric || !IsWindowVisible(h) || IsIconic(h) || (DwmGetWindowAttribute(h, 14, out c, 4) == 0 && c != 0) || !GetWindowRect(h, out k)) continue;
          var d = Rectangle.FromLTRB(k.L, k.T, k.R, k.B);
          if (Gizli(h, liste)) using (var b = new Region(d)) { b.Exclude(ust); kara.Union(b); }
          else if ((GetWindowLong(h, -20) & 0x80000) == 0 && Metin(h).Length > 0 && d.Width > 20 && d.Height > 20) { d.Inflate(-9, -9); ust.Union(d); } // yarı saydam olabilenler örtü sayılmaz
        }
      }
    }

    // --- Ekran ---
    static Rectangle alan = Rectangle.Empty; // son görüntünün kapladığı yer; tıklama oranları buna göre
    static object Ekran(Dictionary<string, object> a) {
      int haric = Int(a, "haric", 0);
      var liste = Liste(a);
      IntPtr on = Pencere(haric);
      var b = on == IntPtr.Zero ? Screen.PrimaryScreen.Bounds : Screen.FromHandle(on).Bounds;
      RECT w;
      if (Str(a, "alan") == "pencere" && on != IntPtr.Zero && GetWindowRect(on, out w)) { var k0 = Rectangle.Intersect(b, Rectangle.FromLTRB(w.L, w.T, w.R, w.B)); if (k0.Width > 40 && k0.Height > 40) b = k0; }
      double k = Math.Min(1.0, 1280.0 / Math.Max(b.Width, b.Height));
      using (var kara = new Region())
      using (var tam = new Bitmap(b.Width, b.Height, PixelFormat.Format24bppRgb))
      using (var kucuk = new Bitmap(Math.Max(1, (int)(b.Width * k)), Math.Max(1, (int)(b.Height * k)), PixelFormat.Format24bppRgb))
      using (var ms = new MemoryStream()) {
        kara.MakeEmpty();
        Karart(kara, liste, haric); // önce ve sonra bakılır: araya giren pencere de yakalanır
        using (var g = Graphics.FromImage(tam)) {
          g.CopyFromScreen(b.Location, Point.Empty, b.Size);
          Karart(kara, liste, haric);
          kara.Translate(-b.X, -b.Y);
          g.FillRegion(Brushes.Black, kara);
          using (var ekranda = kara.Clone()) { ekranda.Intersect(new Rectangle(Point.Empty, b.Size)); gizlenen = !ekranda.IsEmpty(g); }
        }
        using (var g = Graphics.FromImage(kucuk)) { g.InterpolationMode = InterpolationMode.HighQualityBilinear; g.DrawImage(tam, 0, 0, kucuk.Width, kucuk.Height); }
        kucuk.Save(ms, ImageFormat.Jpeg);
        alan = b;
        var r = new Dictionary<string, object>();
        r["jpeg"] = Convert.ToBase64String(ms.ToArray()); r["en"] = b.Width; r["boy"] = b.Height; r["gizlenen"] = gizlenen;
        return r;
      }
    }
    static bool gizlenen;

    // Seçili yazı ya da öndeki pencerenin yazısı. Parola kutuları atlanır, pano kullanılmaz.
    static object Yazi(Dictionary<string, object> a) {
      IntPtr h = Pencere(Int(a, "haric", 0));
      var r = Bilgi(h); r["metin"] = "";
      if (Gizli(h, Liste(a))) { r["gizli"] = true; r["baslik"] = ""; return r; }
      bool secili = Str(a, "secili") == "True";
      var t = new Thread(delegate() {
        try {
          string m = "";
          var od = AutomationElement.FocusedElement; object p;
          uint pid; GetWindowThreadProcessId(h, out pid);
          if (od != null && od.Current.ProcessId == pid && !od.Current.IsPassword && od.TryGetCurrentPattern(TextPattern.Pattern, out p))
            foreach (var s in ((TextPattern)p).GetSelection()) m += s.GetText(8000);
          var pen = AutomationElement.FromHandle(h);
          var belge = new AndCondition(new PropertyCondition(AutomationElement.IsTextPatternAvailableProperty, true), new PropertyCondition(AutomationElement.IsPasswordProperty, false), new PropertyCondition(AutomationElement.IsOffscreenProperty, false));
          if (m.Trim().Length == 0 || !secili) {
            string govde = "";
            foreach (AutomationElement e in pen.FindAll(TreeScope.Descendants, belge)) {
              if (!e.TryGetCurrentPattern(TextPattern.Pattern, out p)) continue;
              var tp = (TextPattern)p;
              if (secili) { foreach (var s in tp.GetSelection()) m += s.GetText(8000); if (m.Trim().Length > 0) break; }
              else { govde += tp.DocumentRange.GetText(12000) + "\n"; if (govde.Length > 12000) break; }
            }
            if (!secili && govde.Trim().Length > 0) m = govde;
          }
          if (!secili && m.Trim().Length < 40) {
            var sb = new StringBuilder(m);
            foreach (AutomationElement e in pen.FindAll(TreeScope.Descendants, new AndCondition(new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Text), new PropertyCondition(AutomationElement.IsOffscreenProperty, false)))) { sb.AppendLine(e.Current.Name); if (sb.Length > 12000) break; }
            m = sb.ToString();
          }
          lock (r) r["metin"] = m.Length > 12000 ? m.Substring(0, 12000) : m;
        } catch { }
      });
      t.IsBackground = true; t.Start(); bool bitti = t.Join(6000);
      if (Gizli(h, Liste(a))) { r = new Dictionary<string, object>(); r["gizli"] = true; r["metin"] = ""; return r; } // okurken sekme değişmiş olabilir
      lock (r) { var c = new Dictionary<string, object>(r); c["eksik"] = !bitti; return c; }
    }

    static object Ogeler(IntPtr h) {
      var liste = new List<object>();
      var bulunan = new List<AutomationElement>();
      var r = Bilgi(h);
      if (h != IntPtr.Zero) {
        var is_ = new Thread(delegate() {
          try {
            var turler = new[] { ControlType.Button, ControlType.CheckBox, ControlType.RadioButton, ControlType.ComboBox, ControlType.Edit, ControlType.Hyperlink, ControlType.ListItem, ControlType.MenuItem, ControlType.TabItem, ControlType.TreeItem, ControlType.Slider, ControlType.SplitButton, ControlType.Text };
            var sart = new Condition[turler.Length];
            for (int i = 0; i < turler.Length; i++) sart[i] = new PropertyCondition(AutomationElement.ControlTypeProperty, turler[i]);
            var cr = new CacheRequest();
            cr.Add(AutomationElement.NameProperty); cr.Add(AutomationElement.ControlTypeProperty); cr.Add(AutomationElement.BoundingRectangleProperty);
            cr.Add(AutomationElement.IsEnabledProperty); cr.Add(AutomationElement.IsPasswordProperty); cr.Add(TogglePattern.Pattern); cr.Add(TogglePattern.ToggleStateProperty);
            using (cr.Activate()) {
              var hepsi = AutomationElement.FromHandle(h).FindAll(TreeScope.Descendants, new AndCondition(new PropertyCondition(AutomationElement.IsOffscreenProperty, false), new OrCondition(sart)));
              foreach (AutomationElement e in hepsi) {
                var c = e.Cached;
                if (c.BoundingRectangle.IsEmpty || c.BoundingRectangle.Width < 2 || (c.Name.Length == 0 && c.ControlType != ControlType.Edit)) continue;
                lock (bulunan) {
                  if (bulunan.Count >= 130) break;
                  var o = new Dictionary<string, object>();
                  o["no"] = bulunan.Count + 1;
                  o["tur"] = c.ControlType.ProgrammaticName.Replace("ControlType.", "");
                  o["ad"] = c.Name.Length > 90 ? c.Name.Substring(0, 90) : c.Name;
                  object tp; if (e.TryGetCachedPattern(TogglePattern.Pattern, out tp)) o["acik"] = ((TogglePattern)tp).Cached.ToggleState == ToggleState.On;
                  if (!c.IsEnabled) o["pasif"] = true;
                  bulunan.Add(e); liste.Add(o);
                }
              }
            }
          } catch { }
        });
        is_.IsBackground = true; is_.Start();
        r["eksik"] = !is_.Join(6000); // ağır pencerelerde bekletme
      }
      lock (bulunan) { son = new List<AutomationElement>(bulunan); r["ogeler"] = liste.ToArray(); }
      return r;
    }

    // --- Fare ---
    static Point Hedef(Dictionary<string, object> a) {
      int no = Int(a, "no", 0);
      if (no > 0) {
        if (no > son.Count) throw new Exception("Bu numarada bir öğe yok, önce ekrana yeniden bak.");
        System.Windows.Rect k;
        try { k = son[no - 1].Current.BoundingRectangle; } catch (ElementNotAvailableException) { throw new Exception("Öğe artık ekranda değil, ekrana yeniden bak."); }
        if (k.IsEmpty) throw new Exception("Öğe şu an görünmüyor.");
        return new Point((int)(k.X + k.Width / 2), (int)(k.Y + k.Height / 2));
      }
      if (!a.ContainsKey("x") || !a.ContainsKey("y") || a["x"] == null || a["y"] == null) throw new Exception("Tıklanacak yer verilmedi.");
      var b = alan.IsEmpty ? Screen.PrimaryScreen.Bounds : alan;
      return new Point(b.X + Int(a, "x", 0) * (b.Width - 1) / 1000, b.Y + Int(a, "y", 0) * (b.Height - 1) / 1000);
    }
    static object Nokta(Dictionary<string, object> a) {
      var p = Hedef(a);
      string ad = "";
      int no = Int(a, "no", 0);
      try { ad = no > 0 ? son[no - 1].Current.Name : AutomationElement.FromPoint(new System.Windows.Point(p.X, p.Y)).Current.Name; } catch { }
      var r = Bilgi(GetAncestor(WindowFromPoint(p), 2)); r["px"] = p.X; r["py"] = p.Y; r["ad"] = ad;
      return r;
    }
    static void Fare(uint bayrak, int veri) {
      var i = new INPUT[1]; i[0].type = 0; i[0].u.mi.dwFlags = bayrak; i[0].u.mi.mouseData = veri;
      Gonder(i);
    }
    static void Gonder(INPUT[] i) { if (SendInput((uint)i.Length, i, Marshal.SizeOf(typeof(INPUT))) != i.Length) throw new Exception("Windows bu pencereye girişe izin vermedi (yönetici penceresi olabilir)."); }
    static object Tikla(Dictionary<string, object> a) {
      Point p = a.ContainsKey("px") ? new Point(Int(a, "px", 0), Int(a, "py", 0)) : Hedef(a);
      Point s = Cursor.Position;
      for (int n = 1; n <= 14; n++) { double t = n / 14.0; t = t * t * (3 - 2 * t); SetCursorPos((int)(s.X + (p.X - s.X) * t), (int)(s.Y + (p.Y - s.Y) * t)); Thread.Sleep(14); }
      bool sag = Str(a, "dugme") == "sag"; int kez = Str(a, "dugme") == "cift" ? 2 : 1;
      for (int n = 0; n < kez; n++) { Fare(sag ? 0x0008u : 0x0002u, 0); Thread.Sleep(35); Fare(sag ? 0x0010u : 0x0004u, 0); Thread.Sleep(50); }
      return "tıklandı";
    }

    // --- Klavye ---
    static INPUT Kl(ushort vk, ushort scan, uint f) { var i = new INPUT(); i.type = 1; i.u.ki.wVk = vk; i.u.ki.wScan = scan; i.u.ki.dwFlags = f; return i; }
    static void Yaz(string metin) {
      foreach (char c in metin.Replace("\r", "")) {
        if (c == '\n') Gonder(new[] { Kl(13, 0, 0), Kl(13, 0, 2) });
        else Gonder(new[] { Kl(0, c, 4), Kl(0, c, 6) });
        Thread.Sleep(6);
      }
    }
    static readonly Dictionary<string, ushort> Kodlar = new Dictionary<string, ushort> {
      {"ctrl",17},{"alt",18},{"shift",16},{"win",91},{"enter",13},{"esc",27},{"tab",9},{"space",32},{"backspace",8},{"delete",46},{"home",36},{"end",35},{"pageup",33},{"pagedown",34},{"left",37},{"up",38},{"right",39},{"down",40},{"volumeup",175},{"volumedown",174},{"volumemute",173},{"playpause",179},{"nexttrack",176},{"prevtrack",177}
    };
    static void Tus(string kombinasyon) {
      var kodlar = new List<ushort>();
      foreach (string p in kombinasyon.ToLowerInvariant().Split('+')) {
        string t = p.Trim(); ushort v; int f;
        if (Kodlar.TryGetValue(t, out v)) kodlar.Add(v);
        else if (t.Length == 1 && ((t[0] >= 'a' && t[0] <= 'z') || (t[0] >= '0' && t[0] <= '9'))) kodlar.Add((ushort)char.ToUpperInvariant(t[0]));
        else if (t.Length > 1 && t[0] == 'f' && int.TryParse(t.Substring(1), out f) && f >= 1 && f <= 12) kodlar.Add((ushort)(111 + f));
        else throw new Exception("Bilinmeyen tuş: " + t);
      }
      var g = new List<INPUT>();
      foreach (ushort k in kodlar) g.Add(Kl(k, 0, Ek(k)));
      for (int i = kodlar.Count - 1; i >= 0; i--) g.Add(Kl(kodlar[i], 0, 2 | Ek(kodlar[i])));
      Gonder(g.ToArray());
    }
    static uint Ek(ushort k) { return (k >= 33 && k <= 46) || k == 91 || k >= 173 ? 1u : 0u; }
  }
}
