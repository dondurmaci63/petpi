# Kurulum dosyasını gerçek Windows'ta sessizce kurar, kısayolu ve veri klasörünü denetler, ekran görüntüsü alır.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
function Ekran($ad) {
  $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $r = New-Object Drawing.Bitmap $b.Width, $b.Height
  [Drawing.Graphics]::FromImage($r).CopyFromScreen(0, 0, 0, 0, $r.Size); $r.Save("$PWD\dist\ekran-$ad.png")
}
function Kapat { Get-Process PetPi -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2 }
Start-Process (Get-ChildItem dist\PetPi-Kurulum-*.exe).FullName '/S' -Wait
$k = Join-Path ([Environment]::GetFolderPath('Desktop')) 'PetPi.lnk'
if (!(Test-Path $k)) { throw 'Masaustu kisayolu yok' }
$exe = (New-Object -ComObject WScript.Shell).CreateShortcut($k).TargetPath
if (!(Test-Path (Join-Path (Split-Path $exe) 'resources\yardimci\yardimci.ps1'))) { throw 'Yardimci pakette yok' }
Kapat
Start-Process $k; Start-Sleep 12
if (!(Test-Path "$HOME\PetPi\OKU-BENI.txt")) { throw 'Veri klasoru yok' }
Ekran 'ayarlar'; Kapat
Set-Content "$HOME\PetPi\ayarlar.json" '{"karsilandi":true}' -Encoding ascii
Start-Process $exe '--arka-planda'; Start-Sleep 10
Ekran 'pet'
$p = Get-Process PetPi; "Bellek: {0} MB, surec: {1}" -f [int](($p | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB), $p.Count
$c1 = ($p | Measure-Object CPU -Sum).Sum; Start-Sleep 20; $c2 = (Get-Process PetPi | Measure-Object CPU -Sum).Sum
"Islemci: yuzde {0:N1} (toplam)" -f (($c2 - $c1) / 20 / [Environment]::ProcessorCount * 100)
Kapat
