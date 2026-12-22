# Writing the Memory Map (`MemoryMap.sancfg`)

Your memory map tells EDK II PrePi **which physical RAM and MMIO ranges to map into the MMU** and tells UEFI **which RAM is safe to hand out to operating systems via `GetMemoryMap()`**. A single wrong attribute or overlapping range causes instant PrePi Data Aborts or post-`ExitBootServices()` BSODs.

---

## Choosing a Mode: `static_table` vs `dynamic_fdt`

| Mode | When to Choose | Advantage |
|---|---|---|
| **`static_table`** *(Start here!)* | Almost all **new board ports** and initial bring-up | Just write `MemoryMap/MemoryMap.sancfg`; `san_codegen.py` auto-generates `PlatformMemoryMapLib.c` & `.inf` — zero C code required! |
| **`dynamic_fdt`** | Mature ports shipping across multiple RAM SKUs (e.g., 4 / 6 / 8 / 12 GiB) | Reads RAM banks and `reserved-memory` dynamically from bootloader FDT on every boot |

---

## Writing `MemoryMap/MemoryMap.sancfg`

```toml
# SPDX-License-Identifier: BSD-2-Clause-Patent
# Every base & size MUST be derived from stock_runtime.dts + /proc/iomem!

# 1. SoC Peripheral MMIO Space (GIC, UART, Timer, UFS, USB, Display)
#    MUST use resource_type = "MMAP_IO", memory_type = "MmIO", arm_attributes = "NS_DEVICE"
[[region]]
name               = "SoC Peripherals"
base               = 0x00000000
size               = 0x20000000
hob_option         = "AddDev"
resource_type      = "MMAP_IO"
resource_attribute = "UNCACHEABLE"
memory_type        = "MmIO"
arm_attributes     = "NS_DEVICE"

# 2. Low Conventional RAM (below TEE/TF-A reserved hole)
[[region]]
name               = "System RAM Low"
base               = 0x40000000
size               = 0x07000000
hob_option         = "AddMem"
resource_type      = "SYS_MEM"
resource_attribute = "SYS_MEM_CAP"
memory_type        = "Conv"
arm_attributes     = "WRITE_BACK"

# 3. Protected TEE / TF-A / Modem Regions — NEVER mark as Conv!
[[region]]
name               = "TEE / TrustZone Reserved"
base               = 0x47000000
size               = 0x04000000
hob_option         = "AddMem"
resource_type      = "SYS_MEM"
resource_attribute = "SYS_MEM_CAP"
memory_type        = "Reserv"
arm_attributes     = "WRITE_BACK"

# 4. UEFI FD + Stack + Vectors + Pool (must align with [memory] in board.sancfg)
[[region]]
name               = "UEFI FD"
base               = 0x52000000
size               = 0x00700000
hob_option         = "AddMem"
resource_type      = "SYS_MEM"
resource_attribute = "SYS_MEM_CAP"
memory_type        = "BsData"
arm_attributes     = "WRITE_BACK"

# 5. Display Framebuffer — MUST be UNCACHED_UNBUFFERED (Write-Combine) to avoid black/striped output!
[[region]]
name               = "Display Framebuffer"
base               = 0x7D000000
size               = 0x02000000
hob_option         = "AddMem"
resource_type      = "SYS_MEM"
resource_attribute = "UNCACHEABLE"
memory_type        = "Reserv"
arm_attributes     = "UNCACHED_UNBUFFERED"

# 6. High Conventional RAM (free DRAM handed to OS)
[[region]]
name               = "System RAM High"
base               = 0x80000000
size               = 0x180000000
hob_option         = "AddMem"
resource_type      = "SYS_MEM"
resource_attribute = "SYS_MEM_CAP"
memory_type        = "Conv"
arm_attributes     = "WRITE_BACK"
```

---

## Anti-Crash ARM64 Cache & Region Reference Table

| Region Purpose | `hob_option` | `memory_type` | `arm_attributes` | Critical Rule |
|---|---|---|---|---|
| **SoC MMIO Peripherals** | `AddDev` (`MMAP_IO`) | `MmIO` | **`NS_DEVICE`** | Never cache registers — `WRITE_BACK` causes instant silent hangs! |
| **Display Framebuffer** | `AddMem` (`SYS_MEM`) | `Reserv` | **`UNCACHED_UNBUFFERED`** | `WRITE_BACK` traps pixels in CPU cache (black/striped screen)! |
| **Normal Free RAM** | `AddMem` (`SYS_MEM`) | `Conv` | **`WRITE_BACK`** | Keep ≥ 1 GiB below `0x100000000` (4 GiB) for early 32-bit DMA! |
| **UEFI FD / Boot Services** | `AddMem` (`SYS_MEM`) | `BsCode` / `BsData` | **`WRITE_BACK`** | Must match `[memory]` in `board.sancfg` with zero overlap! |
| **TEE / TF-A / Modem (`no-map`)** | `AddMem` (`MEM_RES` or omit) | `Reserv` | **`WRITE_BACK`** | **NEVER** mark `Conv`! Omit completely if protected by EMI/MPU firewall. |

---

**Previous:** [← Creating a SoC Profile](creating-soc-profile.md) | **Next:** [Display, Framebuffer & GOP →](display-and-gop-guide.md)
