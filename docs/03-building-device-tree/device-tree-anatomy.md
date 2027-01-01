# Anatomy of a `SAN_UEFI` Device Tree

`SAN_UEFI` separates the reusable firmware core from board-specific hardware configuration, controlled by a single top-level **`board.sancfg`** file:

```tree
SAN_UEFI/
├── board.sancfg                      # Top-level active board selector (device_tree, device_name, maintainer)
├── san.py                            # Unified CLI builder (info, validate, build-ui, build-shim, build-uefi, release)
│
├── core/                             # Reusable SAN UEFI I firmware core (do not duplicate per board)
│   ├── BootShim/                     # BootShimCommon.S (ARM64 Linux Image header -> FD relocation)
│   ├── SanUiV2/                      # SAN UEFI I Setup UI (SANIUI2.EFI + built-in Shell + A/B NVRAM)
│   └── SanCorePkg/                   # SanSmbiosDxe, SanBootManagerLib, SanAcpiLoaderDxe, PrePi, Splash
│
├── socs/                             # Reusable MediaTek SoC profiles
│   └── <soc_id>/
│       └── soc.sancfg                # GIC, Arch Timer, TOPRGU Watchdog, CPU topology
│
└── device/                           # Board-specific EFI Device Trees
    ├── _template/
    │   └── board_sample/             # Starter template — copy this folder for any new board
    └── <vendor>/
        └── <codename>/               # Your board tree (e.g., device/<vendor>/<codename>/)
            ├── board.sancfg          # Board hardware contract (memory, display, boot.img, UI, storage)
            ├── efi_modules.sancfg    # Declarative DXE, ACPI SSDT, UEFI App & Freeform manifest + LIFO order
            ├── winpe_drivers.sancfg  # Optional Windows driver pack manifest (for WinPE/OS injection)
            ├── MemoryMap/
            │   └── MemoryMap.sancfg  # RAM & MMIO region table (required for static_table mode)
            ├── Acpi/                 # Optional board-specific modular .asl / .aml tables
            └── README.md             # Port notes, DTB provenance, and hardware status
```

---

## Files Inside `device/<vendor>/<codename>/`

| File / Folder | Required? | Role |
|---|---|---|
| `board.sancfg` | **Required** | Hardware contract: RAM, Display/GOP, `boot.img` v0–v4, Setup UI options, SMBIOS, Storage sector size |
| `efi_modules.sancfg` | **Required** | Declarative list of DXE drivers, ACPI `.asl`/`.aml`, EFI apps, and LIFO ordering |
| `MemoryMap/MemoryMap.sancfg` | Required for `static_table` | Complete RAM & MMIO region table with ARM64 cache attributes |
| `winpe_drivers.sancfg` | Optional (Windows) | Declares your local `boot_critical` & `full_os` Windows driver folders for automated kit packaging |
| `Acpi/*.asl` | Optional | Board-specific modular SSDTs compiled with `iasl` & installed by `SanAcpiLoaderDxe` |
| `README.md` | **Recommended** | Provenance of stock DTB, tested SKUs, SHA-256 checkpoints, and honest hardware status |

---

## Configuration Merge Precedence

When you run `python san.py validate` or `build-uefi`, `SAN_UEFI` merges configuration files in strict order (later files override earlier defaults):

```mermaid
flowchart LR
    A["1. socs/&lt;soc&gt;/soc.sancfg<br/>GIC, Arch Timer, WDT, Cores"] --> B["2. device/&lt;vendor&gt;/&lt;codename&gt;/board.sancfg<br/>Memory, Display, BootImg, Storage"]
    B --> C["3. SAN_UEFI/board.sancfg<br/>Active Board, Device Name, Maintainer"]
    C --> D["Generated SanTarget.dsc / .fdf<br/>&amp; SanBoardConfig.h"]
```

> [!TIP]
> Keeping board-specific values in `device/<vendor>/<codename>/` lets you switch build targets simply by changing `device_tree` in the top-level `SAN_UEFI/board.sancfg` — without modifying any file in `core/`.

---

## Real-World Reference Example: `SAN_Device_Itel_P13001L`

Want to inspect a **complete, native-verified Device Tree & Device ACPI Tree** before writing your own? Browse or clone our official reference board repository for the **itel VistaTab 30 Pro** (`itel/p13001l`, MediaTek MT6789):

- **Repository:** [github.com/ahsanihlwn/SAN_Device_Itel_P13001L](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L)
- **Full `\_SB` ACPI Tree Diagram & Disjoint MMIO/IRQ Map:** [Acpi/ACPI_TREE.md](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L/blob/main/Acpi/ACPI_TREE.md)
- **Includes (Single Source of Truth via `vendor/` Git Submodules):** `board.sancfg`, `efi_modules.sancfg` (all 32 boot/UFS/ACPI DXE/App/Freeform entries pointing directly to `P13001LPkg/`, `AcpiDxe/`, and `vendor/MT6789_ACPI/`), `winpe_drivers.sancfg` (17 Windows/WinPE driver entries pointing directly to `vendor/MT6789_Windows_Drivers/`, `vendor/mt6789-mali-winarm64/`, and `Drivers/`), `P13001LPkg/` (BootShim, PrePi, GicHandoffDxe, LkHandoffDxe, CpuDxe, 6-stage UFS AutoBoot), `MemoryMap/README.md`, and all 18 `iasl`-verified `.asl` tables.

```bash
git clone --recurse-submodules https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L.git SAN_UEFI/device/itel/p13001l
```

---

## Creating Your New Device Tree (30 Seconds)

Copy the starter template to `device/<vendor>/<codename>/` (lowercase, no spaces):

```bash
mkdir -p SAN_UEFI/device/<vendor>
cp -r SAN_UEFI/device/_template/board_sample SAN_UEFI/device/<vendor>/<codename>
```

Point the top-level `SAN_UEFI/board.sancfg` to `device/<vendor>/<codename>`, then fill out each file step by step in the chapters ahead!

---

**Previous:** [← Boot Chain, EL2 & SMP](../02-gathering-hardware-info/boot-chain-el2-and-smp.md) | **Next:** [Configuring `board.sancfg` →](configuring-board-sancfg.md)
