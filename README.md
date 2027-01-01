# SAN UEFI I — Official Porting, ACPI & Windows 11 ARM64 Documentation

Official documentation for **SAN UEFI I** (first generation, by **RennsProject**): building a **MediaTek ARM64 Device Tree** in **`SAN_UEFI`**, writing **ARM64 ACPI tables**, compiling **Windows 11 ARM64 drivers** (including full native **ARM Mali-G57 MC2** DirectX graphics), and deploying **Windows 11 ARM64** or **Linux ARM64** onto MediaTek ARM64 Android devices.

- **Live Documentation Website:** [https://ahsanihlwn.github.io/SAN_UEFI_Utility/](https://ahsanihlwn.github.io/SAN_UEFI_Utility/)
- **Unified UEFI Firmware Core & Builder (`SAN_UEFI`):** [https://github.com/ahsanihlwn/SAN_UEFI](https://github.com/ahsanihlwn/SAN_UEFI) *(clone with `--recurse-submodules` — includes pinned `Common/edk2`, `Silicon/MediaTek`, `SanCorePkg`, `SanUiV2`, `san.py` & `device/_template/`)*
- **Reference Device Tree + Submodules (`SAN_Device_Itel_P13001L`):** [https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L) *(clone with `--recurse-submodules` into `SAN_UEFI/device/itel/p13001l`)*
- **Official PC Deployment Toolkit (`SAN_I_Tools`):** [https://github.com/ahsanihlwn/SAN_I_Tools](https://github.com/ahsanihlwn/SAN_I_Tools)
- **Common MT6789 ACPI Source Repository (`MT6789_ACPI`):** [https://github.com/ahsanihlwn/MT6789_ACPI](https://github.com/ahsanihlwn/MT6789_ACPI)
- **Common MT6789 Windows 11 ARM64 Driver Sources (`MT6789_Windows_Drivers`):** [https://github.com/ahsanihlwn/MT6789_Windows_Drivers](https://github.com/ahsanihlwn/MT6789_Windows_Drivers)
- **Dedicated ARM Mali-G57 MC2 GPU Driver (`mt6789-mali-winarm64`):** [https://github.com/ahsanihlwn/mt6789-mali-winarm64](https://github.com/ahsanihlwn/mt6789-mali-winarm64)

> [!IMPORTANT]
> **Platform Focus & Naming:** **`SAN UEFI`** is the firmware platform name and **`I`** denotes its version (**SAN UEFI I** — first generation). It is dedicated exclusively to **MediaTek ARM64 (`ARMv8-A`)** SoCs (`Preloader → TF-A → LK`) — serving as a MediaTek-native counterpart to Qualcomm-focused Windows on ARM projects such as **Renegade Project** and **Surface Duo WoA / Project Mu**.

| Target Platform | Status | Boot Chain & Scope |
|---|---|---|
| **MediaTek ARM64 (`ARMv8-A`)** | **Supported** | Preloader → TF-A → LK (Fastboot) + BROM · Common `SAN_UEFI` Device Tree, ACPI & OS Deployment |

---

## Documentation Map

### Section 1 — Getting Started
1. [What is SAN UEFI I? (vs Renegade Project & WoA)](docs/01-getting-started/what-is-san-i.md)
2. [Prerequisites](docs/01-getting-started/prerequisites.md)
3. [Hardware Limitations & Architectural Honesty](docs/01-getting-started/hardware-limitations.md)
4. [Mandatory Backups & Anti-Brick Safety](docs/01-getting-started/backup-and-safety.md)

### Section 2 — Gathering Hardware Info
5. [Extracting Stock Firmware & DTB](docs/02-gathering-hardware-info/extracting-stock-firmware.md)
6. [Reading the DTB & Memory Map](docs/02-gathering-hardware-info/reading-dtb-and-memory-map.md)
7. [Identifying Real Hardware Controllers](docs/02-gathering-hardware-info/identifying-controllers.md)
8. [Boot Chain, EL2 & Multi-Core SMP](docs/02-gathering-hardware-info/boot-chain-el2-and-smp.md)

### Section 3 — Building Your Own Device Tree
9. [Anatomy of a `SAN_UEFI` Device Tree](docs/03-building-device-tree/device-tree-anatomy.md)
10. [Configuring `board.sancfg`](docs/03-building-device-tree/configuring-board-sancfg.md)
11. [Creating a Reusable SoC Profile (`soc.sancfg`)](docs/03-building-device-tree/creating-soc-profile.md)
12. [Writing the Memory Map (`MemoryMap.sancfg`)](docs/03-building-device-tree/memory-map-guide.md)
13. [Display, Framebuffer & GOP](docs/03-building-device-tree/display-and-gop-guide.md)
14. [BootShim & Android `boot.img` Packaging](docs/03-building-device-tree/bootshim-and-bootimg.md)
15. [EFI Module Manifest & LIFO Ordering (`efi_modules.sancfg`)](docs/03-building-device-tree/efi-modules-and-lifo.md)

### Section 4 — ACPI Tables & Windows ARM64 Driver Architecture
16. [ARM64 ACPI Fundamentals](docs/04-acpi-and-drivers/acpi-fundamentals.md)
17. [Writing Modular SSDTs & AML Audits](docs/04-acpi-and-drivers/writing-modular-ssdt.md)
18. [Windows ARM64 Driver Architecture & Subsystem Porting](docs/04-acpi-and-drivers/windows-driver-architecture.md)
19. [Packaging, Signing & Declaring Drivers (`winpe_drivers.sancfg`)](docs/04-acpi-and-drivers/winpe-driver-manifest.md)
20. [UEFI Secure Boot & TPM 2.0 (`fTPM`)](docs/04-acpi-and-drivers/secure-boot-and-tpm2.md)

### Section 5 — Building, Auditing & First Boot
21. [Build Environment Setup](docs/05-building-and-testing/build-environment-setup.md)
22. [Compiling `SAN_UEFI`](docs/05-building-and-testing/compiling-san-uefi.md)
23. [Offline Audits & QEMU AAVMF Testing](docs/05-building-and-testing/offline-audits-and-qemu.md)
24. [First Boot on Hardware & Serial/USB Debugging](docs/05-building-and-testing/first-boot-and-serial-debug.md)

### Section 6 — Deploying Windows 11 ARM64 & Linux
25. [Nested GPT Storage Layout (`userdata`)](docs/06-deploying-os/storage-layout-nested-gpt.md)
26. [Deploy Path 1 (Recommended): High-Speed Fastboot Sparse (`.simg`)](docs/06-deploying-os/deploy-fastboot-sparse.md)
27. [Deploy Path 2 (Alternative): High-Speed Virtual Disk / UMS](docs/06-deploying-os/deploy-virtual-disk-ums.md)
28. [Windows 11 ARM64 Test Mode & Offline Certificate Trust](docs/06-deploying-os/test-mode-and-driver-signing.md)
29. [Booting Linux ARM64 & Other Operating Systems](docs/06-deploying-os/booting-linux-and-other-os.md)

### Section 7 — Troubleshooting & Reference
30. [Troubleshooting Boot & Firmware](docs/07-troubleshooting-and-reference/troubleshooting-boot.md)
31. [Troubleshooting Storage & USB](docs/07-troubleshooting-and-reference/troubleshooting-storage-usb.md)
32. [Troubleshooting Windows ARM64 BSODs](docs/07-troubleshooting-and-reference/troubleshooting-windows-bsod.md)
33. [Glossary](docs/07-troubleshooting-and-reference/glossary.md)
34. [Device Tree Release Checklist](docs/07-troubleshooting-and-reference/porting-checklist.md)

### Section 8 — Officially Supported SoCs
35. [MediaTek MT6789](docs/08-supported-socs/mt6789.md) — Common ACPI source code: [ahsanihlwn/MT6789_ACPI](https://github.com/ahsanihlwn/MT6789_ACPI)

---

## Previewing Locally

```bash
npm install
npm run docs:dev
```
Open `http://localhost:5173`. Production static bundle: `npm run docs:build`.

---

## Credits & Upstream Attribution

- **[linux-mediatek/edk2-mtk](https://github.com/linux-mediatek/edk2-mtk)** — SAN UEFI I's MediaTek ARM64 EDK II silicon foundation and initial port were originally built starting from `linux-mediatek/edk2-mtk`.
- **[TianoCore EDK II](https://github.com/tianocore/edk2)** — Upstream UEFI/PI reference implementation.
- **ARM64 UEFI / Windows-on-ARM Community** — Architectural lessons and ecosystem work from projects such as **Renegade Project** and **Surface Duo WoA / Project Mu**.
