# What is RennsProject SAN I?

**RennsProject SAN I** is an OS-independent **ARM64 UEFI firmware platform** built on **TianoCore EDK II**, enabling standard UEFI booting, ACPI hardware description, SMBIOS tables, and modern OS deployment on ARM64 Android tablets and smartphones.

> [!IMPORTANT]
> **Currently Supported Silicon:** RennsProject SAN I currently supports **MediaTek ARM64 (`ARMv8-A`) SoCs ONLY** (devices using MediaTek Preloader + TF-A + LK). The Device Tree structure is common across MediaTek ARM64 devices (never tied to a single phone model), and other ARM64 SoC families are not supported yet.

---

## How `SAN_UEFI` Is Organized

When you work with `SAN_UEFI`, everything is split cleanly into three layers (the SAN I firmware core itself is provided as a **binary core**, while your board Device Tree, ACPI Tree, and OS drivers are fully editable):

| Layer | Where It Lives | Responsibility |
|---|---|---|
| **UEFI Firmware Core** *(Binary Core)* | `SAN_UEFI/core/` *(binary distribution)* | Prebuilt SAN I DXE/BDS core, Setup UI + Built-in UEFI Shell, SMBIOS, ACPI Loader, BootShim |
| **SoC & Board Device Tree** | `SAN_UEFI/socs/<soc>/` & `SAN_UEFI/device/<vendor>/<codename>/` | Your hardware contract: RAM map, GIC, Timer, Watchdog, Display/GOP, `boot.img` layout, EFI modules, and modular ACPI tables |
| **OS Function Drivers** | Separate OS driver packages (built or sourced per controller) | Windows ARM64 `.inf`/`.sys` or Linux `.ko` drivers that take over hardware **after** `ExitBootServices()` |

---

## Key Features

### 1. SAN I UEFI Setup Interface
Every `SAN_UEFI` build includes the **SAN I Setup UI** (alongside Boot Manager `Boot####` discovery, Reboot to Fastboot, built-in UEFI Shell access, and A/B NVRAM configuration):

| SAN I Setup UI (Main Screen) | ESC Exit Confirmation Modal |
|---|---|
| ![SAN I Setup UI](/screenshots/san_ui_v2_main.png) | ![ESC Exit Modal](/screenshots/san_ui_v2_exit_modal.png) |

### 2. Clean Board Identity via `board.sancfg`
Board metadata (`device_name`, `codename`, `manufacturer`, `soc`, and `maintainer`) is configured in the top-level `SAN_UEFI/board.sancfg` plus your Device Tree (`device/<vendor>/<codename>/board.sancfg`) and automatically populated into the Setup UI **Main/About** pages and **SMBIOS** tables.

### 3. Clear Pre-Boot vs OS Ownership Boundary
- **Before `ExitBootServices()` (`SAN_UEFI`):** Firmware initializes memory maps, GOP framebuffer, pre-boot storage discovery, console/input, and truthful ACPI/SMBIOS tables.
- **After `ExitBootServices()` (OS + Drivers):** The operating system owns the hardware. Firmware does **not** replace OS function drivers — storage, GPU, battery, touch, Wi-Fi, Bluetooth, audio, camera, and modem require dedicated OS drivers matching your device's real hardware controllers.

---

**Previous:** [← Home](../index.md) | **Next:** [Prerequisites →](prerequisites.md)
