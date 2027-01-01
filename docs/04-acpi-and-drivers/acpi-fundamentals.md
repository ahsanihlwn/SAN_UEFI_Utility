# ARM64 ACPI Fundamentals

Windows 11 ARM64 does **not** use Linux Device Tree (`.dtb`) — it requires **ACPI (Advanced Configuration and Power Interface)** tables published by UEFI via `EFI_ACPI_TABLE_PROTOCOL`. Linux ARM64 can boot using either ACPI or DTB.

---

## 1. The Mandatory Static ARM64 ACPI Tables

Before Windows will even enter `ntoskrnl.exe` cleanly, your firmware must publish these core static ACPI tables with truthful values derived from your stock DTB:

| Table | Full Name | What It Tells the OS | Critical ARM64 Traps |
|---|---|---|---|
| **`FADT`** (`FACP`) | Fixed ACPI Description Table | Hardware-Reduced ACPI flag, PSCI compliant flag (`ARM_BOOT_ARCH`: PSCI + HVC/SMC), power profile | **Must set `HW_REDUCED_ACPI = 1`** on ARM64! Wrong PSCI `USE_HVC` vs `SMC` breaks reboot & SMP! |
| **`MADT`** (`APIC`) | Multiple APIC Description Table | GIC Distributor (`GICD`), GIC Redistributor (`GICR` for GICv3) or `GICC` (GICv2), and every CPU core's exact **MPIDR** | Every CPU's `MPIDR` & `ParkedAddress`/PSCI config must match your DTB `cpus` node verbatim! |
| **`GTDT`** | Generic Timer Description Table | ARM Arch Timer GSIV interrupts (Secure Phys, Non-Secure Phys, Virtual, Hypervisor) & flags | Remember: DTB `GIC_PPI N` = ACPI GSIV **`N + 16`**! Wrong Non-Secure Phys IRQ freezes Windows boot! |
| **`DSDT`** | Differentiated System Description Table | Root namespace (`\_SB`), CPU `Processor`/`Device (CPU0..CPUN)` objects, base platform devices | Keep `DSDT` clean & minimal; put optional/board peripherals into **modular SSDTs**! |
| **`DBG2`** / **`SPCR`** | Debug Port / Serial Console *(Optional)* | Early kernel debug UART or KDNET transport | Only publish a real, clocked UART; never point `DBG2` at an unpowered MMIO block! |
| **`CSRT`** / **`PPTT`** | Core System Resource / Processor Properties Topology *(Optional)* | Cache hierarchy & big.LITTLE cluster topology | Helps Windows scheduler distinguish big vs LITTLE cores accurately! |

---

## 2. DSDT vs Modular SSDTs (The SAN UEFI I Way)

Instead of cramming 15 different peripherals (GPU, Touch, Battery, Audio, Camera, Wi-Fi, BT, USB, Modem) into one fragile monolithic `DSDT.asl`, **SAN UEFI I** recommends **1 modular SSDT per subsystem**:

- **Independent Debugging:** Disable any single peripheral in `efi_modules.sancfg` (`enabled = false`) without recompiling or breaking the core `DSDT`.
- **Reusability Across Boards:** A touch controller SSDT or battery SSDT can be reused cleanly across another board that shares the same silicon.
- **Disjoint MMIO & `_HID` Auditing:** `SAN_UEFI/tools/san_acpi_audit.py` automatically verifies every `.aml` table has valid checksums and zero colliding `_HID` IDs.

---

## 3. Core ACPI Rules in SAN UEFI I

1. **Disjoint MMIO Windows:** Two ACPI devices must **NEVER** claim overlapping `Memory32Fixed` / `QWordMemory` address ranges unless Windows explicitly manages a shared bus/parent-child hierarchy — otherwise Windows throws **Code 12 (`CM_PROB_NORMAL_CONFLICT`)** and refuses to start one of the drivers!
2. **Unique `_HID` per Device Class:** Give each custom controller driver a distinct 8-character ACPI `_HID` (e.g., `SANI0001`..`SANI00FF` or `<VEND>0001`) matching your driver's `.inf` `ACPI\<HID>` hardware ID.
3. **Truthful `_STA`:** Only return `0x0F` (Present + Enabled + Shown + Functioning) when the hardware actually exists on this board. Never publish phantom devices!
4. **Honest `_CRS`:** Every `Memory32Fixed` address and `Interrupt` GSIV (`GIC_SPI + 32`) must match verified stock DTB/kernel evidence.
5. **Volatile Peripheral Firmware Before `ExitBootServices()`:** Publishing an ACPI `_HID` alone is **not** enough for controllers with volatile SRAM firmware (such as SPI touchscreens or integrated Wi-Fi/BT ConnSys chips that lose firmware on every cold boot). Their UEFI DXE provider must also load the matching **`freeform_raw`** firmware / ROM patch payload from `FVMAIN` (via `GetSectionFromAnyFv()`) and initialize the controller — otherwise the driver reports `Started` with dead input, or both Wi-Fi and Bluetooth appear `Disconnected` in Windows!

---

## 4. Auditing Your Live Windows ACPI Tree

After every firmware build, verify that **every expected ACPI node** actually enumerated and started cleanly inside Windows — never assume a build kept all modules intact:

```powershell
# List every ACPI device, its status (Started vs Disconnected), and bound driver (.inf)
pnputil /enum-devices /bus ACPI
```

What to check in the output:
- **All physical CPU cores (`0..N-1`)** show `Status: Started` (`cpu.inf`).
- **Every enabled subsystem** (Storage, Touch, Battery, Audio, USB Host, Display PWM, GPU, Thermal, CPUFreq, Wi-Fi, Bluetooth, Camera, Modem, and `ACPI\MSFT0101` when fTPM is active) shows `Status: Started`.
- If a device shows **`Status: Disconnected`**: its UEFI ACPI DXE provider either was omitted from `efi_modules.sancfg`, failed its FDT/board check, failed a `ReadyToBoot` LIFO dependency, or could not find its `freeform_raw` firmware payload GUID in `FVMAIN`.
- If a touch/input device shows **`Status: Started` but does not respond**: verify your UEFI DXE actually ran volatile firmware initialization (not a passive ACPI-only stub) and that its `freeform_raw` payload GUID is embedded in `SanTarget.fdf`!

---

## 5. Official Common SoC ACPI Source Code (MediaTek MT6789)

You do **not** have to write common MediaTek SoC tables from scratch if you are porting a **MediaTek MT6789** device — and even if you are porting a different MediaTek SoC, the official **`MT6789_ACPI`** repository serves as the complete working reference layout:

- **Repository:** [github.com/ahsanihlwn/MT6789_ACPI](https://github.com/ahsanihlwn/MT6789_ACPI) ([Download `.zip`](https://github.com/ahsanihlwn/MT6789_ACPI/archive/refs/heads/main.zip))
- **Full SoC Module Breakdown:** [Officially Supported SoCs — MediaTek MT6789](../08-supported-socs/mt6789.md)

```bash
git clone https://github.com/ahsanihlwn/MT6789_ACPI.git
```

> [!NOTE]
> **`MT6789_ACPI`** contains pure source code (`.asl`, `.c`, `.h`, `.inf` — zero prebuilt binaries) covering 14 shared MT6789 silicon blocks (`DSDT`/`MADT`/`FADT`/`GTDT`/`PPTT` CPU topology, `CPUFreq`, `Mali-G57 MC2`, `LVTS Thermal`, `UFSHCI`, `MUSB 2.0`, `Display PWM`, `MT6631 Wi-Fi & Bluetooth`, `Gen97 Modem`, `ISP6s CamSys`, `Vcodec` `VDEC`+`VENC`, `JpgEnc`, and `TrustKernel fTPM`). It has been **tested on the itel VistaTab 30 Pro**; **minor board-specific adjustments** (GPIOs, IRQs, PMIC rails, board checks, or disabling absent subsystems) may be needed on other MT6789 boards.

---

**Previous:** [← EFI Modules & LIFO Ordering](../03-building-device-tree/efi-modules-and-lifo.md) | **Next:** [Writing Modular SSDTs & AML Audits →](writing-modular-ssdt.md)
