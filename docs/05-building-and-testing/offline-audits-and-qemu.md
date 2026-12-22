# Offline Audits & QEMU AAVMF Testing

**Rule of Thumb:** Every bug you catch offline in 5 seconds saves 20 minutes of flashing, rebooting, and recovering on real hardware. Never skip offline validation!

---

## 1. Automated Unit & Integrity Suites

Run the built-in verification suite after modifying any Device Tree, UI code, or codegen config:

```bash
# Verify SAN_UEFI (board.sancfg, DSC/FDF, BootImg v0-v4, PE32+ SANIUI2.EFI)
python3 -m unittest discover -s SAN_UEFI/tests -p "test_*.py" -v
```

---

## 2. The Four Mandatory Binary Audits Before Flashing

| Audit Gate | What It Catches | Why It Matters |
|---|---|---|
| **1. `DxeCore` `ET_EXEC` Relocation Audit** | Modern Clang/LLD defaulting to PIE (`ET_DYN`), which causes EDK II `GenFw` to drop `.rela.data` relocations! | A PIE `DxeCore` produces **zeroed `gEventSignalQueue` pointers** and hangs silently before any DXE driver runs. Always pass `-Wl,--no-pie` and validate `DIR64` fixups! |
| **2. PE32+ Machine & `.reloc` Audit (`san_pe_audit.py`)** | Wrong architecture (`x64` instead of `0xAA64`), stripped `.reloc`, or wrong EFI subsystem | Guarantees every `.efi` app/driver loads cleanly at arbitrary DRAM addresses |
| **3. ACPI AML Audit (`san_acpi_audit.py`)** | Bad ACPI checksum, malformed table length, or duplicate `_HID` across modules | Prevents Windows `0xA5 (ACPI_BIOS_ERROR)` and Device Manager Code 12 conflicts |
| **4. Android `boot.img` Structural Audit (`san_bootimg.py`)** | Wrong `header_version`, truncated gzip stream, missing `ARMd` magic, or exceeding `boot_a` partition limit | Prevents bootloader rejection before BootShim executes |

---

## 3. Testing `SANIUI2.EFI` & Board Drivers in QEMU ARM64 AAVMF

You can run **`SANIUI2.EFI`** and test **foreign-board safety guards** on your PC with **QEMU `virt` + AAVMF** — zero risk to your device!

### Running `SANIUI2.EFI --selftest` in QEMU
1. Create a small FAT directory containing `SANIUI2.EFI` (from `SAN_UEFI/out/<codename>/<rev>/Work/SanUiV2/SANIUI2.EFI`) and a `startup.nsh`:
   ```text
   FS0:\SANIUI2.EFI --selftest
   ```
2. Launch QEMU ARM64 with AAVMF firmware + `ramfb` GOP display + serial output:
   ```bash
   qemu-system-aarch64 \
     -machine virt -cpu cortex-a57 -m 2048 \
     -bios /usr/share/qemu-efi-aarch64/QEMU_EFI.fd \
     -device ramfb \
     -drive format=raw,file=fat:rw:./qemu_fat_dir \
     -serial stdio
   ```
3. Verify:
   - `SANI_UI2_SELFTEST_PASS builtin_shell=1 vendor=RennsProject SAN I fw=SAN I - <SOC> board=... maintainer=...`
   - Running `FS0:\SANIUI2.EFI` interactively renders all 6 tabs (`MAIN`, `SECURITY`, `BOOT`, `DISPLAY`, `EXIT`, `ABOUT`), displays your `Board Name` and `Maintainer`, and launches the built-in UEFI Shell on **`F2`**!
   - **Foreign-Board Guard Verification:** Any board-specific DXE driver (Battery, Touch, UFS, GPU, ConnSys) tested under QEMU **must cleanly refuse to touch board MMIO or invoke board SMCs** and return `EFI_UNSUPPORTED` without crashing QEMU!

> [!CAUTION]
> **Passing QEMU tests proves software structure and foreign-board safety ONLY.** Never claim a firmware image is hardware-verified until it has actually booted on the physical target device!

---

**Previous:** [← Compiling `SAN_UEFI`](compiling-san-uefi.md) | **Next:** [First Boot on Hardware & Serial/USB Debug →](first-boot-and-serial-debug.md)
