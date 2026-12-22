# Creating a Reusable SoC Profile (`soc.sancfg`)

> [!IMPORTANT]
> **Currently Supported: MediaTek ARM64 (`ARMv8-A`) SoCs ONLY.**
> If your MediaTek SoC already exists under `SAN_UEFI/socs/` (for example `socs/<soc_id>/soc.sancfg`), **do not duplicate it** — simply reference `soc = "<soc_id>"` in your `board.sancfg`.

If you are introducing a **new MediaTek ARM64 SoC** (such as another Helio G-series or Dimensity `mt6xxx` chip), create `SAN_UEFI/socs/<soc_id>/soc.sancfg`.

---

## Template: `SAN_UEFI/socs/<soc_id>/soc.sancfg`

```toml
# SPDX-License-Identifier: BSD-2-Clause-Patent
# Reusable MediaTek SoC hardware contract shared by all boards on <SOC_NAME>

[soc]
soc_id                 = "mt6xxx"
soc_name               = "MediaTek <Model> (MT6XXX)"
cpu_brand              = "MediaTek(TM) ARM64"
arch                   = "AARCH64"
core_count             = 8
cluster_count          = 2

# Generic Interrupt Controller (GIC) — MUST come from stock DTB!
gic_distributor_base   = 0x0C000000        # GICD
gic_redistributor_base = 0x0C040000        # GICR (set 0x0 for GICv2)
gic_cpu_interface_base = 0x0               # GICC (GICv2 only; 0x0 for GICv3)

# ARM Architectural Timer (Hz) — from DTB `timer` node or CNTFRQ_EL0
timer_freq_hz          = 13000000          # Typical on MediaTek ARM64: 13 MHz (verify in DTS!)

# MediaTek TOPRGU Hardware Watchdog & Debug UART
wdt_base               = 0x10007000
wdt_disable_val        = 0x22000000
uart_base              = 0x11002000

# Base Silicon EDK II DSC include for this MediaTek SoC family
soc_dsc                = "Silicon/MediaTek/<SOC>Pkg/<SOC>.dsc"
```

---

## MediaTek ARM64 SoC Contract Checklist

| Parameter | Typical MediaTek ARM64 Value | Where to Verify on Your Device |
|---|---|---|
| **Stage-2 Bootloader** | **LK** (Little Kernel) | Stock `lk.img` / Fastboot |
| **GIC (`GICD` / `GICR`)** | GICv3 (often `0x0C000000` / `0x0C040000`, varies by SoC!) | `interrupt-controller` node in `stock_runtime.dts` |
| **Arch Timer (`CNTFRQ`)** | Commonly `13 MHz` (`13000000` Hz) | `timer` node in `stock_runtime.dts` or `CNTFRQ_EL0` |
| **Watchdog (`TOPRGU`)** | Often `0x10007000` (unlock key `0x22000000`) — **left armed by LK!** | `toprgu@` / `watchdog@` node in `stock_runtime.dts` |
| **EL2 vs EL1 (GenieZone)** | Many stock LK builds load GZ at EL2 and drop to EL1 | Inspect `CurrentEL` on UI v2 **MAIN** page |
| **Hardware Unbrick** | **BROM / Preloader** (`mtkclient` / SP Flash Tool) | Test BROM handshake *before* any bootloader edits |

---

## Platform Support Roadmap

| SoC Family | Status | Notes |
|---|---|---|
| **MediaTek ARM64 (`ARMv8-A`)** | **Supported** | Active focus of RennsProject SAN I (`BootShim`, `PrePi`, `Silicon/MediaTek`, ACPI) |
| **Qualcomm Snapdragon** | **Not Supported Yet** | Architecture stays modular for future expansion, but ABL/QCOM SoC support is not implemented |
| **Samsung Exynos / UNISOC / Others** | **Not Supported Yet** | Not implemented yet |

> [!WARNING]
> **Never blindly copy `gic_distributor_base`, `gic_redistributor_base`, or `wdt_base` from one MediaTek SoC to another!** Always verify every base address against your exact target's `stock_runtime.dts`.

---

**Previous:** [← Configuring `board.sancfg`](configuring-board-sancfg.md) | **Next:** [Writing the Memory Map (`MemoryMap.sancfg`) →](memory-map-guide.md)
