# Reading the DTB & Memory Map

With `stock_runtime.dts` (and ideally `stock_iomem.txt`) in hand, extract the **7 core hardware contracts** needed to populate `soc.sancfg`, `board.sancfg`, and `MemoryMap.sancfg`.

---

## 1. Board & SoC Identity (`compatible`)

Inspect the root node of `stock_runtime.dts`:

```c
/ {
    model = "Vendor Example Tablet";
    compatible = "vendor,board-codename", "socvendor,soc-id";
```

Record the MediaTek SoC `compatible` string (e.g., `"mediatek,mt6xxx"` matching your SoC model). This drives foreign-board safety guards in BootShim and DXE drivers so firmware refuses to touch MMIO on an unintended machine (like QEMU).

---

## 2. RAM Layout & `reserved-memory` (CRITICAL!)

Locate the `memory@` and `reserved-memory` nodes:

```c
memory@40000000 {
    device_type = "memory";
    reg = <0x00 0x40000000 0x02 0x00000000>; // base=0x40000000, size=0x200000000 (8 GiB)
};

reserved-memory {
    tz_reserved@47000000 {
        reg = <0x00 0x47000000 0x00 0x04000000>; // TEE / TF-A / TrustZone — DO NOT TOUCH!
        no-map;
    };
    modem_reserved@60000000 {
        reg = <0x00 0x60000000 0x00 0x10000000>; // Modem DSP — DO NOT TOUCH!
        no-map;
    };
};
```

> [!CAUTION]
> Regions marked **`no-map`** (TF-A/EL3, TrustZone/TEE, hypervisors, SCP/Modem, RAM console) are often protected by hardware memory firewalls (EMI/MPU/XPU). Placing `UEFI FD`, `PrePi Stack`, or `UEFI Memory Pool` overlapping even 4 KiB of a protected region will cause an **instant hang or synchronous abort**!

### Picking a Safe Window for `fd_base`
1. Ensure `fd_base` sits inside `System RAM` with **zero overlap** against any `reserved-memory` node.
2. Ensure zero overlap against the active **bootloader framebuffer**.
3. Carve out ~**128 MiB** of contiguous clean RAM for:
   - `UEFI FD` (4–7 MiB, e.g., `0x52000000`, size `0x00700000`)
   - `BootInfo / Handoff` (64 KiB)
   - `PrePi Stack` (256 KiB)
   - `CPU Vectors` (64 KiB)
   - `UEFI Memory Pool` (64–120 MiB)

---

## 3. GIC (Generic Interrupt Controller)

Find the `interrupt-controller` node:

```c
interrupt-controller@0c000000 {
    compatible = "arm,gic-v3";
    reg = <0x00 0x0c000000 0x00 0x00040000>,  // GICD (Distributor Base)
          <0x00 0x0c040000 0x00 0x00100000>;  // GICR (Redistributor Base — GICv3)
};
```

- **GICv3:** record `gic_distributor_base` (**GICD**) and `gic_redistributor_base` (**GICR**).
- **GICv2:** record **GICD** and **GICC** (`gic_interface_base`), and set `gic_redistributor_base = 0x0`.

---

## 4. ARM Architectural Timer & Watchdog (WDT)

### Arch Timer
Locate the `timer` node:
```c
timer {
    compatible = "arm,armv8-timer";
    interrupts = <GIC_PPI 13 ...>, // Secure Phys
                 <GIC_PPI 14 ...>, // Non-Secure Phys (used in ACPI GTDT)
                 <GIC_PPI 11 ...>, // Virtual
                 <GIC_PPI 10 ...>; // Hypervisor
    clock-frequency = <13000000>;  // Common on MediaTek ARM64: 13 MHz (verify on your SoC!)
};
```
Record `timer_freq_hz` (if omitted from DTS, read `CNTFRQ_EL0` at runtime).

### Hardware Watchdog (WDT)
Many Android bootloaders leave the hardware Watchdog **running** with a 15–30 second timeout expecting Android's kernel to kick it. If UEFI neither disables nor kicks it, the device will **spontaneously reboot ~20 seconds after entering BIOS**! Locate `watchdog@` / `toprgu@` / `wdt@` in the DTS and verify the unlock/disable key from your kernel source.

---

## 5. CPU Topology (Cores & Clusters)

Locate the `cpus { ... }` block:
- Record `core_count` (e.g. `8`) and `cluster_count` (e.g. `2`: big.LITTLE).
- Record every core's exact `reg` (**MPIDR affinity**, e.g. `0x000`, `0x100`, ... or `0x000..0x005` + `0x100..0x101`) — these exact MPIDR values are mandatory in ACPI `MADT` so `PSCI CPU_ON` wakes all cores cleanly.

---

## 6. Initial Framebuffer (Display)

Inspect `chosen`, `reserved-memory`, or `simple-framebuffer`:
- `panel_width` and `panel_height` (true physical panel dimensions).
- `fb_base` (physical framebuffer address), pixel format (`BGRX8888` vs `RGBX8888`), and scanline stride.
- If the bootloader allocates the framebuffer dynamically every boot, plan for scanout-register probing (`dynamic_ovl`) as described in [Display, Framebuffer & GOP](../03-building-device-tree/display-and-gop-guide.md).

---

## 7. Debug UART (Serial Console)

Check `chosen { stdout-path = ...; }` to find the debug UART base (e.g., `uart0@11002000` or `serial@a90000`). If your board exposes motherboard UART pads, early serial output is the fastest way to debug PrePi and DXE before display/USB come up.

---

## Quick DTB-to-SAN_UEFI Extraction Table

| DTB Node / Property | Target SAN_UEFI Config File | Key(s) Filled |
|---|---|---|
| `/ compatible` | `device/<v>/<c>/board.sancfg` | `lk_contract.fdt_compatible` |
| `memory@` `reg` | `device/<v>/<c>/board.sancfg` & `MemoryMap.sancfg` | `memory.ram_base`, `memory.ram_size` |
| `reserved-memory` (`no-map`) | `MemoryMap/MemoryMap.sancfg` | Excluded from `Conv` (`Reserv` or omitted) |
| `interrupt-controller` `reg` | `socs/<soc>/soc.sancfg` | `gic_distributor_base`, `gic_redistributor_base` |
| `timer` `clock-frequency` & PPI | `socs/<soc>/soc.sancfg` & ACPI `GTDT` | `timer_freq_hz`, GSIV = `PPI + 16` |
| `watchdog@` / `toprgu@` | `socs/<soc>/soc.sancfg` | `wdt_base`, `wdt_disable_val` |
| `cpus` `reg` (MPIDR) | `socs/<soc>/soc.sancfg` & ACPI `MADT` | `core_count`, `cluster_count`, per-core MPIDR |
| `simple-framebuffer` / `/proc/iomem` | `device/<v>/<c>/board.sancfg` | `panel_width`, `panel_height`, `fb_base` |

---

**Previous:** [← Extracting Stock Firmware & DTB](extracting-stock-firmware.md) | **Next:** [Identifying Real Controllers →](identifying-controllers.md)
