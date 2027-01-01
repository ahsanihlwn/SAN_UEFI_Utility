# Glossary

A concise reference of technical terms used throughout **SAN UEFI I** firmware porting and OS deployment.

---

| Term | Definition |
|---|---|
| **`4Kn` (`4096 B` Logical Sector)** | Storage geometry used by modern **UFS** chips where each Logical Block Address (LBA) is 4096 bytes. Primary GPT sits at byte `4096`, unlike 512-byte eMMC. |
| **ACPI / ASL / AML** | **Advanced Configuration and Power Interface** — hardware description tables required by Windows ARM64. Authored in human-readable **ASL** (`.asl`), compiled by `iasl` into binary **AML** (`.aml`). |
| **Android Sparse Image (`.simg`)** | Compressed raw block format (`0xED26FF3A`) understood natively by Android `fastboot` that skips zero blocks (`CHUNK_TYPE_DONT_CARE`) for high-speed flashing. |
| **BCD** | **Boot Configuration Data** (`ESP:\EFI\Microsoft\Boot\BCD`) — Windows' boot menu & policy database (where `testsigning on` is set for target Windows). |
| **BDS** | **Boot Device Selection** — the EDK II phase (`SanBootManagerLib`) that connects consoles, shows the splash screen, checks hotkeys/USB Agent, and launches the SAN UEFI I Setup UI or an OS loader. |
| **BootShim** | Tiny ARM64 assembly stub prepended to `UEFI.fd` carrying a 64-byte ARM64 Linux Image (`ARMd`) header so MediaTek LK loads and jumps to UEFI. |
| **DISM** | **Deployment Image Servicing and Management** (`dism.exe`) — official Windows utility used to apply `install.wim`/`install.esd` and inject offline ARM64 drivers. |
| **DTB / DTS / FDT** | **Device Tree Blob / Source / Flattened Device Tree** — Linux/Android hardware description format passed by Stage-2 bootloaders; the primary evidence source for extracting your board's hardware contract. |
| **DXE** | **Driver Execution Environment** — the core EDK II phase where UEFI drivers (GIC, Timer, GOP, ACPI, SMBIOS, Storage, USB) execute and install protocols. |
| **EL1 / EL2 / EL3** | ARM64 **Exception Levels**: `EL0` = user apps, `EL1` = OS kernel, `EL2` = Hypervisor (ideal UEFI/Windows entry for clean SMP), `EL3` = Secure Monitor (TF-A / TrustZone). |
| **ESP** | **EFI System Partition** — FAT32 partition (`C12A7328-F81F-11D2-BA4B-00A0C93EC93B`) storing UEFI OS bootloaders (`bootmgfw.efi`, `grubaa64.efi`) and SAN UEFI I NVRAM. |
| **FD / FV** | **Firmware Device / Firmware Volume** — EDK II flash image layout (`UEFI.fd` containing `FVMAIN_COMPACT` and `FVMAIN`). |
| **GIC (`GICD`/`GICR`/`GICC`)** | **ARM Generic Interrupt Controller** — hardware interrupt router; GICv3 uses Distributor (`GICD`) + Redistributor (`GICR`), GICv2 uses `GICD` + CPU Interface (`GICC`). |
| **GOP** | **Graphics Output Protocol** (`EFI_GRAPHICS_OUTPUT_PROTOCOL`) — standard UEFI framebuffer interface handed to OS loaders. |
| **GSIV** | **Global System Interrupt Vector** — ACPI interrupt numbering on ARM64: DTB `GIC_SPI N` = `N + 32`, DTB `GIC_PPI N` = `N + 16`. |
| **HVCI** | **Hypervisor-Enforced Code Integrity** (Windows "Memory Integrity") — security feature that must be disabled on the target OS when running test-signed community drivers. |
| **LIFO (`ReadyToBoot`)** | **Last-In, First-Out** — the reverse dispatch order in which EDK II invokes `EfiCreateEventReadyToBootEx` callbacks. |
| **LK (Little Kernel)** | MediaTek's Stage-2 factory bootloader providing Fastboot, display splash, FDT patching, and loading `boot.img`. |
| **Nested GPT** | A complete Protective MBR + Primary/Backup GPT stored strictly inside Android's `userdata` partition so the physical Outer GPT and NV/IMEI partitions stay 100% untouched. |
| **PrePi** | Lightweight ARM64 SEC/PEI phase in EDK II that initializes the MMU, caches, memory HOBs, and decompresses `FVMAIN` before jumping to `DxeCore`. |
| **PSCI** | **Power State Coordination Interface** — standard ARM64 firmware ABI (`SMC`/`HVC`) used by Windows & Linux to wake secondary CPUs (`CPU_ON`), reboot, and power off. |
| **SAN UEFI / SAN UEFI I** | **`SAN UEFI`** is the MediaTek ARM64 UEFI firmware platform created by **RennsProject**; **`I`** is its Roman-numeral generation/version (analogous to AMI Aptio IV / Aptio V). **`SAN UEFI I`** = Generation 1. |
| **SAN UEFI I Setup UI (`SANIUI2.EFI`)** | Built-in graphical UEFI BIOS Setup + UEFI Shell + Boot Manager application shipped in `SAN_UEFI`. |
| **SMBIOS** | **System Management BIOS** — Type 0 (BIOS Vendor `"RennsProject SAN I"`), Type 1 (`ProductName`, `Maintainer`), Type 2 (Baseboard), and Type 3 (Chassis / Form Factor, e.g. `0x1E` Tablet) identity tables read by OSes. |
| **UMS (Virtual Disk)** | **USB Mass Storage** — high-speed USB Bulk-Only Transport exposing ONLY the bounded `userdata` window to a host PC as a virtual flash drive. |
| **VHDX** | Microsoft Virtual Hard Disk v2 format natively mountable on every Windows 10/11 PC via `vhdmp.sys` (without Hyper-V) and supporting true `4Kn` (`4096 B`) logical sectors. |

---

**Previous:** [← Troubleshooting Windows BSODs](troubleshooting-windows-bsod.md) | **Next:** [Device Tree Release Checklist →](porting-checklist.md)
