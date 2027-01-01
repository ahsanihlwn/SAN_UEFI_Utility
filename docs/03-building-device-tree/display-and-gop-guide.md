# Display, Framebuffer & GOP

Seeing the **SAN UEFI I splash logo** and **Setup UI** light up on your screen is the single biggest milestone of a new port. This page explains how **GOP (`EFI_GRAPHICS_OUTPUT_PROTOCOL`)** works in SAN UEFI I without breaking Windows or Linux handoff.

---

## Reusing the Bootloader's Active Framebuffer

Bringing up a MIPI-DSI panel, PHY, PLL, and display PMIC from scratch inside UEFI is massive per-panel work. Fortunately, the factory Stage-2 bootloader (**MediaTek LK**) **already initialized the panel** to show its splash screen!

`SAN_UEFI` simply:
1. Preserves the active framebuffer RAM region and display clocks/backlight.
2. Wraps that physical framebuffer in a standard **`EFI_GRAPHICS_OUTPUT_PROTOCOL` (GOP)** driver.

---

## Display Modes in `board.sancfg`

### Mode 1: `static_simplefb` (Recommended for New Ports)
Best when the bootloader places the framebuffer at a constant physical address every boot (common on many MediaTek devices with static simple-framebuffer handoff):

```toml
[display]
mode           = "static_simplefb"
panel_width    = 1080
panel_height   = 2400
fb_base        = 0x7D000000    # MUST match Display Framebuffer in MemoryMap.sancfg!
direct_gop     = true
ui_orientation = "landscape"   # "landscape" or "portrait"
shell_density  = "120x37"
```

### Mode 2: `dynamic_ovl` (Dynamic Scanout Register Probing)
Some bootloaders allocate the framebuffer address dynamically on each boot. In this mode, a board handoff driver reads the active scanout address, dimensions, and stride straight from the display controller's OVL/DPU registers and publishes a truthful GOP.

---

## Golden Rule: Truthful Physical GOP vs App-Local UI Rotation

> [!IMPORTANT]
> **Never falsify the Physical GOP dimensions (e.g., swapping `1200×1920` to `1920×1200` on the public GOP protocol)!**
> Windows `BasicDisplay`/WDDM and Linux `efifb` write directly to `FrameBufferBase` using the reported `HorizontalResolution` and `PixelsPerScanLine`. Lying in GOP causes diagonal tearing, corrupted video, or BSODs.

How **SAN UEFI I Setup UI (`SANIUI2.EFI`)** solves Landscape ergonomics cleanly on portrait panels:
1. **Physical GOP** stays 100% truthful to the real silicon panel (`1200×1920`, true hardware stride).
2. **SAN UEFI I Setup UI (`SanIGfx2D.c`)** and **Built-in Shell (`SanIShellHost.c`)** rotate 90° **locally in software** while you interact with Setup or Shell.
3. The instant you boot an OS, app-local rotation stops and the unmodified Physical GOP is handed straight to the OS loader.

---

## Common Display Issues & Fixes

| Symptom | Likely Root Cause | Fix |
|---|---|---|
| Black screen even though serial/USB shows UEFI running | Wrong `fb_base`, or framebuffer mapped `WRITE_BACK` instead of `UNCACHED_UNBUFFERED` | Verify address from `/proc/iomem` & set `UNCACHED_UNBUFFERED` |
| Diagonal / skewed / split image | **`PixelsPerScanLine` (stride)** does not match hardware row alignment (e.g., `1080` width with `1088` or `1152` stride) | Inspect `stride` in DTB `simple-framebuffer` (`stride = bytes_per_line / 4`) |
| Red and blue channels swapped (blue faces) | `RGBX` vs `BGRX` pixel format mismatch | Switch GOP `PixelFormat` (`PixelBlueGreenRedReserved8BitPerColor` vs `PixelRedGreenBlueReserved8BitPerColor`) |
| Screen lights up, then reboots after ~15–20 seconds | Hardware **Watchdog (WDT)** still armed from bootloader | Populate `wdt_base` / `wdt_disable_val` in `soc.sancfg` |

---

**Previous:** [← Writing the Memory Map](memory-map-guide.md) | **Next:** [BootShim & Android `boot.img` →](bootshim-and-bootimg.md)
