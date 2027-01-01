---
title: What is SAN UEFI I? (MediaTek ARM64 UEFI vs Renegade Project & WoA)
description: Learn what SAN UEFI I (first generation, by RennsProject) is, how it is organized, and how it compares to Renegade Project, Surface Duo WoA, and generic edk2-mtk ports for running Windows 11 ARM64 or Linux on MediaTek devices.
---

# What is SAN UEFI I?

**SAN UEFI I** (developed by **RennsProject**) is an OS-independent **ARM64 UEFI firmware platform** built on **TianoCore EDK II**, designed to bring standard UEFI booting, truthful ACPI hardware description, SMBIOS tables, and modern operating systems (**Windows 11 ARM64** and **Linux ARM64**) to **MediaTek ARM64** Android tablets and smartphones.

> [!NOTE]
> **Naming & Versioning:**
> - **`SAN UEFI`** is the firmware platform name.
> - **`I`** is the firmware version (**first generation**).
> - Together, **`SAN UEFI I`** (first generation) refers to the initial generation of SAN UEFI by RennsProject. *(Repository and legacy technical identifiers such as `SAN_UEFI`, `SAN_UEFI_Utility`, `SAN_I_Tools`, and ACPI `_HID`s `SANI0001..SANI0063` remain unchanged for link and driver compatibility.)*

> [!IMPORTANT]
> **Platform Focus:** SAN UEFI I is dedicated exclusively to **MediaTek ARM64 (`ARMv8-A`)** SoCs (devices using MediaTek `Preloader → TF-A → LK`). Its Device Tree format and deployment tools are shared across MediaTek ARM64 boards rather than tied to a single phone or tablet model.

---

## Choose Your Reading Path

Not every reader needs to write a Device Tree or ACPI tables from scratch:

- **Path A — You already own a supported device (for example, itel VistaTab 30 Pro / `SAN_Device_Itel_P13001L`):**
  1. Read **Chapter 1** ([Prerequisites](prerequisites.md), [Hardware Limitations](hardware-limitations.md), and [Mandatory Backups & Safety](backup-and-safety.md)).
  2. Jump straight to **[Building & Test-Signing ARM64 Drivers](../04-acpi-and-drivers/windows-driver-architecture.md#building-test-signing-arm64-drivers-from-source)** (Chapter 4.3), **[Compiling `SAN_UEFI`](../05-building-and-testing/compiling-san-uefi.md)** (Chapter 5), and **[Deploy Path 1: Fastboot Sparse](../06-deploying-os/deploy-fastboot-sparse.md)** (Chapter 6).
- **Path B — You are porting a brand-new MediaTek ARM64 tablet or phone:**
  Follow **Chapters 1 → 2 → 3 → 4 → 5 → 6** in order to extract your stock DTB, author your `.sancfg` Device Tree & ACPI SSDTs, and bring up your board step by step.

---

## How `SAN_UEFI` Is Organized

The unified **[SAN_UEFI](https://github.com/ahsanihlwn/SAN_UEFI)** repository separates reusable firmware core code from board-specific hardware descriptions and OS drivers across three clean layers:

| Layer | Where It Lives | Responsibility |
|---|---|---|
| **UEFI Firmware Core & Silicon Base** | `SAN_UEFI/core/`, `SAN_UEFI/Silicon/MediaTek/`, `SAN_UEFI/Common/edk2/` | SAN UEFI I DXE/BDS core, Setup UI + Built-in UEFI Shell, SMBIOS, ACPI Loader, BootShim, MediaTek silicon packages, and pinned TianoCore EDK II |
| **SoC & Board Device Tree** | `SAN_UEFI/socs/<soc>/` & `SAN_UEFI/device/<vendor>/<codename>/` | Your board hardware contract (`board.sancfg`, `efi_modules.sancfg`, `MemoryMap.sancfg`): RAM map, GIC, Timer, Watchdog, Display/GOP, `boot.img` layout, and modular ACPI tables |
| **OS Function Drivers** | Separate OS driver repositories (e.g. `MT6789_Windows_Drivers`, `mt6789-mali-winarm64`, or board `Drivers/`) | Windows 11 ARM64 `.inf`/`.sys` or Linux `.ko` drivers that own the hardware **after** `ExitBootServices()` |

---

## Key Features

### 1. Built-in SAN UEFI I Setup Interface & UEFI Shell
Every `SAN_UEFI` build includes the graphical **SAN UEFI I Setup UI (`SANIUI2.EFI`)** — featuring Boot Manager (`Boot####`) discovery, Reboot to Fastboot, rotated landscape **Built-in UEFI Shell**, USB Agent mode, and persistent A/B NVRAM settings while keeping the physical GOP unmodified for OS loaders:

![SAN UEFI I Setup UI](/screenshots/san_ui_v2_main.png)

### 2. Declarative Device Trees (`.sancfg`)
Instead of duplicating sprawling EDK II `.dsc` and `.fdf` files for every phone or tablet, board metadata (`device_name`, `codename`, `manufacturer`, `soc`, `maintainer`), memory layout, display/GOP, SMBIOS chassis identity (e.g. `0x1E` Tablet), and LIFO module ordering are declared cleanly in `.sancfg` files and compiled by a single CLI (`san.py`).

### 3. Clear Pre-Boot vs OS Ownership Boundary (Zero Windows Kernel Patching)
- **Before `ExitBootServices()` (SAN UEFI I):** Firmware initializes memory maps, EL2 SMP handoff, GOP framebuffer, pre-boot storage discovery, console/input, and truthful ACPI/SMBIOS tables.
- **After `ExitBootServices()` (OS + Drivers):** The operating system owns the hardware natively via real ACPI resources and real OS drivers — **without modifying Windows executables on disk or in RAM**.

---

## How SAN UEFI I Compares to Renegade Project and Other ARM64 UEFI Projects

If you are searching for **Windows 11 ARM on MediaTek** (such as **MediaTek MT6789 / Helio G99** tablets and phones) and wondering how **SAN UEFI I** differs from **Renegade Project**, **Surface Duo WoA / Project Mu**, or earlier **`edk2-mtk`** forks, the table below summarizes the real architectural differences honestly:

| Dimension | **SAN UEFI I** (`RennsProject`) | **Renegade Project** (`edk2-msm` / `edk2-sdm845`) | **Surface Duo WoA / Project Mu** (`Mu-Qcom`) | **Generic `edk2-mtk` Forks** |
|---|---|---|---|---|
| **Target SoC Family** | **MediaTek ARM64** (`ARMv8-A`: MT6789 / Helio G99, expandable to other MediaTek SoCs) | **Qualcomm Snapdragon** (SDM845, SM8150, SM8250, etc.) | **Qualcomm Snapdragon** (Surface Duo, Lumia, Snapdragon WoA devices) | **MediaTek ARM64** (experimental per-device forks) |
| **Factory Boot Chain** | MediaTek `Preloader → TF-A → LK` (+ BROM recovery) | Qualcomm `XBL → ABL` | Qualcomm `XBL → ABL` | MediaTek `Preloader → TF-A → LK` |
| **Device Tree & Build System** | Declarative `.sancfg` Device Trees (`SAN_UEFI` core + `SAN_Device_*` + `san.py` auto DSC/FDF codegen & PE/ACPI/boot.img audits) | Per-device EDK II `.dsc`/`.fdf` platform packages | Project Mu platform packages & Python Stuart build | Manual per-device EDK II `.dsc`/`.fdf` edits |
| **BIOS Setup UI** | Built-in **SAN UEFI I Setup UI** (landscape 2D UI + built-in UEFI Shell + A/B NVRAM + USB Agent) | Standard TianoCore `UiApp` / SimpleBootMenu | Project Mu FrontPage / `UiApp` | Standard TianoCore `UiApp` or Shell-only |
| **Windows Kernel Integrity** | **Zero Windows kernel patching** (EL2 No-GZ LK SMP + authentic ACPI/SMBIOS + real drivers) | Official Qualcomm WoA drivers on supported SoCs; some ports use `KernelErrataPatcher` for errata/boot workarounds | Clean Project Mu + Qualcomm WoA drivers | Typically UEFI Shell / Linux only; rarely full Windows boot |
| **GPU & OS Driver Stack** | Open-source **MT6789 Windows 11 ARM64 drivers** + **full native ARM Mali-G57 MC2 WDDM 2.9** (Direct3D 9/10/11 working, D3D12 in progress; OpenGL/GLES 3.2, OpenCL 3.0, Vulkan 1.3 — non-DXVK) + Modern Standby `S0ix` | Qualcomm Adreno & SoC drivers derived from Qualcomm Windows-on-ARM / OEM BSPs | Qualcomm Adreno & Microsoft/OEM Windows ARM64 drivers | No complete Windows 11 ARM64 driver stack |
| **OS Deployment Tooling** | **`SAN_I_Tools`**: Bounded **Nested GPT** inside `userdata` (protects Android Outer GPT & IMEI/NV), pure-Python Fixed VHDX (no Hyper-V), Fastboot Sparse `.simg`, USB UMS, Target-Only Test Mode | Manual `diskpart`/repartitioning of physical UFS GPT or community installers (e.g. WoA Deployer) | WoA Device Manager / Surface Duo installers | Manual disk/partition setup |
| **Driver Signing / Current Limits** | Community drivers are **test-signed** (Target-Only Test Mode required); non-MT6789 MediaTek SoCs require porting | Mix of Microsoft/Qualcomm signed drivers + unsigned/test-signed community drivers depending on board | Mostly WHQL/Qualcomm signed on Surface Duo | Experimental bring-up stage |

### Which Project Should You Use?

- **Own a Qualcomm Snapdragon phone or tablet** (Poco F1, OnePlus 6T, Xiaomi Pad 5, Surface Duo, etc.)? Use **[Renegade Project](https://renegade-project.tech/)** or **Surface Duo WoA / Project Mu** — their pioneer ecosystem is built specifically for Qualcomm Snapdragon hardware and Adreno GPUs.
- **Own a MediaTek ARM64 tablet or phone** (such as a **MediaTek MT6789 / Helio G99** device like the **itel VistaTab 30 Pro**, or want to port another MediaTek `ARMv8-A` board to **Windows 11 ARM64** or **Linux ARM64**)? **SAN UEFI I** is purpose-built for MediaTek's boot chain, GIC/Timer/UFSHCI/Mali hardware, and safe `userdata`-bounded deployment.

> [!TIP]
> **Credits & Upstream Attribution:** SAN UEFI I was built starting from **[linux-mediatek/edk2-mtk](https://github.com/linux-mediatek/edk2-mtk)** on top of **[TianoCore EDK II](https://github.com/tianocore/edk2)**, and draws architectural inspiration from the wider ARM64 UEFI community (including **Renegade Project** and **Surface Duo WoA / Project Mu**) while implementing a clean, MediaTek-native architecture with zero Windows binary patching.

---

**Previous:** [← Home](../index.md) | **Next:** [Prerequisites →](prerequisites.md)
