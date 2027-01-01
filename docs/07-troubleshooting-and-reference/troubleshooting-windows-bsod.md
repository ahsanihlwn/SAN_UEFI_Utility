# Troubleshooting Windows ARM64 BSODs

Windows 11 ARM64 stop codes are remarkably informative once you know how to map them back to ARM64 UEFI, ACPI, and Test Mode contracts!

---

## Stop Code & Error Reference Table

| Error / Stop Code | Exact Meaning on ARM64 | Most Common Causes | Verified Fix |
|---|---|---|---|
| **`0x0000007B`** `INACCESSIBLE_BOOT_DEVICE` | Windows kernel started, but **cannot mount `C:`** | 1. Missing `boot_critical` UFS/eMMC storage driver in deployed `C:` / `boot.wim` / `Winre.wim`<br>2. Storage driver failed KMCS signature check (`testsigning` OFF or Secure Boot ON!)<br>3. Wrong storage `_HID` or MMIO/IRQ (`+32` GSIV!) in ACPI SSDT<br>4. `FADT` S0ix (`0x00300000`) enabled without `StorageD3InModernStandby = 0`, unverified `_LPI` without PEP, or prebuilt `PlatformTablesDxe` packed without `DXE_DEPEX` | 1. Verify storage driver is in `winpe_drivers.sancfg` (`stage = "boot_critical"`) and `Patch-SanWinRE.ps1` ran<br>2. Confirm UEFI Secure Boot = **OFF** and target BCD `{default}`/`{globalsettings}`/`{bootloadersettings}` have `testsigning on`<br>3. Re-check ACPI storage `_HID` & `_CRS`<br>4. Ensure `StorageD3InModernStandby = 0` is set in target `SYSTEM` hive (automatic in `SAN_I_Tools`) and omit `_LPI` unless paired with a validated PEP |
| **`0xc0000221` / `0xc000021a`** `IMAGE_CHECKSUM_MISMATCH` / `SYSTEM_PROCESS_TERMINATED` | Corrupted bytes inside `ntoskrnl.exe`, `csrss.exe`, or `System32` DLLs | 1. Sparse image encoder emitted `CHUNK_TYPE_DONT_CARE` for zero blocks inside Windows files, leaving stale prior-partition data on flash<br>2. Corrupted source ISO / bad disk sectors | 1. Always use `SAN_I_Tools` (emits `CHUNK_TYPE_FILL(0)` for all allocated zero blocks and relocates Backup GPT automatically)<br>2. Verify source ISO integrity and stage builds on a healthy SSD |
| **`0xc0000428`** `Windows cannot verify the digital signature` | `winload.efi` rejected a **boot-critical `.sys`** driver before kernel launch | 1. Target ESP `BCD` does not have `testsigning on`<br>2. UEFI Secure Boot is still **Enabled**<br>3. The `.sys` driver is **completely unsigned** (not even test-signed!) | Verify every `.sys`/`.cat` with `Get-AuthenticodeSignature` (zero unsigned!), disable Secure Boot, and verify target `BCD` has `testsigning on` |
| **Device Manager `Code 39` or `Code 52`** (driver won't load in Windows) | Code Integrity blocked a test-signed PnP/WDDM driver | 1. **HVCI (Memory Integrity)** auto-enabled on Windows 11 24H2!<br>2. Public `.cer` missing from target `Root` or `TrustedPublisher` | Disable offline target HVCI (`Enabled=0`) in target `SYSTEM` hive and inject the public `.cer` into target `Root` + `TrustedPublisher` |
| **Device Manager `Code 12`** (`Not enough resources`) | **MMIO or IRQ conflict** between two ACPI devices | Two SSDTs (or DSDT + SSDT) claimed overlapping `Memory32Fixed` ranges or the same exclusive IRQ | Make every ACPI device's MMIO window 100% disjoint; share parent buses (e.g., I2C/PWRAP) via clean proxy interfaces rather than duplicate MMIO claims |
| **`0x000000A5`** `ACPI_BIOS_ERROR` | Windows `acpi.sys` rejected an ACPI table | Malformed AML, missing `HW_REDUCED_ACPI` in `FADT`, bad `GTDT` timer interrupts, or invalid `_CRS`/`_STA` | Compile every `.asl` with `iasl -we` (zero warnings!), verify `HW_REDUCED_ACPI = 1`, verify `GTDT` PPI `+16` offsets |
| **Stuck on 1 CPU Core** (Task Manager shows 1 logical processor) or SMP hang | Secondary cores failed `PSCI CPU_ON` | 1. CPU entered UEFI at **`EL1`** under a factory hypervisor that breaks secondary CPU context<br>2. `MADT` MPIDR values do not match DTB `cpus` `reg` | Check `CurrentEL` on the SAN UEFI I Setup UI `MAIN` page; verify every core's MPIDR in `MADT` against `stock_runtime.dts` |
| **`0x00000133` / `0x00000101`** `DPC_WATCHDOG` / `CLOCK_WATCHDOG` | Interrupts or Arch Timer stopped firing | Wrong `timer_freq_hz` (`CNTFRQ_EL0`), wrong `GTDT` Non-Secure Physical Timer IRQ, or wrong `GICD`/`GICR` base in `MADT` | Double-check `GICD`/`GICR` and `GIC_PPI + 16` in `soc.sancfg` and `MADT`/`GTDT` |
| **`0x0000003B`** `SYSTEM_SERVICE_EXCEPTION` (during display rotation or live driver update) | Unhandled kernel exception in display/WDDM syscall (`NtGdiDdDDIPresent` / `ChangeDisplaySettings`) | 1. Running live `pnputil /add-driver ... /install` over an active WDDM display driver while DWM is running<br>2. Older WDDM KMD dereferencing an unvalidated `pAllocationList` / `pAllocationInfo` handle or omitting `-PagingCopy` | 1. Always install WDDM display driver updates deferred (`DiInstallDriverW` deferred flag or offline via `SAN_I_Tools`) + reboot<br>2. Use `mt6789-mali-winarm64` `0.2.146.56+` compiled with `-PagingCopy` and MSVC `link.exe` |
| **Recurring `"Windows created a temporary paging file"` warning** | `pagefile.sys` could not be initialized on `C:` | Storage bus driver enabled `WdfSpecialFileBoot` only and omitted `WdfSpecialFilePaging` / `WdfDeviceInitSetPowerNotPageable` | Update storage bus driver to declare `WdfDeviceInitSetPowerNotPageable` and `WdfDeviceSetSpecialFileSupport(..., WdfSpecialFilePaging, TRUE)` (fixed in `MT6789_UFSHCI_Storage` `v0.0.0.70+`) |
| **Black screen right as Windows desktop loads** (backlight still on) | WDDM GPU driver fault or wrong GOP handoff | Display/GPU driver bug, missing `-PagingCopy` (`DXGK_OPERATION_VIRTUAL_TRANSFER`), or Physical GOP was modified instead of left truthful | Verify boot reaches desktop using Microsoft Basic Display first (disable GPU driver temporarily), then verify WDDM KMD build flags |

---

## Diagnostic Rule: Isolate One Variable at a Time

When bringing up Windows on a **new Device Tree** for the first time:
1. Deploy **ONLY `boot_critical` storage + input** first (`BasicDisplay` fallback — no GPU, Wi-Fi, Audio, Camera, or Modem yet!).
2. Confirm clean boot to Windows OOBE + Desktop + all CPU cores active (`8/8` or your SoC's core count).
3. Add **one driver subsystem at a time** (`Battery/Power` → `Touch/Keyboard` → `GPU` → `USB Host` → `Wi-Fi/BT` → `Audio` → `Camera/Modem`) and verify clean cold reboot after each step!

---

**Previous:** [← Troubleshooting Storage & USB](troubleshooting-storage-usb.md) | **Next:** [Glossary →](glossary.md)
