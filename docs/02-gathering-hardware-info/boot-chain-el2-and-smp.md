# Boot Chain, EL2 & Multi-Core SMP

Understanding every stage between pressing the Power button and entering an operating system lets you pinpoint **exactly where** a failure happened whenever the screen stays black.

---

## Standard ARM64 Boot Chain with RennsProject SAN I

```mermaid
flowchart TD
    S1["1. SoC BootROM<br/>Immutable mask ROM"] --> S2["2. MediaTek Preloader + TF-A BL31<br/>DRAM, PMIC rails, clocks, EL3 Secure Monitor"]
    S2 --> S3["3. MediaTek LK (Little Kernel)<br/>Display splash, Fastboot, FDT patch, loads boot.img"]
    S3 --> S4["4. SAN I BootShim (ARM64 Image Header)<br/>Relocates UEFI.fd to fd_base, captures FDT (x0)"]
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

### Checking `CurrentEL` Safely Inside SAN I
- Boot into **SAN I Setup UI v2** and inspect **`CurrentEL`** on the **MAIN** page (`EL2` vs `EL1`).
- If you already see **`EL2`**, you do not need any Stage-2 LK bootloader modifications.
- If you see **`EL1`** and Windows fails to wake secondary cores:
  - Investigate whether your MediaTek LK bootloader exposes a clean No-GZ / EL2 handoff path **only after** you have verified full `lk_a` backups and a tested MediaTek **BROM / Preloader** unbrick flow.
  - **Never** patch Windows kernel binaries (`ntoskrnl.exe` / `hal.dll`) to work around EL1/firmware bugs — fix the problem cleanly at the firmware/bootloader layer.

---

**Previous:** [← Identifying Real Controllers](identifying-controllers.md) | **Next:** [3.1 Anatomy of a `SAN_UEFI` Device Tree →](../03-building-device-tree/device-tree-anatomy.md)
