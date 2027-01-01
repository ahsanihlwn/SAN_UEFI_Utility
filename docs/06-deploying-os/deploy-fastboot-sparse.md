# Deploy Path 1 (Recommended): High-Speed Fastboot Sparse (`.simg`)

**Start here if your MediaTek ARM64 device has unlocked stock LK Fastboot** — this path needs **no custom recovery**, no SELinux workarounds, and no writable UFS driver in UEFI.

You can package an **official unmodified Microsoft Windows 11 ARM64 ISO** together with your board drivers and Target-Only Test Mode into a single **Android Sparse Image (`.simg`)**, and flash it directly to `userdata` via **MediaTek LK Fastboot** at full USB High-Speed DMA (~25–35 MB/s).

> [!TIP]
> **Recommended OS Baseline:** Use an official unmodified **Windows 11 `24H2` (Build `26100`) ARM64** ISO (such as Windows 11 IoT Enterprise LTSC `26100` or Windows 11 Pro `26100`). Point `--work-dir` to a healthy **SSD** for fast image staging.

---

## Recommended Path A: Compact Virtual Bootable Installer (`deploy-installer`, Only ~5–9 GiB!)

For the **smallest PC disk footprint** (~5–9 GiB total, **no 28 GiB VHDX unpack** on your PC) and a single hands-free flash using one official unmodified Windows 11 ARM64 ISO, use `san_tools.py deploy-installer`:

```mermaid
flowchart TD
    A["1. Patch boot.wim &amp; WinPE BCD (~650 MiB)<br/>Injects boot-critical UFS/storage/touch drivers + automated 8-stage wrapper"] --> B["2. Stream Virtual Installer .simg (~5–8.5 GiB)<br/>Nested 4Kn/512B GPT: SAN_ESP (FAT32) + SAN_INSTALL (exFAT)<br/>Streams official install.wim directly from ISO — ZERO Windows binary edits!"]
    B --> C["3. Guarded fastboot flash userdata (~2.5–4 min)<br/>Relocates Backup GPT to exact userdata end; leaves rest unallocated for C:"]
    C --> D["4. Hands-Free On-Device WinPE [1/8]..[8/8]<br/>diskpart MSR + NTFS -> dism /Apply-Image -> dism /Add-Driver<br/>-> copy firmware -> offline certs + HVCI=0 -> bcdboot + testsigning on"]
    D --> E["5. Automatic Reboot into Windows 11 ARM64 OOBE<br/>SetupComplete.cmd trusts certs &amp; registers startup tasks via PowerShell"]
```

### Step 1: Dry-Run & Verify Drivers / Plan
Pass `--device <vendor>/<codename>` (for example `itel/p13001l`) unless you have already pointed `SAN_UEFI/board.sancfg` to your Device Tree:

```powershell
cd SAN_I_Tools
.\san-tools.cmd --san-uefi ..\SAN_UEFI --device <vendor>/<codename> --drivers-dir C:\path\to\arm64-drivers `
    deploy-installer --iso D:\ISO\Win11_ARM64.iso --work-dir E:\SAN_I_Work --dry-run
```

### Step 2: Build `.simg` & Flash via LK Fastboot (Administrator PowerShell)
Reboot your device into **LK Fastboot**, connect USB, and run:

```powershell
cd SAN_I_Tools
.\san-tools.cmd --san-uefi ..\SAN_UEFI --device <vendor>/<codename> --drivers-dir C:\path\to\arm64-drivers `
    deploy-installer --iso D:\ISO\Win11_ARM64.iso --work-dir E:\SAN_I_Work --index 1 --flash --flash-boot
```

> [!TIP]
> Because `deploy-installer` streams the official `install.wim` directly from your ISO into a single `.simg` file (emitting `CHUNK_TYPE_FILL(0)` for zero blocks inside allocated files and `CHUNK_TYPE_DONT_CARE` only for unallocated space) and executes Microsoft's standard WinPE deployment pipeline (`diskpart` + `dism /Apply-Image` + `dism /Add-Driver /ScratchDir:W:\Windows\Temp` + `bcdboot` + `bcdedit testsigning on`) hands-free on the device, it works cleanly even with stripped LTSC WinPE images and avoids premature reboots before driver/Test Mode handoff!

---

## Alternative Path B: Full Pre-Installed Offline VHDX (`deploy-fastboot`, Skips On-Device WinPE)

If you prefer to apply `install.wim` completely offline on your PC (requires ~35–40 GiB free space on an SSD), [`SAN_I_Tools`](https://github.com/ahsanihlwn/SAN_I_Tools) also provides `deploy-fastboot`. It uses Windows' built-in **`virtdisk.dll` `CreateVirtualDisk`** (works on Windows Home/Pro without Hyper-V) to create a native **`4096 B` (`4Kn`) / `512 B` Dynamic 28 GiB VHDX**, formats the Nested GPT, injects all drivers & Target-Only Test Mode, and streams a BAT-aware `.simg` with automatic first-boot `C:` extend:

```mermaid
flowchart TD
    A["1. Create Dynamic VHDX Offline (28 GiB virtual, 4 MiB on disk)<br/>Exact 4096 B (UFS 4Kn) or 512 B (eMMC) via built-in virtdisk.dll"] --> B["2. Deploy Windows Locally on PC (~2–3 min)<br/>Mount VHDX -> diskpart Nested GPT -> DISM /Apply-Image<br/>-> Inject Drivers -> Target-Only Test Mode -> SetupComplete.cmd"]
    B --> C["3. Convert VHDX BAT -> Android Sparse (.simg)<br/>0xED26FF3A emits CHUNK_TYPE_FILL(0) &amp; relocates Backup GPT to userdata end"]
    C --> D["4. High-Speed Fastboot Flash (~4–6 min)<br/>fastboot flash userdata + fastboot flash boot_a"]
    D --> E["5. First Boot into Windows 11 ARM64<br/>All drivers ready at OOBE + automatic C: extend to 100% of userdata"]
```

| Design Choice | Reason |
|---|---|
| **Exact `4096 B` (`4Kn`) logical sectors for UFS** | Windows `diskpart create vdisk` defaults to 512-byte logical sectors. For UFS devices, the VHDX **must** be created with `LogicalSectorSize = 4096` so the Nested GPT lands at byte offset `4096`. |
| **BAT-Aware Sparse (`CHUNK_TYPE_FILL(0)`) + Relocated Backup GPT** | `SAN_I_Tools` emits `CHUNK_TYPE_FILL(0)` for zero blocks inside allocated files (guaranteeing bit-exact PE/NTFS/Registry integrity) while skipping unallocated free space with `CHUNK_TYPE_DONT_CARE`, and relocates the Nested Backup GPT to match physical `userdata` size. |
| **All-In-One Offline Driver & Firmware Injection** | Every `[[driver]]` and `[[firmware_file]]` declared in `winpe_drivers.sancfg` is staged alongside target-only Test Mode certs (`Root` + `TrustedPublisher`) and `HVCI = 0`. |

### Step 1: Dry-Run & Verify Drivers / Plan
```powershell
cd SAN_I_Tools
.\san-tools.cmd --san-uefi ..\SAN_UEFI --device <vendor>/<codename> --drivers-dir C:\path\to\arm64-drivers `
    deploy-fastboot --iso D:\ISO\Win11_ARM64.iso --dry-run
```

### Step 2: Build Offline Image, Convert to `.simg` & Flash via Fastboot
Reboot your device into **LK Fastboot**, connect USB, and run from **Administrator PowerShell**:

```powershell
# Builds 28 GiB Dynamic 4Kn/512B VHDX -> diskpart Nested GPT -> DISM Apply + Drivers
# -> Target-Only Test Mode -> BAT-aware Android Sparse .simg -> Verifies -> Flashes userdata & boot_a
# NOTE: Must be run from an Elevated (Administrator) PowerShell window (required by DISM).
# Tip: Use --index 3 for Pro or --index 1 for Home (check editions with dism /Get-WimInfo).
.\san-tools.cmd --san-uefi ..\SAN_UEFI --device <vendor>/<codename> --drivers-dir C:\path\to\arm64-drivers `
    deploy-fastboot --iso D:\ISO\Win11_ARM64.iso --work-dir E:\SAN_I_Work --index 3 --flash --flash-boot
```

> [!TIP]
> Want to build and inspect the `.simg` offline first without flashing immediately? Omit `--flash --flash-boot`, then verify or convert images manually with the standalone subcommands:
> ```powershell
> # Convert an existing Fixed VHDX or raw image -> Android Sparse .simg
> .\san-tools.cmd raw-to-sparse win11_4kn.vhdx win11_userdata.simg --block-size 4096
>
> # Verify Android Sparse .simg header, chunks, and logical size
> .\san-tools.cmd verify-sparse win11_userdata.simg
> ```

On first boot into Windows 11 ARM64, the embedded first-boot script automatically extends `C:` to occupy 100% of your `userdata` partition!

---

## Under the Hood: Manual Equivalent (Step-by-Step Reference)

### 1. Create & Mount a Sector-Matched Fixed VHDX (Admin PowerShell)
- **On Windows Pro/Enterprise with Hyper-V enabled:**
  ```powershell
  # Use 4096 for UFS (4Kn), or 512 for eMMC!
  New-VHD -Path "D:\stage\win11_4kn.vhdx" -SizeBytes 28GB -Fixed -LogicalSectorSizeBytes 4096 -PhysicalSectorSizeBytes 4096
  Mount-DiskImage -ImagePath "D:\stage\win11_4kn.vhdx"
  ```
- **On Windows Home (without Hyper-V):** Windows' built-in `vhdmp.sys` still mounts `4Kn` Fixed VHDX natively via `Mount-DiskImage` — create the Fixed VHDX header with any `[MS-VHDX]`-compliant script (`LogicalSectorSize = 4096`, `LeaveBlocksAllocated = 1`), then mount it with `Mount-DiskImage`!

### 2. Partition, Apply Windows, Inject Drivers & Configure Test Mode
Follow the exact same Steps 3–5 from [Deploy Path 2: Virtual Disk (UMS)](deploy-virtual-disk-ums.md) against the mounted VHDX disk number (`S:` = 512 MiB FAT32 ESP, `16 MiB` MSR, `W:` = Windows NTFS).

### 3. Add Idempotent First-Boot `C:` Auto-Extend (`W:\Windows\Setup\Scripts\SetupComplete.cmd`)
Before dismounting the VHDX, create `W:\Windows\Setup\Scripts\SetupComplete.cmd` so Windows automatically expands `C:` to use 100% of `userdata` on first boot (and re-verifies your public test cert):

```bat
@echo off
if exist C:\Windows\SAN_I\firstboot.done goto :eof
for %%F in (C:\Windows\SAN_I\Certs\*.cer) do (
  certutil -addstore -f Root "%%F" >> C:\Windows\SAN_I\firstboot.log 2>&1
  certutil -addstore -f TrustedPublisher "%%F" >> C:\Windows\SAN_I\firstboot.log 2>&1
)
(
  echo select volume C
  echo extend
) > C:\Windows\SAN_I\extend_c.txt
diskpart /s C:\Windows\SAN_I\extend_c.txt >> C:\Windows\SAN_I\firstboot.log 2>&1
echo DONE > C:\Windows\SAN_I\firstboot.done
```

### 4. Dismount, Convert to Android Sparse (`.simg`) & Flash via Fastboot
Dismount the VHDX (`Dismount-DiskImage`), extract or convert its raw disk payload with `img2simg` (4096-byte block size), verify `userdata` capacity, and flash:

```bash
# Convert raw disk payload to Android Sparse (4096 B block size)
img2simg win11_4kn.raw win11_userdata.simg 4096

# Verify device & active slot in Fastboot
fastboot getvar product
fastboot getvar current-slot
fastboot getvar partition-size:userdata

# Flash ONLY userdata and boot_a (NEVER touch vendor_boot, super, or NV!)
fastboot flash userdata win11_userdata.simg
fastboot flash boot_a SAN_UEFI/out/<codename>/<rev>/boot-SAN-I-<codename>.img
fastboot reboot
```

> [!WARNING]
> **LK Fastboot Compatibility Check:** Some vendor LK fastboot implementations reject sparse writes exceeding 4 GiB or small `max-download-size` limits. If your board's LK fails mid-flash on `userdata`, use [Deploy Path 2: Virtual Disk (UMS)](deploy-virtual-disk-ums.md) instead — Linux USB Mass Storage has zero 4 GiB limit!

---

**Previous:** [← Nested GPT Storage Layout](storage-layout-nested-gpt.md) | **Next:** [Deploy Path 2: Virtual Disk (UMS) →](deploy-virtual-disk-ums.md)
