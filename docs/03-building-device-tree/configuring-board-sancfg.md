# Configuring `board.sancfg`

Two files named `board.sancfg` work together:
1. **Top-level `SAN_UEFI/board.sancfg`** — your quick switch to pick the active `device_tree`, set the display `device_name`, and enter your **`maintainer`** handle.
2. **Device-tree `SAN_UEFI/device/<vendor>/<codename>/board.sancfg`** — the complete hardware contract for that board.

---

## 1. Top-Level `SAN_UEFI/board.sancfg`

```toml
[board]
# Path to target Device Tree (relative to SAN_UEFI/)
device_tree   = "device/<vendor>/<codename>"

# Board identity (rendered in UEFI Setup UI MAIN/ABOUT & SMBIOS Type 1)
device_name   = "Your Device Marketing Name"
codename      = "<codename>"
manufacturer  = "<vendor>"
soc           = "<soc_id>"       # Must match SAN_UEFI/socs/<soc_id>/soc.sancfg

# Port maintainer — REQUIRED! Displayed directly on the UEFI SAN I About page
maintainer    = "YourName / GitHubHandle"

# Build release date (SMBIOS Type 0 format: MM/DD/YYYY)
release_date  = "12/22/2026"

[build]
revision      = "001"            # Output directory: SAN_UEFI/out/<codename>/<revision>/
target        = "RELEASE"
toolchain     = "CLANG38"
winpe_profile = "boot_critical"
```

> [!NOTE]
> `device_name`, `codename`, `soc`, `maintainer`, and `release_date` are compiled into `SanBoardConfig.h`, displayed on the Setup UI **MAIN** and **ABOUT** pages, and published in **SMBIOS**. The firmware version string is generated automatically as **`SAN I - <SOC>`** (for example, `SAN I - MT6XXX`).

---

## 2. Device-Tree `device/<vendor>/<codename>/board.sancfg`

### `[board]`

| Key | Type | Description |
|---|---|---|
| `device_name` | string | Full product name shown in Setup UI & SMBIOS |
| `codename` | string | Lowercase board codename (no spaces) |
| `manufacturer` | string | Device manufacturer |
| `soc` | string | Folder name inside `SAN_UEFI/socs/<soc_id>/` |
| `maintainer` | string | Default port maintainer (required, non-empty) |
| `release_date` | string | `MM/DD/YYYY` string per SMBIOS Type 0 spec |
| `platform_guid` | UUID | **Generate a fresh unique UUID v4** per board! Never reuse another board's GUID. |
| `port_status` | string | Honest maturity tag (e.g., `"bringup-offline"`, `"shell-verified"`, `"os-verified"`) |

> [!TIP]
> Generate a fresh `platform_guid`:
> ```bash
> python3 -c "import uuid; print(str(uuid.uuid4()).upper())"
> ```

### `[memory]`
All hexadecimal values come from [Reading the DTB & Memory Map](../02-gathering-hardware-info/reading-dtb-and-memory-map.md):

| Key | Type | Example Value | Description |
|---|---|---|---|
| `ram_base` / `ram_size` | hex int | `0x40000000` / `0x200000000` | Physical DRAM base address and total capacity |
| `fd_base` / `fd_size` | hex int | `0x52000000` / `0x00700000` | EDK II Firmware Device placement & size (must be a 4 KiB multiple) |
| `stack_base` / `stack_size` | hex int | `0x52710000` / `0x00040000` | PrePi stack (typically 256 KiB) |
| `vector_base` / `vector_size` | hex int | `0x52750000` / `0x00010000` | ARM64 CPU exception vector table (64 KiB) |
| `uefi_pool_base` / `uefi_pool_size` | hex int | `0x52800000` / `0x07800000` | Initial DXE memory pool (64–120 MiB) |
| `memory_map_mode` | string | `"static_table"` | `"static_table"` (uses `MemoryMap.sancfg`) or `"dynamic_fdt"` |

`san_cfg.py` automatically **rejects** any build where regions overlap or fall outside `[ram_base .. ram_base + ram_size)`.

### `[display]`

| Key | Type | Allowed / Example Values | Description |
|---|---|---|---|
| `mode` | string | `"static_simplefb"` \| `"dynamic_ovl"` | Static bootloader framebuffer or live OVL scanout probing |
| `panel_width` / `panel_height` | int | `1080` / `2400` | True physical panel resolution (never spoofed in GOP) |
| `fb_base` | hex int | `0x7D000000` | Physical framebuffer address (required for `static_simplefb`) |
| `ui_orientation` | string | `"landscape"` \| `"portrait"` | App-local Setup UI & Built-in Shell orientation |
| `shell_density` | string | `"120x37"` \| `"80x25"` | Built-in Shell text grid density |

### `[boot_image]`

| Key | Type | Allowed / Example Values | Description |
|---|---|---|---|
| `header_version` | int | `0`, `1`, `2`, `3`, `4` | **Must match** `stock_boot.img`! |
| `page_size` | int | `2048` \| `4096` | Page size from `unpack_bootimg.py` (fixed `4096` on v3/v4) |
| `compression` | string | `"gzip"` \| `"none"` | Kernel payload compression (`gzip` recommended) |
| `bootshim_mode` | string | `"simple_reloc"` \| `"dynamic_fdt"` | Generic `BootShimCommon.S` or custom FDT BootShim |
| `output_name` | string | `"boot-SAN-I-<codename>.img"` | Output filename inside `SAN_UEFI/out/<codename>/<rev>/` |

### `[san_ui]` — Setup UI & Startup Behavior
```toml
[san_ui]
ui_version       = 2        # SAN UEFI I Setup UI (with built-in UEFI Shell)
builtin_shell    = true     # Keeps built-in UEFI Shell enabled inside Setup UI
setup_default    = true     # true during initial bring-up; false once OS AutoBoot is ready
splash_enabled   = true
autoboot_enabled = false    # Enable only after storage & OS boot are verified!
boot_timeout_sec = 3
volume_up_hotkey = true
usb_console      = false    # true if board provides a USB CDC console driver
```

### `[smbios]` — Hardware Form Factor & Enclosure Identity
```toml
[smbios]
bios_release_date   = "12/30/2026"
system_manufacturer = "Vendor"
system_product      = "Product Name"
system_version      = "SAN I"
chassis_type        = 30          # DMTF SMBIOS Type 3: 30 (0x1E) = Tablet, 10 = Notebook, 31 = Convertible
cpu_version         = "MediaTek(TM) HG99U @ 2.20GHz"
```
`SanSmbiosDxe` publishes **SMBIOS Type 0, Type 1, Type 2 (Baseboard), and Type 3 (System Enclosure / Chassis)**. Setting `chassis_type = 30` (`0x1E`, DMTF Tablet) alongside ACPI `FADT.Preferred_PM_Profile = 8` (Slate/Tablet) allows Windows 11 to recognize native Tablet hardware identity (`Win32_SystemEnclosure.ChassisTypes = {30}`, `Win32_ComputerSystem.PCSystemTypeEx = 8`) automatically.

### `[storage]`
```toml
[storage]
type         = "ufs"    # "ufs" or "emmc"
sector_bytes = 4096     # 4096 for UFS (4Kn), 512 for eMMC!
```
Record your device's true logical sector size here so any Nested GPT layout or disk image matches your physical storage geometry.

---

**Previous:** [← Device Tree Anatomy](device-tree-anatomy.md) | **Next:** [Creating a SoC Profile (`soc.sancfg`) →](creating-soc-profile.md)
