---
layout: home
title: SAN UEFI I — MediaTek ARM64 UEFI & Windows 11 ARM64 Guide
titleTemplate: false
description: SAN UEFI I (Generation I by RennsProject) — Open-source ARM64 UEFI firmware, modular ACPI, native ARM Mali-G57 DirectX driver, and Windows 11 ARM64 / Linux porting guide for MediaTek devices (Helio G99 / MT6789).

hero:
  name: "SAN UEFI I"
  text: "MediaTek ARM64 UEFI & Windows 11 ARM64 Guide"
  tagline: Open-source ARM64 UEFI firmware (SAN UEFI, Generation I — by RennsProject) for MediaTek tablets and phones, with declarative Device Trees, modular ACPI, native Mali-G57 DirectX graphics, and zero Windows kernel patching.
  image:
    light: /logo-light.png
    dark: /logo-dark.png
    alt: SAN UEFI I Logo
  actions:
    - theme: brand
      text: Get Started →
      link: /01-getting-started/what-is-san-i
    - theme: alt
      text: vs Renegade Project & WoA
      link: /01-getting-started/what-is-san-i#how-san-uefi-i-compares-to-renegade-project-and-other-arm64-uefi-projects
    - theme: alt
      text: Build a Device Tree
      link: /03-building-device-tree/device-tree-anatomy
---

## Naming & Platform Focus

> [!IMPORTANT]
> **What does "SAN UEFI I" mean?**
> **`SAN UEFI`** is the firmware platform name (created by **RennsProject**), and **`I`** (Roman numeral 1) is its generation/version — following the same convention as **AMI Aptio** (*Aptio IV*, *Aptio V*). **`SAN UEFI I`** is Generation 1 of SAN UEFI, dedicated specifically to **MediaTek ARM64 (`ARMv8-A`)** devices (`Preloader → TF-A → LK`).

| Target Platform | Status | Boot Chain | Relationship to Other WoA Projects |
|---|---|---|---|
| **MediaTek ARM64** *(ARMv8-A)* | **Supported** | Preloader → TF-A → LK (Fastboot) + BROM | Dedicated **MediaTek** counterpart to Qualcomm-focused Windows on ARM projects such as **Renegade Project** and **Surface Duo WoA / Project Mu** ([full comparison →](/01-getting-started/what-is-san-i#how-san-uefi-i-compares-to-renegade-project-and-other-arm64-uefi-projects)) |

## Officially Supported SoCs

| SoC | Architecture | Reference Tested Device | Common Sources | Guide |
|---|---|---|---|---|
| **MediaTek MT6789** *(Helio G99)* | `ARMv8-A` (`6× A55 + 2× A76`) | itel VistaTab 30 Pro *(minor adjustments may be needed on other MT6789 boards)* | [SAN_UEFI](https://github.com/ahsanihlwn/SAN_UEFI) · [MT6789_ACPI](https://github.com/ahsanihlwn/MT6789_ACPI) · [MT6789_Windows_Drivers](https://github.com/ahsanihlwn/MT6789_Windows_Drivers) · [mt6789-mali-winarm64](https://github.com/ahsanihlwn/mt6789-mali-winarm64) · [SAN_Device_Itel_P13001L](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L) | [MT6789 Docs →](/08-supported-socs/mt6789) |

## Official SAN UEFI I Repositories

| Repository | Purpose | Source |
|---|---|---|
| **`SAN_UEFI`** | Self-contained **SAN UEFI I** Firmware Core & Builder (`san.py`, `SanCorePkg`, `SanUiV2`, `Silicon/MediaTek`, `socs/`, `device/_template/`, + pinned `Common/edk2` submodule) — **one `--recurse-submodules` clone gives you the complete firmware build workspace** | [ahsanihlwn/SAN_UEFI](https://github.com/ahsanihlwn/SAN_UEFI) |
| **`SAN_Device_Itel_P13001L`** | Complete Reference Device Tree (`itel/p13001l`, MT6789) with `P13001LPkg/` & Git submodules under `vendor/` — one `--recurse-submodules` clone includes all 32 EFI modules, ACPI DXEs & Windows/WinPE drivers | [ahsanihlwn/SAN_Device_Itel_P13001L](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L) |
| **`SAN_I_Tools`** | PC Windows 11 ARM64 deployer for SAN UEFI I (Single-ISO Virtual Installer, Nested GPT `4Kn`/`512B`, Virtual Disk UMS, Fastboot Sparse `.simg`, Target-Only Test Mode, WinRE/Update & Tablet posture) | [ahsanihlwn/SAN_I_Tools](https://github.com/ahsanihlwn/SAN_I_Tools) |
| **`MT6789_ACPI`** | Common MediaTek MT6789 ARM64 ACPI source code (14 modules: `.asl` & EDK II DXE installers) | [ahsanihlwn/MT6789_ACPI](https://github.com/ahsanihlwn/MT6789_ACPI) |
| **`MT6789_Windows_Drivers`** | Common MediaTek MT6789 Windows 11 ARM64 driver sources (UFSHCI SSD, CPUFreq, Vcodec, Wi-Fi/BT, ISP6s, Modem, USB, PWM, LVTS) | [ahsanihlwn/MT6789_Windows_Drivers](https://github.com/ahsanihlwn/MT6789_Windows_Drivers) |
| **`mt6789-mali-winarm64`** | Dedicated native ARM Mali-G57 MC2 WDDM 2.9, Full Native Direct3D 9–12, OpenGL/GLES 3.2, OpenCL 3.0 & Vulkan 1.3 GPU driver | [ahsanihlwn/mt6789-mali-winarm64](https://github.com/ahsanihlwn/mt6789-mali-winarm64) |
