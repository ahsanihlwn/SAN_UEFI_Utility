# Windows 11 ARM64 Test Mode & Offline Certificate Trust

Because custom ARM64 Windows drivers (storage, touch, battery, GPU, USB, audio, wireless) are **test-signed with a self-signed kernel certificate** rather than WHQL-signed by Microsoft, configuring **Test Mode** properly on the target Windows installation is mandatory.

Missing even **one** of the 4 layers below causes **`0x7B (INACCESSIBLE_BOOT_DEVICE)`**, **`0xc0000428 (Invalid Image Hash)`**, or **Device Manager Code 39 / Code 52**!

---

## The 4 Mandatory Layers (Target-Only — ZERO Host PC Changes!)

| Layer | Why Windows Requires It | Exact Target-Only Configuration |
|---|---|---|
| **1. UEFI Secure Boot = OFF** | Windows ignores `testsigning on` whenever UEFI Secure Boot is enabled | Keep Secure Boot **Disabled** in SAN UEFI I Setup UI (`SECURITY` tab) |
| **2. Target ESP BCD `testsigning on`** | Allows `winload.efi` to load test-signed **boot-critical `.sys`** drivers (like UFS/eMMC storage) *before* the Windows Registry mounts, and keeps Windows Update / SafeOS / Recovery entries test-signed | Explicitly pass **`/store S:\EFI\Microsoft\Boot\BCD`** and set `testsigning on` on `{default}`, `{bootmgr}`, `{globalsettings}`, and `{bootloadersettings}` — **never** run bare `bcdedit` without `/store`! |
| **3. Target Offline `Root` + `TrustedPublisher` Certs** | Required by Windows Code Integrity (`ci.dll`) and PnP during Specialize / OOBE to trust test-signed `.cat`/`.sys` packages | Inject public `.cer` files into the target offline `SOFTWARE` hive (`ROOT` & `TrustedPublisher`) and re-verify via `certutil` in `SetupComplete.cmd` / `RunOnce` (zero host PC cert pollution!) |
| **4. Target Offline `HVCI = 0`** | Windows 11 24H2 (Build 26100+) turns Memory Integrity (HVCI) on automatically, which blocks test-signed kernel drivers with Code 39 / BSOD | Load `W:\Windows\System32\config\SYSTEM` offline and set `HypervisorEnforcedCodeIntegrity\Enabled = 0` |

---

## Automated Audit & Target-Only Application via `SAN_I_Tools`

When you deploy using [ahsanihlwn/SAN_I_Tools](https://github.com/ahsanihlwn/SAN_I_Tools) (`deploy-installer`, `deploy-virtual-disk`, or `deploy-fastboot`), **all 4 target-only Test Mode layers above are applied automatically** with zero changes to your host PC — plus Windows Update & platform readiness:
- **WinRE & Windows Update Persistence (`Patch-SanWinRE.ps1`):** Automatically injects boot-critical storage drivers and public `.cer` trust into `Winre.wim`, and inherits `testsigning on` across `{globalsettings}` / `{bootloadersettings}` so cumulative updates and SafeOS reboots remain bootable.
- **Modern Standby (`S0ix`) & Tablet Posture:** Applies `StorageD3InModernStandby = 0` (boot-safe storage across S0ix sleep/wake), disables Fast Startup / Hibernation for clean S5 power-off, maps the Power button to Sleep/Display Off, and sets `ConvertibleSlateMode = 0` / `ConvertibilityEnabled = 1` for native Windows 11 Tablet posture.

Before deploying, you can run a standalone read-only audit of all `.sys` and `.cat` files in your driver folder (and optionally export only the **public `.cer`** certificates — private `.pfx` keys are never touched):

```powershell
cd SAN_I_Tools
.\san-tools.cmd --san-uefi ..\SAN_UEFI --device <vendor>/<codename> --drivers-dir C:\path\to\arm64-drivers `
    audit-drivers --export-certs .\exported-certs
```

Check the summary output:
- **`UNSIGNED: 0`** — Every `.sys` and `.cat` is test-signed (or WHQL-signed) and ready for Windows 11 ARM64.
- **`UNSIGNED > 0`** — Test-sign those drivers first using [Packaging & Signing Drivers](../04-acpi-and-drivers/winpe-driver-manifest.md) before deploying.

---

## Manual Target-Only Test Mode Commands (Under the Hood)

Assuming `S:` is your target **`SAN_ESP`** partition and `W:` is your target **`SAN_Windows`** partition:

### 1. Configure Target ESP BCD (Never Touches Host PC!)
```powershell
$bcd = "S:\EFI\Microsoft\Boot\BCD"

bcdedit /store $bcd /set "{default}" testsigning on
bcdedit /store $bcd /set "{bootmgr}" testsigning on
bcdedit /store $bcd /set "{globalsettings}" testsigning on
bcdedit /store $bcd /set "{bootloadersettings}" testsigning on
bcdedit /store $bcd /set "{default}" bootmenupolicy legacy
bcdedit /store $bcd /set "{default}" recoveryenabled no
```

### 2. Disable HVCI on Target Offline `SYSTEM` Hive
```powershell
reg load HKLM\SAN_OFFLINE_SYS "W:\Windows\System32\config\SYSTEM"
try {
    reg add "HKLM\SAN_OFFLINE_SYS\ControlSet001\Control\DeviceGuard\Scenarios\HypervisorEnforcedCodeIntegrity" `
        /v Enabled /t REG_DWORD /d 0 /f
} finally {
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
    reg unload HKLM\SAN_OFFLINE_SYS
}
```

### 3. Register Public `.cer` Into Target `Root` & `TrustedPublisher`
Copy your public `.cer` (never `.pfx`!) into `W:\Windows\SAN_I\Certs\`. `SAN_I_Tools` injects it directly into the target offline `SOFTWARE` hive (`ROOT` + `TrustedPublisher`) and also writes a `SetupComplete.cmd` + `RunOnce` verification hook so Windows trusts all board drivers immediately at OOBE without modifying your host PC's certificate store.

```powershell
# Verify all .sys and .cat files in your driver folder are signed (0 unsigned!)
Get-ChildItem "C:\path\to\your\arm64-drivers" -Recurse -Include *.sys,*.cat | ForEach-Object {
    $sig = Get-AuthenticodeSignature $_.FullName
    [PSCustomObject]@{
        File    = $_.Name
        Signed  = ($null -ne $sig.SignerCertificate)
        Subject = if ($sig.SignerCertificate) { $sig.SignerCertificate.Subject } else { "UNSIGNED!" }
    }
} | Format-Table -AutoSize
```

> [!CAUTION]
> **Test-Signed vs Completely Unsigned on Windows 11 ARM64:**
> - **Test-Signed** (`.sys` + `.cat` signed with a self-signed cert via `signtool`): Works reliably with `testsigning on` + offline `.cer` trust + `HVCI = 0`.
> - **Completely Unsigned** (`Signed = False`): **Fails KMCS on ARM64 even with `testsigning on`!** Always test-sign every `.sys` and `.cat` first using [Packaging & Signing Drivers](../04-acpi-and-drivers/winpe-driver-manifest.md).

---

**Previous:** [← Deploy Path 2: Virtual Disk (UMS)](deploy-virtual-disk-ums.md) | **Next:** [Booting Linux & Other OSes →](booting-linux-and-other-os.md)
