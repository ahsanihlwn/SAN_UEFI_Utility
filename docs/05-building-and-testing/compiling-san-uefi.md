# Compiling `SAN_UEFI`

> [!NOTE]
> **Release Status:** The base `SAN_UEFI` firmware core (`san.py` / `SanCorePkg`) is **not yet publicly released**. Use this page as the build-pipeline reference alongside the publicly released Device Tree ([SAN_Device_Itel_P13001L](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L)), ACPI DXE sources ([MT6789_ACPI](https://github.com/ahsanihlwn/MT6789_ACPI)), Windows drivers ([MT6789_Windows_Drivers](https://github.com/ahsanihlwn/MT6789_Windows_Drivers), [mt6789-mali-winarm64](https://github.com/ahsanihlwn/mt6789-mali-winarm64)), and deployment toolkit ([SAN_I_Tools](https://github.com/ahsanihlwn/SAN_I_Tools)).

Once your Device Tree under `SAN_UEFI/device/<vendor>/<codename>/` and top-level `SAN_UEFI/board.sancfg` are ready, everything runs through a single unified CLI: **`SAN_UEFI/san.py`** (or `build.cmd` on Windows / `build.sh` on Linux/WSL2).

---

## Complete End-to-End Build Order (From Fresh Clones to Flashable Images)

If you are building **everything from scratch** (ACPI tables + Windows ARM64 drivers + EL2 LK patch + SAN I `boot.img` + Windows deployment), follow these 5 linear stages:

```bash
# Stage 0: Clone the complete reference Device Tree (submodules pull MT6789_ACPI, MT6789_Windows_Drivers & Mali)
git clone --recurse-submodules https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L.git

# Stage 1 (WSL2/Linux): Compile all 18 board + SoC ACPI .asl tables into .aml (handles cpp -P + iasl)
bash SAN_Device_Itel_P13001L/Acpi/build_acpi.sh /tmp/san_aml_out

# Stage 2 (WSL2/Linux, optional if board requires EL2 No-GZ SMP):
python3 SAN_I_Tools/scripts/nogz/mtk_bl2_nogz_patcher.py \
    --profile bl2_nogz_profile.json --input backups/lk_a_prefix.img --output-dir out/lk_nogz

# Stage 3 (Windows + WDK ARM64): Build & test-sign Windows drivers (.sys + .cat + .inf) into your output folder
#   - Common SoC drivers:   SAN_Device_Itel_P13001L/vendor/MT6789_Windows_Drivers/ & vendor/mt6789-mali-winarm64/
#   - Board-specific:       SAN_Device_Itel_P13001L/Drivers/
#   (See Chapter 4.3 "Building & Test-Signing ARM64 Drivers" for exact msbuild / Inf2Cat / SignTool commands)

# Stage 4 (WSL2/Linux): Validate Device Tree and build SAN I UEFI boot.img (requires SAN_UEFI core)
python3 SAN_UEFI/san.py validate
python3 SAN_UEFI/san.py build-uefi --revision 001

# Stage 5 (Administrator PowerShell on Windows): Deploy Windows 11 ARM64 ISO -> userdata + boot_a
#   Point --drivers-dir at the folder containing your compiled & test-signed drivers from Stage 3:
.\SAN_I_Tools\san-tools.cmd --san-uefi .\SAN_UEFI --drivers-dir .\compiled-arm64-drivers \
    deploy-installer --iso D:\Downloads\Win11_ARM64.iso --work-dir E:\SAN_I_Work --index 1 --flash --flash-boot
```

---

## Step 1: Verify Identity & Validate All Invariants

Always run `info` and `validate` first — they finish in under 1 second and catch schema typos, overlapping RAM regions, duplicate ACPI `_HID`s, or missing module sources:

```bash
# Linux / WSL2
python3 SAN_UEFI/san.py info
python3 SAN_UEFI/san.py validate

# Windows
.\SAN_UEFI\build.cmd info
.\SAN_UEFI\build.cmd validate
```

Expected output confirms:
- Active `Device Tree`, `Board Name`, `Maintainer` (-> UEFI About), and firmware version.
- Setup UI & Built-in UEFI Shell enabled.
- Every enabled EFI module source exists on disk.

---

## Step 2: Build Setup UI, BootShim & Full UEFI `boot.img`

### Full Firmware Build (Linux / WSL2)
```bash
python3 SAN_UEFI/san.py build-uefi --revision 001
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
.\SAN_UEFI\build.cmd release
```
This natively compiles `SANIUI2.EFI`, compiles `BootShim.bin`, generates portable `$(WORKSPACE)/...` DSC/FDF files, and builds the board's `winpe-driver-kit/`!

---

## `san.py` CLI Command Reference

| Command | Host OS | What It Does |
|---|---|---|
| `san.py info` | Windows / Linux | Displays resolved `board.sancfg`, active Device Tree, Maintainer, and module count |
| `san.py list` | Windows / Linux | Lists all Device Trees under `SAN_UEFI/device/` |
| `san.py validate` | Windows / Linux | Validates schema, RAM non-overlap, LIFO dependency order, and module source paths |
| `san.py build-ui` | Windows / Linux | Natively compiles SAN I Setup UI (`SANIUI2.EFI`) with Clang/LLD and audits PE32+ `0xAA64` `.reloc` |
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
│   └── SANIUI2.EFI                 # Compiled SAN I Setup UI (with built-in Shell)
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
