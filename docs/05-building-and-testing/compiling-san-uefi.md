# Compiling `SAN_UEFI`

Once you have cloned the unified **[SAN_UEFI](https://github.com/ahsanihlwn/SAN_UEFI)** core and placed your Device Tree under `SAN_UEFI/device/<vendor>/<codename>/`, everything runs through a single unified CLI: **`SAN_UEFI/san.py`** (or `build.cmd` on Windows / `build.sh` on Linux/WSL2).

---

## Complete End-to-End Build Order (From Fresh Clones to Flashable Images)

If you are building **everything from scratch** (UEFI `boot.img` + ACPI tables + Windows ARM64 drivers + EL2 LK patch + Windows deployment), follow these linear stages:

```bash
# Stage 0: Clone unified SAN_UEFI (pulls pinned Common/edk2; Silicon/MediaTek & core are already included),
#          clone the reference Device Tree directly inside SAN_UEFI/device/,
#          and clone SAN_I_Tools (needed for Stage 3 LK patcher & Stage 5 Windows deployment)
git clone --recurse-submodules --shallow-submodules https://github.com/ahsanihlwn/SAN_UEFI.git
git clone --recurse-submodules https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L.git SAN_UEFI/device/itel/p13001l
git clone https://github.com/ahsanihlwn/SAN_I_Tools.git

# Stage 1 (WSL2/Linux): Validate Device Tree and build flashable SAN UEFI I boot.img
#   (First prepare any required stock vendor SRAM blobs in SAN_UEFI/LocalFirmware/ — see "Preparing LocalFirmware/" below)
python3 SAN_UEFI/san.py --device itel/p13001l info
python3 SAN_UEFI/san.py --device itel/p13001l validate
python3 SAN_UEFI/san.py --device itel/p13001l build-uefi --revision 001

# Stage 2 (WSL2/Linux, optional standalone ACPI audit): Compile all 18 .asl tables into .aml
bash SAN_UEFI/device/itel/p13001l/Acpi/build_acpi.sh /tmp/san_aml_out

# Stage 3 (WSL2/Linux, optional if board requires EL2 No-GZ SMP):
#   First prepare your board's bl2_nogz_profile.json following SAN_I_Tools/scripts/nogz/README.md
python3 SAN_I_Tools/scripts/nogz/mtk_bl2_nogz_patcher.py \
    --profile path/to/bl2_nogz_profile.json --input backups/lk_a_prefix.img --output-dir out/lk_nogz
```

```powershell
# Stage 4 (Windows + WDK ARM64): Build & test-sign Windows drivers (.sys + .cat + .inf) into your output folder
#   - Common SoC drivers:   SAN_UEFI\device\itel\p13001l\vendor\MT6789_Windows_Drivers\ & vendor\mt6789-mali-winarm64\
#   - Board-specific:       SAN_UEFI\device\itel\p13001l\Drivers\
#   (See Chapter 4.3 "Building & Test-Signing ARM64 Drivers" for exact msbuild / Inf2Cat / SignTool commands & folder layout)

# Stage 5 (Administrator PowerShell on Windows): Deploy Windows 11 ARM64 ISO -> userdata + boot_a
#   Pass --device <vendor>/<codename> (or set device_tree in SAN_UEFI/board.sancfg) and point --drivers-dir
#   at the folder containing your compiled & test-signed drivers from Stage 4:
.\SAN_I_Tools\san-tools.cmd --san-uefi .\SAN_UEFI --device itel/p13001l --drivers-dir .\compiled-arm64-drivers `
    deploy-installer --iso D:\Downloads\Win11_ARM64.iso --work-dir E:\SAN_I_Work --index 1 --flash --flash-boot
```

---

## Preparing `SAN_UEFI/LocalFirmware/` (Proprietary Vendor SRAM Blobs)

Some peripherals load **volatile vendor firmware into SRAM at boot** (touch controller, MT6631 ConnSys Wi-Fi/BT). Because those binaries are proprietary to your device's stock ROM, they are **not redistributed on GitHub** — extract them from your own device's stock `/vendor/firmware/` partition into **`SAN_UEFI/LocalFirmware/`** before running `validate` or `build-uefi`:

| File in `SAN_UEFI/LocalFirmware/` | Source in Your Device's Stock `/vendor/firmware/` | How to Prepare |
|---|---|---|
| **`PrivateTouchPayload.bin`** | Stock FocalTech FT8205 SPI volatile firmware `.bin` (from your device's stock touch driver / vendor firmware) | Copy the raw FocalTech FT8205 volatile firmware binary as `SAN_UEFI/LocalFirmware/PrivateTouchPayload.bin` (required by `TouchBootDxeCandidate`). |
| **`PrivateConnSys1d1.bin`** | `soc2_2_ram_mcu_1d_1_hdr.bin` + `soc2_2_ram_bt_1d_1_hdr.bin` + `soc2_2_ram_wifi_1d_1_hdr.bin` | Pack the 3 stock MT6631 `1d_1` patches with a 16-byte little-endian header (`magic = 0x31443143`, `len(mcu)`, `len(bt)`, `len(wifi)`): see Python one-liner below. |
| **`WIFI_RAM_CODE_soc2_2_1d_1.bin`** | `WIFI_RAM_CODE_soc2_2_1d_1.bin` | Copy directly as-is for Windows Wi-Fi runtime loading (`winpe_drivers.sancfg`). |

```python
# Pack stock MT6631 1d_1 ROM patches from your extracted /vendor/firmware/ into PrivateConnSys1d1.bin
import struct
from pathlib import Path

fw = Path("path/to/stock_vendor_firmware")
m = (fw / "soc2_2_ram_mcu_1d_1_hdr.bin").read_bytes()
b = (fw / "soc2_2_ram_bt_1d_1_hdr.bin").read_bytes()
w = (fw / "soc2_2_ram_wifi_1d_1_hdr.bin").read_bytes()
Path("SAN_UEFI/LocalFirmware").mkdir(parents=True, exist_ok=True)
Path("SAN_UEFI/LocalFirmware/PrivateConnSys1d1.bin").write_bytes(
    struct.pack("<4I", 0x31443143, len(m), len(b), len(w)) + m + b + w
)
```

> [!TIP]
> If you are doing a minimal bring-up test before extracting touch or Wi-Fi/BT blobs, you can temporarily set `enabled = false` on `PrivateTouchPayload` / `TouchBootDxeCandidate` or `PrivateConnSys1d1` / `ConnSysBtDxe` / `ConnSysWifiDxe` in `efi_modules.sancfg` — `san.py` will still build a bootable `boot.img` cleanly!

---

## Step 1: Verify Identity & Validate All Invariants

Always run `info` and `validate` first — they finish in under 1 second and catch schema typos, overlapping RAM regions, duplicate ACPI `_HID`s, or missing module sources. *(Either pass `--device <vendor>/<codename>` on every command below, or set `device_tree` once inside `SAN_UEFI/board.sancfg`.)*

```bash
# Linux / WSL2
python3 SAN_UEFI/san.py --device <vendor>/<codename> info
python3 SAN_UEFI/san.py --device <vendor>/<codename> validate

# Windows
.\SAN_UEFI\build.cmd --device <vendor>/<codename> info
.\SAN_UEFI\build.cmd --device <vendor>/<codename> validate
```

Expected output confirms:
- Active `Device Tree`, `Board Name`, `Maintainer` (-> UEFI About), and firmware version.
- Setup UI & Built-in UEFI Shell enabled.
- Every enabled EFI module source exists on disk.

---

## Step 2: Build Setup UI, BootShim & Full UEFI `boot.img`

### Full Firmware Build (Linux / WSL2)
```bash
python3 SAN_UEFI/san.py --device <vendor>/<codename> build-uefi --revision 001
```

What happens under the hood:
1. **ACPI Audit:** Compiles any `acpi_asl` modules with `iasl` and audits every `.aml` for checksums and disjoint `_HID`s.
2. **PE32+ Audit:** Audits any prebuilt `.efi` modules for `AArch64 (0xAA64)` machine type and valid `.reloc` base relocation tables.
3. **Setup UI Compile:** Compiles `SANIUI2.EFI` (with your `SanBoardConfig.h` and built-in Shell host) using `-Wall -Wextra -Werror`.
4. **BootShim Compile:** Compiles `BootShim.bin` and verifies its 64-byte ARM64 Linux `ARMd` header.
5. **Codegen:** Generates portable `SanTarget.dsc`, `SanTarget.fdf`, `SanBoardConfig.h`, and `SanAcpiManifest.h` under `SAN_UEFI/out/<codename>/<revision>/Generated/SanTargetPkg/`.
6. **EDK II Build + `DxeCore` Relocation Gate:** Builds `FVMAIN_COMPACT` with `-Wl,--no-pie` (`ET_EXEC`) and validates `DxeCore` relocations so `gEventSignalQueue` never suffers zero-reloc hangs!
7. **Android `boot.img` Packing & Structural Check:** Concatenates `BootShim.bin + UEFI.fd`, compresses (if `gzip`), packs Android `boot.img` v0–v4, checks partition size limit, and runs a full readback verification!

### Fast Native Windows Release Command (No WSL Required for UI/Shim/WinPE Kit)
```powershell
.\SAN_UEFI\build.cmd --device <vendor>/<codename> release
```
This natively compiles `SANIUI2.EFI`, compiles `BootShim.bin`, generates portable `$(WORKSPACE)/...` DSC/FDF files, and builds the board's `winpe-driver-kit/`!

---

## `san.py` CLI Command Reference

| Command | Host OS | What It Does |
|---|---|---|
| `san.py info` | Windows / Linux | Displays resolved `board.sancfg`, active Device Tree, Maintainer, and module count |
| `san.py list` | Windows / Linux | Lists all Device Trees under `SAN_UEFI/device/` |
| `san.py validate` | Windows / Linux | Validates schema, RAM non-overlap, LIFO dependency order, and module source paths |
| `san.py build-ui` | Windows / Linux | Natively compiles SAN UEFI I Setup UI (`SANIUI2.EFI`) with Clang/LLD and audits PE32+ `0xAA64` `.reloc` |
| `san.py build-shim` | Windows / Linux | Natively compiles ARM64 `BootShim.bin` and checks `ARMd` magic |
| `san.py build-uefi` | **Linux / WSL2** | Full EDK II FV build, `DxeCore` `ET_EXEC` relocation gate, and Android `boot.img` v0–v4 packing |
| `san.py build-winpe-kit` | Windows / Linux | Packages drivers declared in `winpe_drivers.sancfg` and generates `inject_winpe_iso.ps1` |
| `san.py release` | Windows / Linux | Runs `build-ui` + `build-shim` + DSC/FDF codegen + `build-winpe-kit` (+ `boot.img` on Linux/WSL2) |

---

## Step 3: Understanding Output Artifacts (`SAN_UEFI/out/`)

```tree
SAN_UEFI/out/<codename>/<revision>/
├── boot-SAN-I-<codename>.img       # Flashable Android boot image (from Linux/WSL2 build-uefi)
├── manifest.json                   # Exact SHA-256 hashes & build metadata for traceability
├── BootShim/
│   └── BootShim.bin                # Verified ARM64 BootShim
├── Work/SanUiV2/
│   └── SANIUI2.EFI                 # Compiled SAN UEFI I Setup UI (with built-in Shell)
├── Generated/SanTargetPkg/         # Auto-generated SanTarget.dsc, SanTarget.fdf, SanBoardConfig.h
└── winpe-driver-kit/               # Packaged boot-critical & full-os drivers + inject_winpe_iso.ps1
```

> [!TIP]
> You can build for any Device Tree without editing `SAN_UEFI/board.sancfg` by passing `--device`:
> ```bash
> python3 SAN_UEFI/san.py --device <vendor>/<codename> build-uefi --revision 001
> ```

---

**Previous:** [← Build Environment Setup](build-environment-setup.md) | **Next:** [Offline Audits & QEMU AAVMF Testing →](offline-audits-and-qemu.md)
