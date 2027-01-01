# EFI Module Manifest & LIFO Ordering (`efi_modules.sancfg`)

Instead of hand-editing sprawling EDK II `.dsc` and `.fdf` files, `SAN_UEFI` lets you declare every board driver, ACPI SSDT, and UEFI application in **`device/<vendor>/<codename>/efi_modules.sancfg`**. `san_codegen.py` validates all invariants and generates clean, portable `SanTarget.dsc` & `SanTarget.fdf` automatically.

---

## Supported Module Kinds (`kind`)

| `kind` | Source Type | Purpose |
|---|---|---|
| `dxe_inf` | EDK II `.inf` | DXE driver compiled from source (e.g., `SanSmbiosDxe`, storage/input/ACPI providers) |
| `uefi_driver_inf` | EDK II `.inf` | UEFI Driver Model driver compiled from source |
| `app_inf` | EDK II `.inf` | UEFI application compiled from source (e.g., `AutoBoot`, `Fastboot`, `RamLoad`) |
| `dxe_efi` / `app_efi` | Prebuilt `.efi` | Precompiled PE32+ binary, auto-audited for `0xAA64` & `.reloc` |
| `acpi_asl` | `.asl` source | Auto-compiled by `iasl` → `.aml`, audited for unique `_HID`, and loaded at boot by `SanAcpiLoaderDxe` |
| `acpi_aml` | Compiled `.aml` | Precompiled ACPI table audited & loaded by `SanAcpiLoaderDxe` |
| `freeform_raw` / `freeform_pe32` | Raw / PE32 file | Firmware/data blob located by drivers via FV GUID |

---

## Minimal Starter `efi_modules.sancfg`

```toml
[manifest]
schema = 1
target = "<vendor>/<codename>"

# 1. Required: Publishes SMBIOS Type 0/1/2/3 (Board Name, Maintainer & Chassis Type) from board.sancfg
[[module]]
name     = "SanSmbiosDxe"
category = "Core"
kind     = "dxe_inf"
source   = "SanCorePkg/Drivers/SanSmbiosDxe/SanSmbiosDxe.inf"
guid     = "9A5C2001-5A4E-4943-8002-52454E4E5350"

# 2. Example modular ACPI SSDT (auto-compiled & installed by SanAcpiLoaderDxe)
[[module]]
name     = "StorageAcpi"
category = "Storage"
kind     = "acpi_asl"
source   = "Acpi/Storage.asl"
acpi_hid = "SANI0001"

# 3. Example volatile firmware / ROM patch payload read by a DXE via GetSectionFromAnyFv()
#    Use `@WORKSPACE/LocalFirmware/...` for untracked board firmware blobs extracted from stock firmware
[[module]]
name     = "TouchFirmwarePayload"
category = "Touch"
kind     = "freeform_raw"
source   = "@WORKSPACE/LocalFirmware/TouchFw.bin"
guid     = "BDC5AF80-86A6-4A48-B40E-F713B1301A01"
```

> [!WARNING]
> **Always match `freeform_raw` GUIDs verbatim to the DXE driver's `GetSectionFromAnyFv()` GUID!** If a DXE driver (such as volatile touchscreen firmware recovery or a wireless ROM patch loader) cannot find its `freeform_raw` section in `FVMAIN`, the device will remain dead or `Disconnected` inside Windows even when the DXE driver itself is included.

---

## Strict Invariants Enforced by `san_cfg.py`

### 1. Built-in Setup UI Handling
`SAN_UEFI` automatically embeds **`SANIUI2.EFI`** (with built-in Shell & `--agent-shell`) at GUID `862D7D92-A5D9-4E88-BF31-9179C3425C24` — you do **not** need to add a Setup UI or `UiApp.inf` entry inside `efi_modules.sancfg`.

### 2. Unique FV GUIDs & Disjoint ACPI `_HID`s
- Every prebuilt/ACPI/freeform module gets a unique GUID (omitting `guid` auto-generates a deterministic UUIDv5 from `<device_id>:<name>`).
- Duplicate `acpi_hid` claims across modules fail validation immediately.

### 3. Critical EDK II Trap: `ReadyToBoot` LIFO Ordering (`load_before` / `load_after`)

> [!CAUTION]
> **EDK II `EfiCreateEventReadyToBootEx` executes registered callbacks in LIFO (Last-In, First-Out) order!**
> That means a driver dispatched **later** during DXE runs its `ReadyToBoot` callback **EARLIER** than a driver dispatched before it!

If Driver **A**'s `ReadyToBoot` callback must run **before** Driver **B**'s `ReadyToBoot` callback:
- Place Driver **B** *before* Driver **A** in FV dispatch order using `load_before = ["DriverA"]` on Driver B (or `load_after = ["DriverB"]` on Driver A).
- `san_cfg.py` runs an automatic topological sort over all `load_before` / `load_after` constraints and catches cyclic dependencies before compilation even starts.

### 4. Critical `APRIORI DXE` Ordering (`GicHandoffDxe` BEFORE `TimerDxe`)

> [!CAUTION]
> **Any `apriori = true` GIC handoff / interrupt cleanup driver MUST execute AFTER `ArmGicDxe` / `CpuDxe` and strictly BEFORE `ArmPkg/Drivers/TimerDxe/TimerDxe.inf`!**
> If a GIC handoff driver runs *after* `TimerDxe`, clearing `cntp_ctl_el0` and masking the physical timer PPI (`ICENABLER0` bit 30) kills the active UEFI system timer — causing `BdsDxe`, `gBS->Stall()`, and USB CDC to hang silently at the vendor boot logo. `san_codegen.py` automatically places board `apriori` handoff drivers immediately before `TimerDxe`.

### 5. Prebuilt `dxe_efi` Modules Must Include a `DXE_DEPEX` Section

> [!WARNING]
> Under the UEFI PI DXE Dispatcher (`CoreIsSchedulable`), a `FILE DRIVER` FFS with **no** `SECTION DXE_DEPEX` is treated as a legacy UEFI 2.0 Driver Model driver (`Depex == NULL`) and is **deferred until `CoreAllEfiServicesAvailable()`** (after `BdsDxe` and all other DEPEX drivers). For ACPI providers and core platform table drivers, this breaks `PlatformTablesDiag` ordering and `ReadyToBoot` LIFO chains.
>
> `san_codegen.py` automatically emits `SECTION DXE_DEPEX_EXP = {gEfiAcpiTableProtocolGuid}` for `category = "ACPI"` prebuilt `dxe_efi` modules and `{TRUE}` for non-ACPI `dxe_efi` modules. Whenever source `.inf` is available (especially for your core `PlatformTablesDxe`), prefer `kind = "dxe_inf"` so EDK II generates the exact `[Depex]` bytecode from source.

---

**Previous:** [← BootShim & Android `boot.img`](bootshim-and-bootimg.md) | **Next:** [4.1 ARM64 ACPI Fundamentals →](../04-acpi-and-drivers/acpi-fundamentals.md)
