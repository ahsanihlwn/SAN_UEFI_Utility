# Boot Chain, EL2 & Multi-Core SMP

Understanding every stage between pressing the Power button and entering an operating system lets you pinpoint **exactly where** a failure happened whenever the screen stays black.

---

## Standard ARM64 Boot Chain with SAN UEFI I

```mermaid
flowchart TD
    S1["1. SoC BootROM<br/>Immutable mask ROM"] --> S2["2. MediaTek Preloader + TF-A BL31<br/>DRAM, PMIC rails, clocks, EL3 Secure Monitor"]
    S2 --> S3["3. MediaTek LK (Little Kernel)<br/>Display splash, Fastboot, FDT patch, loads boot.img"]
    S3 --> S4["4. SAN UEFI I BootShim (ARM64 Image Header)<br/>Relocates UEFI.fd to fd_base, captures FDT (x0)"]
    S4 --> S5["5. EDK II PrePi (SEC / PEI)<br/>MMU, caches, stack, memory HOBs, LZMA decompress FVMAIN"]
    S5 --> S6["6. EDK II DXE Core + Board DXE Drivers<br/>GIC, Timer, CpuDxe, GOP, ACPI, SMBIOS, Storage, Input"]
    S6 --> S7["7. BDS (SanBootManagerLib)<br/>Splash -> polls Delete / USB Agent -> AutoBoot or Setup UI"]
    S7 --> S8["8. OS Loader (bootmgfw.efi / grubaa64.efi)<br/>Calls ExitBootServices() -> OS Kernel"]
```

---

## Checking Exception Level (`CurrentEL`) & SMP Implications

When the Stage-2 bootloader jumps into `BootShim`, the CPU arrives in either **`EL2`** or **`EL1`**:

### Why `EL2` Matters for Windows 11 ARM64
1. Windows 11 ARM64 runs best when handed off at **`EL2`** (Non-Secure Hypervisor), or at minimum without an Android factory hypervisor intercepting or corrupting secondary-core **`PSCI CPU_ON`** state.
2. Many MediaTek Android bootloaders load a factory hypervisor (**GenieZone / GZ**) at EL2 and drop the kernel to **EL1**. When Windows invokes `PSCI CPU_ON` to bring up secondary CPUs, secondary context can be zeroed or rejected — leaving Windows stuck on **1 core** or crashing during SMP init.
3. Always verify `CurrentEL` and secondary-core bring-up on your specific MediaTek SoC before assuming SMP works!

### Checking `CurrentEL` Safely Inside SAN UEFI I
- Boot into **SAN UEFI I Setup UI** and inspect **`CurrentEL`** on the **MAIN** page (`EL2` vs `EL1`).
- If you already see **`EL2`**, you do not need any Stage-2 LK bootloader modifications.
- If you see **`EL1`** and Windows fails to wake secondary cores:
  - **Never** patch Windows kernel binaries (`ntoskrnl.exe` / `hal.dll`) to work around EL1/firmware bugs — fix the problem cleanly at the Stage-2 bootloader (`lk.img` → `bl2_ext`) layer.

---

## MediaTek `lk.img` (`bl2_ext`) No-GZ EL2 Patching Architecture

On MediaTek ARM64 SoCs that ship with **GenieZone (`gz_a`)**, the `lk.img` partition is an **MKIMG container** holding several members (`lk`, `bl2_ext`, `aee`, `lk_main_dtb`, plus OEM `cert1`/`cert2` blocks). During early boot, **`bl2_ext`** parses Preloader boot tags (`PL_BOOTTAG`) and tells TF-A (`BL31` / `tee_a`) to jump into GenieZone at `EL2`, which then boots `lk` (and UEFI/Windows) down at `EL1`.

### How a Clean `bl2_ext` No-GZ Patch Restores `EL2` Safely

Instead of modifying `preloader`, `tee_a` (TF-A), `gz_a`, or Windows executables, a guarded **AArch64 code-cave hook** inside the zero-filled RX tail of `bl2_ext` redirects only the boot-tag handoff while keeping image size, MKIMG member layout, and certificate blocks untouched:

| Hook Site in `bl2_ext` | Purpose |
|---|---|
| **1. `PL_BOOTTAG_GZ_INFO` (`0x88610023`)** | Sets `gz_status = 1` (GZ disabled) in the boot tag so TF-A sees `gz_is_booting == 0` and mirrors `1` into `bl2_ext`'s global GZ flag. |
| **2. `PL_BOOTTAG_GZ_PLAT` (`0x88610025`)** | When GZ is disabled, zeroes `tag->id` so TF-A skips the GenieZone platform tag cleanly without breaking tag-chain walking. |
| **3. `PL_BOOTTAG_GZ_PARA` (`0x88610024`)** | Same conditional tag-ID clear for the GenieZone parameter tag. |
| **4. `BL2_EXT -> ATF` Final Handoff** | Preserves TEE arguments and overwrites `handoff->bl33_entry` with the direct **`lk` entry address** (e.g. `0x50F00000` on MT6789) so TF-A boots LK directly at **`EL2`**! |

### Prerequisites & Mandatory Safety Rules Before Patching `lk_a`

> [!CAUTION]
> **A bad `lk_a` image can prevent Fastboot from starting!**
> Never flash a patched `lk_a` unless ALL 5 prerequisites below are verified first:
> 1. **Full Untouched `lk_a` Backup:** Read back the entire raw `lk_a` partition (e.g., full 4 MiB = `4,194,304` bytes) and record its SHA-256 hash.
> 2. **Verified MediaTek BROM / Preloader Recovery:** Confirm your PC can talk to the device in MediaTek BROM/Preloader mode (`mtkclient`) so you can restore `lk_a` even if Fastboot cannot boot.
> 3. **Exact Opcode & Zero-Cave Verification:** Your patcher must verify the exact input SHA-256 (or exact original 32-bit AArch64 opcodes at all 4 hook sites + verify the code-cave region is 100% zero-filled before writing).
> 4. **Preserve Container Layout & Trailing Bytes:** Never change the MKIMG header sizes, `cert1`/`cert2` blocks, or trailing partition bytes beyond the MKIMG prefix.
> 5. **Verify Post-Flash:** Confirm `fastboot` still works, UEFI `MAIN` page reports **`CurrentEL = EL2`**, and Windows reports all physical cores online without scheduler errors.

### Compiling & Verifying the Hook Payload (Offline)

The generic AArch64 hook compiler is included directly inside **`SAN_I_Tools/scripts/nogz/mtk_bl2_nogz_patcher.py`** (alongside `MtkBl2NoGzHooks.S`) and requires LLVM (`clang`, `ld.lld`, `llvm-objcopy`) plus Python's `pyelftools` (`pip install pyelftools`):

```bash
# 1. Install pyelftools (needed to resolve linked hook symbol addresses from ELF)
pip install pyelftools

# 2. Dry-run compile the AArch64 hook payload against your board profile JSON
python3 SAN_I_Tools/scripts/nogz/mtk_bl2_nogz_patcher.py \
    --profile bl2_nogz_profile.json \
    --output-dir out/lk_nogz \
    --compile-only

# 3. Apply strictly to a COPY of your verified local lk_a prefix backup (never modifies input!)
python3 SAN_I_Tools/scripts/nogz/mtk_bl2_nogz_patcher.py \
    --profile bl2_nogz_profile.json \
    --input backups/lk_a_prefix.img \
    --output-dir out/lk_nogz
```

Verify the generated `manifest.json` (`container_layout_unchanged: true`, `certificates_unchanged: true`, exact changed byte count and SHA-256) before flashing `lk_a`!

---

**Previous:** [← Identifying Real Controllers](identifying-controllers.md) | **Next:** [3.1 Anatomy of a `SAN_UEFI` Device Tree →](../03-building-device-tree/device-tree-anatomy.md)
