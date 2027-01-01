# Nested GPT Storage Layout (`userdata`)

How do you install a full UEFI operating system (Windows 11 ARM64 or Linux) onto an Android device whose `userdata` partition has **never been formatted for GPT/NTFS**, **without** risking bricking your factory Outer GPT, Android `super`, or IMEI/NV partitions?

**Use a Bounded Nested GPT strictly inside `userdata`!**

---

## How Nested GPT Keeps Your Device Safe

```mermaid
flowchart TD
    subgraph OUTER["Physical Storage (UFS LUN / eMMC) — Outer GPT Untouched (0 Bytes Modified)"]
        direction LR
        P1["Outer GPT"] --- P2["NV / IMEI / persist"] --- P3["preloader / lk / tee"] --- P4["boot_a / boot_b"] --- P5["super (Android)"] --- P6["userdata<br/>(Bounded Virtual Disk)"]
    end

    subgraph INNER["Nested GPT Strictly Inside userdata (Virtual LBA 0 = First Physical LBA of userdata)"]
        direction LR
        N1["PMBR<br/>LBA 0"] --- N2["Primary GPT<br/>LBA 1"] --- N3["SAN_ESP<br/>512 MiB FAT32"] --- N4["MSR<br/>16 MiB"] --- N5["SAN_Windows<br/>NTFS (C:)"] --- N6["SAN_Data<br/>Optional NTFS"] --- N7["Backup GPT<br/>Last LBA"]
    end

    P6 ==> INNER
```

### Why Nested GPT Beats Repartitioning the Outer GPT
1. **Zero Outer GPT Risk:** `nvram`, `nvdata`, `proinfo`, `persist`, `protect1/2`, `super`, `lk`, and `vendor_boot` sit physically outside the window — neither UEFI nor the OS storage driver can modify them.
2. **Instant Rollback to Android:** Want stock Android back? Simply flash your backed-up `stock_boot.img` to `boot_a` and run `fastboot -w`. Zero complex `parted` rescue scripts required.
3. **Flexible Internal Partitions:** Inside `userdata`, you can create a clean `ESP` (512 MiB FAT32) + `MSR` (16 MiB) + `Windows (C:)` NTFS — or split it further into **`Windows (C:)` + `Data (D:)`** (or **Windows + Linux** dual-boot).

---

## Standard Nested GPT Partition Specification

| Partition | Size | Filesystem | GPT Type GUID | Purpose |
|---|---|---|---|---|
| **Protective MBR** | LBA `0` | Raw (`0xEE`) | — | Tells firmware & Windows this volume uses GPT |
| **`SAN_ESP`** | `512 MiB` | **FAT32** | `C12A7328-F81F-11D2-BA4B-00A0C93EC93B` | UEFI Bootloaders (`\EFI\Microsoft\Boot\bootmgfw.efi`, GRUB, SAN UEFI I NVRAM) |
| **`MSR`** | `16 MiB` | None (Raw) | `E3C9E316-0B5C-4DB8-817D-F92DF00215AE` | Microsoft Reserved Partition (required by Windows GPT layout) |
| **`SAN_Windows`** | Remaining space *(or split)* | **NTFS** | `EBD0A0A2-B9E5-4433-87C0-68B6B72699C7` | Primary Windows 11 ARM64 `C:` system volume |
| **`SAN_Data`** *(optional)* | User-defined | **NTFS / ext4** | `EBD0A0A2-B9E5-4433-87C0-68B6B72699C7` | Optional secondary user data or Linux root volume |

---

## CRITICAL: Matching Logical Sector Size (`4096 B` UFS vs `512 B` eMMC)

| Storage Type | Logical Sector Size | Primary GPT Header Offset | `board.sancfg` Setting |
|---|---|---|---|
| **UFS (`4Kn`)** | **`4096` bytes** | Byte `4096` (`0x1000`, LBA 1) | `storage.sector_bytes = 4096` |
| **eMMC** | **`512` bytes** | Byte `512` (`0x200`, LBA 1) | `storage.sector_bytes = 512` |

> [!CAUTION]
> **Always verify your device's true logical sector size (`cat /sys/block/sda/queue/logical_block_size` in Recovery) before creating a Nested GPT image!** Writing a `512 B` GPT table onto a `4096 B` UFS partition places `EFI PART` at byte `512` instead of byte `4096`, making the disk completely unreadable to UEFI `PartitionDxe` and Windows!

---

## Preparing `SAN_I_Tools` (Official PC Deployer)

You do **not** have to calculate GPT LBAs, build `4Kn` VHDX headers, encode Android Sparse images, or configure offline Test Mode by hand — the official **`SAN_I_Tools`** repository automates every step with built-in partition and host-disk safety guards:

- **Repository:** [github.com/ahsanihlwn/SAN_I_Tools](https://github.com/ahsanihlwn/SAN_I_Tools) ([Download `.zip`](https://github.com/ahsanihlwn/SAN_I_Tools/archive/refs/heads/main.zip))

```powershell
# 1. Clone SAN_I_Tools next to your SAN_UEFI checkout
git clone https://github.com/ahsanihlwn/SAN_I_Tools.git
cd SAN_I_Tools

# 2. Verify active board config, logical sector size (4096 B UFS vs 512 B eMMC), and drivers
.\san-tools.cmd --san-uefi ..\SAN_UEFI --device <vendor>/<codename> --drivers-dir C:\path\to\arm64-drivers info

# 3. Preview and CRC32-verify the exact Nested GPT layout before touching any disk
.\san-tools.cmd --san-uefi ..\SAN_UEFI --device <vendor>/<codename> plan-gpt --disk-gib 128

# Optional: preview a split C: (Windows) + D: (64 GiB Data) layout
.\san-tools.cmd --san-uefi ..\SAN_UEFI --device <vendor>/<codename> plan-gpt --disk-gib 128 --data-gib 64
```

---

## Choosing Your High-Speed USB Deployment Path

Both methods below work from an **unformatted Android `userdata`**, require **zero WinPE**, and need **zero physical USB flash drive**:

| Transport | Typical USB Speed | Best For | Read Next |
|---|---|---|---|
| **Path 1 (Recommended): Fastboot Sparse (`.simg`)** | **25–35 MB/s** (MediaTek LK Fastboot DMA) | Unlocked devices with **stock LK Fastboot** (no custom recovery, no SELinux workarounds, works with `deploy-installer` or `deploy-fastboot`) | [Deploy via Fastboot Sparse →](deploy-fastboot-sparse.md) |
| **Path 2 (Alternative): Virtual Disk / UMS** | **30–40 MB/s** (USB 2.0 HS) / **200+ MB/s** (USB 3.0) | Devices with permissive/custom Android Recovery `configfs` (or UEFI UMS); supports immediate full-disk `C:` + `D:` split | [Deploy via Virtual Disk (UMS) →](deploy-virtual-disk-ums.md) |

---

**Previous:** [← First Boot & Serial/USB Debug](../05-building-and-testing/first-boot-and-serial-debug.md) | **Next:** [Deploy Path 1: Fastboot Sparse (`.simg`) →](deploy-fastboot-sparse.md)
