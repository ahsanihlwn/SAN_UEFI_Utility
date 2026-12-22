---
layout: home

hero:
  name: "SAN UEFI Utility"
  text: "RennsProject SAN I Porting & Install Guide"
  tagline: Complete documentation for building a SAN_UEFI Device Tree, writing ACPI tables, and deploying Windows 11 or Linux ARM64 on MediaTek ARM64 devices.
  image:
    light: /logo-light.png
    dark: /logo-dark.png
    alt: RennsProject SAN I Logo
  actions:
    - theme: brand
      text: Get Started →
      link: /01-getting-started/what-is-san-i
    - theme: alt
      text: Prerequisites
      link: /01-getting-started/prerequisites
    - theme: alt
      text: Build a Device Tree
      link: /03-building-device-tree/device-tree-anatomy
---

## Platform Support Status

> [!IMPORTANT]
> **Currently Supported: MediaTek ARM64 (`ARMv8-A`) SoCs ONLY.**
> The Device Tree format and deployment tools are designed to work across MediaTek ARM64 boards rather than a single device model. Other ARM64 SoC families are not supported yet.

| SoC Family | Status | Boot Chain |
|---|---|---|
| **MediaTek ARM64** *(ARMv8-A)* | **Supported** | Preloader → TF-A → LK (Fastboot) + BROM |
| **Qualcomm Snapdragon** | **Not Supported Yet** | Planned future expansion |
| **Samsung Exynos / UNISOC / Others** | **Not Supported Yet** | Not implemented yet |

## Officially Supported SoCs

| SoC | Architecture | Reference Tested Device | Common Sources | Guide |
|---|---|---|---|---|
| **MediaTek MT6789** | `ARMv8-A` (`6× A55 + 2× A76`) | itel VistaTab 30 Pro *(minor adjustments may be needed on other boards)* | [MT6789_ACPI](https://github.com/ahsanihlwn/MT6789_ACPI) · [MT6789_Windows_Drivers](https://github.com/ahsanihlwn/MT6789_Windows_Drivers) · [mt6789-mali-winarm64](https://github.com/ahsanihlwn/mt6789-mali-winarm64) · [SAN_Device_Itel_P13001L](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L) | [MT6789 Docs →](/08-supported-socs/mt6789) |

## Official Companion Repositories

| Repository | Purpose | Source |
|---|---|---|
| **`SAN_I_Tools`** | PC Windows 11 ARM64 deployer (Nested GPT `4Kn`/`512B`, Virtual Disk UMS, Fastboot Sparse `.simg`, Target-Only Test Mode) | [ahsanihlwn/SAN_I_Tools](https://github.com/ahsanihlwn/SAN_I_Tools) |
| **`MT6789_ACPI`** | Common MediaTek MT6789 ARM64 ACPI source code (`.asl` & EDK II DXE installers) | [ahsanihlwn/MT6789_ACPI](https://github.com/ahsanihlwn/MT6789_ACPI) |
| **`MT6789_Windows_Drivers`** | Common MediaTek MT6789 Windows 11 ARM64 driver sources (UFSHCI, CPUFreq, Wi-Fi/BT, ISP6s, Modem, USB, PWM, LVTS) | [ahsanihlwn/MT6789_Windows_Drivers](https://github.com/ahsanihlwn/MT6789_Windows_Drivers) |
| **`mt6789-mali-winarm64`** | Dedicated native ARM Mali-G57 MC2 WDDM 2.9, Direct3D 10/11 & Vulkan 1.3 GPU driver | [ahsanihlwn/mt6789-mali-winarm64](https://github.com/ahsanihlwn/mt6789-mali-winarm64) |
