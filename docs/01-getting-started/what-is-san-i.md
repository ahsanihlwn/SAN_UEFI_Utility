# What is RennsProject SAN I?

**RennsProject SAN I** is an OS-independent **ARM64 UEFI firmware platform** built on **TianoCore EDK II**, enabling standard UEFI booting, ACPI hardware description, SMBIOS tables, and modern OS deployment on ARM64 Android tablets and smartphones.

> [!IMPORTANT]
> **Currently Supported Silicon:** RennsProject SAN I currently supports **MediaTek ARM64 (`ARMv8-A`) SoCs ONLY** (devices using MediaTek Preloader + TF-A + LK). The Device Tree structure is common across MediaTek ARM64 devices (never tied to a single phone model), and other ARM64 SoC families are not supported yet.

---

## How `SAN_UEFI` Is Organized

When you clone `SAN_UEFI`, everything you need to bring up a board is split cleanly into three layers:

| Layer | Where It Lives | Responsibility |
|---|---|---|
| **UEFI Firmware Core** | `SAN_UEFI/core/` + `Common/edk2/` | EDK II DXE/BDS, Setup UI + Built-in Shell, SMBIOS, ACPI Loader, generic `BootShim` |
| **SoC & Board Device Tree** | `SAN_UEFI/socs/<soc>/` & `SAN_UEFI/device/<vendor>/<codename>/` | Your hardware contract: RAM map, GIC, Timer, Watchdog, Display/GOP, `boot.img` layout, EFI modules, and modular ACPI tables |
| **OS Function Drivers** | Separate OS driver packages (built or sourced per controller) | Windows ARM64 `.inf`/`.sys` or Linux `.ko` drivers that take over hardware **after** `ExitBootServices()` |

---

## Key Features

### 1. Graphical SAN I Setup UI & Built-in UEFI Shell
Every `SAN_UEFI` build includes **SAN I Setup UI (`SANIUI2.EFI`)**, providing:
- Anti-aliased graphical Setup BIOS with app-local Landscape/Portrait rotation (preserving the real physical GOP handed to operating systems).
- **Built-in UEFI Shell** (`120×37` dense mode and `80×25` standard fallback, mirrored to Serial/USB CDC console).
- **Boot Manager** (`Boot####` discovery & launch), **Reboot to Fastboot**, and A/B **NVRAM Settings**.
- **Main & About Pages** displaying `BIOS Vendor` (`RennsProject SAN I`), `Firmware` (`SAN I - <SOC>`), your `Board Name`, `Maintainer`, `CurrentEL`, and TianoCore / EDK II credits.

| SAN I Setup UI v2 (Main Screen) | ESC Exit Confirmation Modal |
|---|---|
| ![SAN I Setup UI v2](/screenshots/san_ui_v2_main.png) | ![ESC Exit Modal](/screenshots/san_ui_v2_exit_modal.png) |

### 2. Clean Board Identity via `board.sancfg`
Board metadata (`device_name`, `codename`, `manufacturer`, `soc`, and `maintainer`) is configured in the top-level `SAN_UEFI/board.sancfg` plus your Device Tree (`device/<vendor>/<codename>/board.sancfg`) and automatically populated into the Setup UI **Main/About** pages and **SMBIOS** tables.

### 3. Clear Pre-Boot vs OS Ownership Boundary
- **Before `ExitBootServices()` (`SAN_UEFI`):** Firmware initializes memory maps, GOP framebuffer, pre-boot storage discovery, console/input, and truthful ACPI/SMBIOS tables.
- **After `ExitBootServices()` (OS + Drivers):** The operating system owns the hardware. Firmware does **not** replace OS function drivers — storage, GPU, battery, touch, Wi-Fi, Bluetooth, audio, camera, and modem require dedicated OS drivers matching your device's real hardware controllers.

---

**Previous:** [← Home](../index.md) | **Next:** [Prerequisites →](prerequisites.md)
