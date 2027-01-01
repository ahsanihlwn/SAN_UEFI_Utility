# Prerequisites

Before touching a bootloader or writing your first `.sancfg` file, make sure every requirement on this page is satisfied. Skipping prerequisites is the #1 cause of wasted debugging hours — and preventable bricks.

> [!CAUTION]
> **Never experiment on an irreplaceable daily-driver device without full verified backups and a tested hardware recovery path (Fastboot + MediaTek BROM/Preloader)!**

> [!IMPORTANT]
> **Platform Focus:** SAN UEFI I is dedicated exclusively to **MediaTek ARM64 (`ARMv8-A`)** devices using MediaTek Preloader → TF-A → LK.

---

## 1. Required Official Repositories & Materials

Gather these core repositories and assets up front — you will use them linearly across Chapters 3 through 6:

| Material / Repository | Purpose in This Guide | Download / Clone |
|---|---|---|
| **`SAN_UEFI`** *(Unified Firmware Core)* | Complete self-contained SAN UEFI I firmware core (`san.py`, `SanCorePkg`, `SanUiV2`, `Silicon/MediaTek`, `socs/`, `device/_template/`, + pinned `Common/edk2` submodule) | [GitHub](https://github.com/ahsanihlwn/SAN_UEFI) *(Chapters 3 & 5)* |
| **`SAN_Device_Itel_P13001L`** *(Complete Reference Device Tree)* | Live-verified Reference Device Tree (`itel/p13001l`, MT6789) with Git submodules under `vendor/` — **one `--recurse-submodules` clone pulls all MT6789 ACPI DXEs & Windows/WinPE drivers** | [GitHub](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L) · [ZIP](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L/archive/refs/heads/main.zip) *(Chapters 3 & 4)* |
| **`SAN_I_Tools`** *(Official PC Deployer)* | Formats `userdata` (Nested GPT `4Kn`/`512B`), builds Fixed VHDX (no Hyper-V) & Android Sparse `.simg`, deploys Windows 11 ARM64 via USB UMS or Fastboot, and automates Target-Only Test Mode | [GitHub](https://github.com/ahsanihlwn/SAN_I_Tools) · [ZIP](https://github.com/ahsanihlwn/SAN_I_Tools/archive/refs/heads/main.zip) *(Chapter 6)* |
| **`MT6789_ACPI`** *(Common SoC ACPI Source)* | Pure ACPI source code (14 modules: `.asl` + EDK II DXE installers) for **MediaTek MT6789** — included via submodule in `SAN_Device_Itel_P13001L/vendor/` | [GitHub](https://github.com/ahsanihlwn/MT6789_ACPI) · [ZIP](https://github.com/ahsanihlwn/MT6789_ACPI/archive/refs/heads/main.zip) · [MT6789 Guide](../08-supported-socs/mt6789.md) *(Chapter 4)* |
| **`MT6789_Windows_Drivers`** *(Common SoC Windows Drivers)* | Pure Windows 11 ARM64 driver sources (UFSHCI SSD, CPUFreq, LVTS, PWM, MUSB, Vcodec, Wi-Fi/BT, ISP6s, Modem, JpgEnc) for **MediaTek MT6789** — included via submodule in `SAN_Device_Itel_P13001L/vendor/` | [GitHub](https://github.com/ahsanihlwn/MT6789_Windows_Drivers) · [ZIP](https://github.com/ahsanihlwn/MT6789_Windows_Drivers/archive/refs/heads/main.zip) *(Chapter 4)* |
| **`mt6789-mali-winarm64`** *(MT6789 Mali-G57 GPU Driver)* | Dedicated native **ARM Mali-G57 MC2** WDDM 2.9, Full Native Direct3D 9/10/11 (D3D12 in progress), OpenGL/GLES 3.2, OpenCL 3.0 & Vulkan 1.3 driver — included via submodule in `SAN_Device_Itel_P13001L/vendor/` | [GitHub](https://github.com/ahsanihlwn/mt6789-mali-winarm64) · [ZIP](https://github.com/ahsanihlwn/mt6789-mali-winarm64/archive/refs/heads/main.zip) *(Chapter 4)* |
| **Windows 11 ARM64 `.iso`** *(or Linux ARM64)* | Official OS installation image (always mounted **Read-Only**) | Official Microsoft / UUP Dump *(Chapter 6)* |
| **Stock Device Firmware & DTB** | Ground-truth `boot.img`, `vendor_boot.img`, `/sys/firmware/fdt`, and kernel source for your board | Extracted from your device *(Chapter 2)* |

```bash
# 1. Clone unified SAN_UEFI (automatically pulls pinned Common/edk2; Silicon/MediaTek & core are included)
git clone --recurse-submodules --shallow-submodules https://github.com/ahsanihlwn/SAN_UEFI.git

# 2. Clone the reference Device Tree directly inside SAN_UEFI/device/ (automatically pulls all 3 common MT6789 repos under vendor/)
git clone --recurse-submodules https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L.git SAN_UEFI/device/itel/p13001l

# 3. Optional (for Windows 11 ARM64 OS deployment onto userdata)
git clone https://github.com/ahsanihlwn/SAN_I_Tools.git
```

---

## 2. Target Device Requirements (ARM64 Phone / Tablet)

| Component | Minimum Requirement | Notes |
|---|---|---|
| **CPU Architecture** | **ARM64 / AArch64** (`ARMv8-A` or newer) | 32-bit `ARMv7` devices are not supported |
| **Bootloader** | **Unlocked Bootloader** (`fastboot flashing unlock` / OEM unlock) | Required to boot or flash a custom `boot.img` |
| **RAM** | **4 GiB** min (Linux / WinPE), **6–8 GiB+** recommended for Windows 11 ARM64 | Windows 11 ARM64 runs comfortably at 6–8 GiB+ |
| **Internal Storage** | **64 GiB** min (128–256 GiB recommended) | Either **UFS** (`4096 B` logical sectors) or **eMMC** (`512 B` logical sectors) |
| **SoC Platform** | **MediaTek ARM64 (`ARMv8-A`)** | Dedicated to MediaTek ARM64 devices (Preloader → TF-A → LK) |
| **Unbrick Path** | Working **LK Fastboot** + MediaTek **BROM / Preloader** recovery (`mtkclient` / SP Flash Tool) | Your lifeline if a test `boot.img` fails to initialize display or keys |
| **USB Cable** | Reliable **data-rated USB cable** connected to a motherboard USB port | Cheap charge-only cables or unpowered hubs cause dropouts during Fastboot/UMS |

---

## 3. Host PC Requirements

### For Building `SAN_UEFI` Firmware
- **Linux or WSL2 Ubuntu 22.04 / 24.04** (required for full EDK II FV compilation and `boot.img` assembly):
  - `git`, `python3` (>= 3.11), `build-essential`, `uuid-dev`, `clang`, `llvm`, `lld`, `binutils-aarch64-linux-gnu`, `acpica-tools` (`iasl`), `device-tree-compiler` (`dtc`), and `qemu-system-aarch64` (for offline testing).
- **Windows Host** (optional for fast native Setup UI & BootShim builds):
  - **Python 3.11+**, **Visual Studio Build Tools (LLVM/Clang ARM64 + LLD)**, **Android Platform Tools (`adb` & `fastboot`)**.

### For Deploying Windows 11 ARM64
- **Windows 10 / 11 PC with Administrator privileges** (`dism.exe`, `bcdboot.exe`, `bcdedit.exe`, `diskpart.exe`, and built-in `vhdmp.sys` VHDX mounting — **Hyper-V is NOT required**).
- **Official Windows 11 ARM64 `.iso`** (obtained officially from Microsoft or UUP Dump; always mount your ISO **Read-Only** so the original image is never modified).
- **Windows Driver Kit (WDK) + Visual Studio** *(if you are writing or compiling custom ARM64 Windows drivers for your device's controllers)*.
- **Free Host Disk Space:** at least **25–30 GiB** for offline staging and image preparation.

---

## 4. Stock Assets to Gather First (New Board Porters)

If you are creating a **brand-new Device Tree** under `SAN_UEFI/device/<vendor>/<codename>/`, gather these assets **before** writing any config:

1. **Exact Stock Firmware Package** for your exact hardware model & revision (`boot.img`, `vendor_boot.img`, `dtbo.img`, and `lk.img` if available).
2. **Stock Runtime DTB / FDT** (extracted from `/sys/firmware/fdt` in Recovery/Android, or unpacked from `boot.img` / `vendor_boot.img`).
3. **GPL Kernel Source Code** (from the vendor's open-source release or upstream SoC tree) — essential for accurate MMIO register layouts, clock IDs, resets, and PHY sequences.
4. **Live Outer GPT Partition Table**, storage **logical sector size** (`4096 B` UFS vs `512 B` eMMC), and a complete list of protected identity/NV partitions.

> [!TIP]
> **Port incrementally — bring up one stage at a time instead of enabling every peripheral on day one:**

```mermaid
flowchart LR
    M1["Stage 1<br/>Display GOP + Setup UI + Shell"] --> M2["Stage 2<br/>Read-Only Storage &amp; GPT Discovery"]
    M2 --> M3["Stage 3<br/>Boot Linux / WinPE (CPU, GIC, SMP)"]
    M3 --> M4["Stage 4<br/>Full ACPI SSDTs &amp; OS Drivers"]
```

---

**Previous:** [← What is SAN UEFI I?](what-is-san-i.md) | **Next:** [Hardware Limitations →](hardware-limitations.md)
