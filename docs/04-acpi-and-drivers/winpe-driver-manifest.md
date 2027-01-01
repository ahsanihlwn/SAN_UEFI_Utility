# Packaging, Signing & Declaring Drivers (`winpe_drivers.sancfg`)

Once you have built your Windows ARM64 `.sys` drivers with Visual Studio + the Windows Driver Kit (WDK) — for example from [ahsanihlwn/MT6789_Windows_Drivers](https://github.com/ahsanihlwn/MT6789_Windows_Drivers) or your own controller sources — you must **generate a catalog (`.cat`)**, **test-sign every `.sys` and `.cat`**, separate **`boot_critical`** from **`full_os`** drivers, and optionally wire them into `winpe_drivers.sancfg` so `SAN_UEFI` and [`SAN_I_Tools`](https://github.com/ahsanihlwn/SAN_I_Tools) can audit, package, and inject them cleanly.

---

## 1. Generating `.cat` & Test-Signing ARM64 Drivers (WDK Workflow)

Windows 11 ARM64 rejects completely unsigned kernel drivers even when `testsigning on` is active. Every `.sys` + `.cat` pair must be signed with at least a self-signed kernel test certificate:

### Step A: Create One Local Test Certificate (Keep `.pfx` Strictly Private!)
Run once on your developer PC (store outside your Git repository):

```powershell
$cert = New-SelfSignedCertificate `
    -Type CodeSigningCert `
    -Subject "CN=SAN UEFI Local ARM64 Kernel Test" `
    -KeyUsage DigitalSignature `
    -FriendlyName "SAN UEFI Kernel Test" `
    -CertStoreLocation "Cert:\CurrentUser\My" `
    -NotAfter (Get-Date).AddYears(10)

$pwd = ConvertTo-SecureString -String "ChangeMeLocalOnly" -Force -AsPlainText
Export-PfxCertificate -Cert $cert -FilePath "C:\local-certs\san_test.pfx" -Password $pwd
Export-Certificate    -Cert $cert -FilePath "C:\local-certs\san_test.cer"
```

> [!CAUTION]
> **NEVER commit `san_test.pfx` to Git!** Only the public `san_test.cer` is ever installed onto the target device's offline Windows registry (and you can re-extract the public `.cer` directly from any signed `.cat`/`.sys` file at any time).

### Step B: Generate the ARM64 Catalog & Sign `.sys` + `.cat`
For each driver package directory containing `<Driver>.inf` and `<Driver>.sys`:

```powershell
# 1. Sign the compiled ARM64 .sys binary
signtool.exe sign /fd SHA256 /f "C:\local-certs\san_test.pfx" /p "ChangeMeLocalOnly" ".\build\<Controller>\<Driver>.sys"

# 2. Generate the ARM64 catalog (.cat) matching CatalogFile= in your .inf
inf2cat.exe /driver:".\build\<Controller>" /os:10_GE_ARM64

# 3. Sign the generated .cat catalog
signtool.exe sign /fd SHA256 /f "C:\local-certs\san_test.pfx" /p "ChangeMeLocalOnly" ".\build\<Controller>\<Driver>.cat"
```

---

## 2. Separating `boot_critical` vs `full_os` Drivers

| Stage | Where It Gets Injected | Which Drivers Belong Here |
|---|---|---|
| **`boot_critical`** | WinPE `boot.wim` **AND** deployed Windows `C:\` / `install.wim` | Drivers required to **boot and interact** before full Windows starts: **Storage (UFS/eMMC)**, **Touch/Keyboard**, **USB Host**, **Battery/PMIC**, **Display Backlight/Buttons**, **Thermal/CPUFreq** |
| **`full_os`** | Full Windows `C:\` / `install.wim` only | Larger non-boot-critical drivers: **WDDM GPU**, **Wi-Fi**, **Bluetooth**, **Audio**, **Camera ISP**, **Cellular Modem** |

> [!TIP]
> Keep `boot_critical` lean! Adding heavy WDDM GPU or modem packages into WinPE `boot.wim` wastes RAM and slows down WinPE boot unnecessarily.

---

## 3. Optional: Declaring Your Local Driver Pack in `winpe_drivers.sancfg`

If you want `python SAN_UEFI/san.py build-winpe-kit` to bundle your local drivers and generate an automated `inject_winpe_iso.ps1` script, declare your local driver paths in `SAN_UEFI/device/<vendor>/<codename>/winpe_drivers.sancfg`:

```toml
# SPDX-License-Identifier: BSD-2-Clause-Patent
[winpe_kit]
schema           = 1
target           = "<vendor>/<codename>"
arch             = "arm64"
driver_root_rel  = "../my-arm64-drivers"   # Relative path to your local driver workspace (use "." for submodule-based trees; overridden by --drivers-dir)

# --- BOOT-CRITICAL DRIVERS ---
[[driver]]
name        = "Storage_Controller"
stage       = "boot_critical"
source      = "SoC/Windows/build/Storage_Controller"
inf         = "StorageController.inf"
description = "Internal UFS/eMMC storage driver — required to mount Windows partition."

[[driver]]
name        = "Touch_Controller"
stage       = "boot_critical"
source      = "Board/Windows/build/Touch_Controller"
inf         = "TouchController.inf"
description = "Primary touchscreen input for WinPE and OOBE."

# --- FULL-OS DRIVERS ---
[[driver]]
name         = "GPU_WDDM"
stage        = "full_os"
source       = "SoC/Windows/build/GPU_WDDM"
inf          = "GpuWddm.inf"
exclude_dirs = ["Tools", "SDK"]   # Skip optional user-space folders during DISM /Add-Driver
description  = "Full 3D/Media WDDM graphics driver."
# --- RUNTIME FIRMWARE BLOBS & COMPANION STARTUP SERVICES (OPTIONAL) ---
[[firmware_file]]
name        = "WiFi_Runtime_Firmware"
source      = "SoC/Windows/build/WiFi_Controller/WifiFw.bin"
target_rel  = "Windows/System32/drivers/WifiFw.bin"
description = "Runtime firmware image loaded by the Wi-Fi kernel driver."

[[firmware_file]]
name         = "Modem_FSD_Helper"
source       = "SoC/Windows/build/Modem_Controller/mtkfsd.exe"
target_rel   = "Windows/SAN_I/Tools/mtkfsd.exe"
startup_task = "SAN UEFI Modem FSD"
description  = "Background user-mode daemon registered as an AtStartup SYSTEM task via PowerShell."
```

`SAN_I_Tools` automatically copies every declared `[[firmware_file]]` into `C:\<target_rel>` and, when `startup_task` is set, generates a native PowerShell `Register-ScheduledTask` entry in `SetupComplete.cmd` so the companion service starts reliably on every cold boot and reboot.

If you are porting **Linux ARM64 only** (or bringing up UEFI Shell before writing Windows drivers), leave `[[driver]]` empty — `SAN_UEFI` builds cleanly with zero Windows drivers declared!

---

**Previous:** [← Windows ARM64 Driver Architecture](windows-driver-architecture.md) | **Next:** [UEFI Secure Boot & TPM 2.0 →](secure-boot-and-tpm2.md)
