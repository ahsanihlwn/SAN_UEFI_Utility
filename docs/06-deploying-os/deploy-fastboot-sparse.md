# Deploy Path 2: High-Speed Fastboot Sparse (`.simg`)

What if your unlocked MediaTek device has **only stock LK Fastboot** — no Recovery UMS and no writable UFS driver in UEFI yet?

You can deploy Windows 11 ARM64 **offline into a compact local virtual disk on your PC**, convert it into an **Android Sparse Image (`.simg`)**, and flash it directly to `userdata` via **MediaTek LK Fastboot** at full USB High-Speed DMA (~25–35 MB/s)!

```mermaid
flowchart TD
    A["1. Create Fixed VHDX Offline (28 GiB)<br/>Exact 4096 B (UFS 4Kn) or 512 B (eMMC) logical sectors"] --> B["2. Deploy Windows Locally on PC (~1–2 min)<br/>Mount VHDX -> Nested GPT -> DISM /Apply-Image<br/>-> Inject Drivers -> Target-Only Test Mode -> SetupComplete.cmd"]
    B --> C["3. Convert Raw Payload -> Android Sparse (.simg)<br/>0xED26FF3A format skips all zero blocks (~7–9 GiB wire)"]
    C --> D["4. High-Speed Fastboot Flash (~3–4 min)<br/>fastboot flash userdata + fastboot flash boot_a"]
    D --> E["5. First Boot into Windows 11 ARM64<br/>SetupComplete.cmd auto-extends C: to fill 100% of userdata"]
```

---

## Why Stage a Compact 28 GiB Disk + First-Boot Auto-Extend?

| Design Choice | Reason |
|---|---|
| **Exact `4096 B` (`4Kn`) logical sectors for UFS** | Windows `diskpart create vdisk` defaults to 512-byte logical sectors. For UFS devices, the VHDX **must** be created with `LogicalSectorSize = 4096` (either via Hyper-V `New-VHD -LogicalSectorSizeBytes 4096` or a compliant `[MS-VHDX]` Fixed VHDX generator) so the Nested GPT lands at byte offset `4096`! |
| **Compact 28 GiB Staging Size** | Modern Windows 11 ARM64 ISOs (Build 26100/26300+, 7–8 GiB `install.wim`) expand to ~18–22 GiB on NTFS plus drivers. `SAN_I_Tools` defaults to a **28 GiB** Fixed VHDX (`--vhdx-gib 28`), while Android Sparse skips all unused blocks so only written data (~9–12 GiB) crosses USB, and `SetupComplete.cmd` expands `C:` to fill 100% of `userdata` on first boot. |
| **Android Sparse (`0xED26FF3A`)** | Empty/zero 4 KiB blocks are encoded as 12-byte `CHUNK_TYPE_DONT_CARE` records instead of raw zeros — cutting USB transfer size roughly in half! |

---

## Recommended Linear Workflow Using `SAN_I_Tools`

[ahsanihlwn/SAN_I_Tools](https://github.com/ahsanihlwn/SAN_I_Tools) includes a **pure-Python `[MS-VHDX]` Fixed VHDX generator (`4096 B` `4Kn` & `512 B`, zero Hyper-V required)** and a streaming **Android Sparse (`.simg`) encoder + verifier**, turning the entire offline staging and fastboot flash into 2 commands from **Administrator PowerShell**:

### Step 1: Dry-Run & Verify Drivers / Plan
```powershell
cd SAN_I_Tools
.\san-tools.cmd --san-uefi ..\SAN_UEFI --drivers-dir C:\path\to\arm64-drivers `
    deploy-fastboot --iso D:\ISO\Win11_ARM64.iso --dry-run
```

### Step 2: Build Offline Image, Convert to `.simg` & Flash via Fastboot
Reboot your device into **LK Fastboot**, connect USB, and run:

```powershell
# Builds 28 GiB 4Kn/512B VHDX -> DISM Apply + Drivers + Target-Only Test Mode
# -> Converts to Android Sparse .simg -> Verifies integrity -> Flashes userdata & boot_a
# NOTE: Must be run from an Elevated (Administrator) PowerShell window (required by DISM).
.\san-tools.cmd --san-uefi ..\SAN_UEFI --drivers-dir C:\path\to\arm64-drivers `
    deploy-fastboot --iso D:\ISO\Win11_ARM64.iso --flash --flash-boot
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
Follow the exact same Steps 3–5 from [Deploy Path 1: Virtual Disk (UMS)](deploy-virtual-disk-ums.md) against the mounted VHDX disk number (`S:` = 512 MiB FAT32 ESP, `16 MiB` MSR, `W:` = Windows NTFS).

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
> **LK Fastboot Compatibility Check:** Some vendor LK fastboot implementations reject sparse writes exceeding 4 GiB or small `max-download-size` limits. If your board's LK fails mid-flash on `userdata`, use [Deploy Path 1: Virtual Disk (UMS)](deploy-virtual-disk-ums.md) instead — Linux USB Mass Storage has zero 4 GiB limit!

---

**Previous:** [← Deploy Path 1: Virtual Disk (UMS)](deploy-virtual-disk-ums.md) | **Next:** [Test Mode & Offline Cert Trust →](test-mode-and-driver-signing.md)
