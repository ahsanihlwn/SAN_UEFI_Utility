# Display, Framebuffer & GOP

Seeing the **SAN I splash logo** and **Setup UI** light up on your screen is the single biggest milestone of a new port. This page explains how **GOP (`EFI_GRAPHICS_OUTPUT_PROTOCOL`)** works in SAN I without breaking Windows or Linux handoff.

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

How **SAN I Setup UI (`SANIUI2.EFI`)** solves Landscape ergonomics cleanly on portrait panels:
1. **Physical GOP** stays 100% truthful to the real silicon panel (`1200×1920`, true hardware stride).
2. **UI v2 (`SanIGfx2D.c`)** and **Built-in Shell (`SanIShellHost.c`)** rotate 90° **locally in software** while you interact with Setup or Shell.
3. The instant you boot an OS, app-local rotation stops and the unmodified Physical GOP is handed straight to the OS loader.

---

## Customizing the Boot Splash Logo (`SANILOGO` v1)

![SAN I Boot Splash](/screenshots/san_splash.png)

During startup, `SanISplashLib` loads the UEFI boot splash logo from the Firmware Volume RAW asset with GUID **`782E3744-E743-4EAB-9E2A-999D9DFA4D71`** (`SAN_UEFI/core/SanCorePkg/Resources/rennsproject_logo_a8.bin`), automatically rotates it into landscape on portrait panels, centers it cleanly (`<= 75%` logical width and `<= 33%` logical height), and renders a compact 2-digit hex stage code in the bottom-right corner.

### Binary Format (`SANILOGO` v1)

| Offset | Size | Field | Description |
|---|---|---|---|
| `0x00` | `8 B` | `Magic` | ASCII `"SANILOGO"` |
| `0x08` | `4 B` | `Version` | `uint32_le = 1` |
| `0x0C` | `4 B` | `Width` | `uint32_le` (`1..4096`) |
| `0x10` | `4 B` | `Height` | `uint32_le` (`1..4096`) |
| `0x14` | `W × H` B | `Pixels` | 8-bit luminance (`0x00` = black, `0xFF` = white) |

### Replacing the Splash Logo (PNG/BMP or Raw RGB565 `.bin`)

Use the built-in **`SAN_UEFI/tools/san_make_splash.py`** converter (supports both standard PNG/BMP images and raw little-endian RGB565 `.bin` assets):

```bash
# Option A: Convert a raw RGB565 binary (e.g. 851x225)
python3 SAN_UEFI/tools/san_make_splash.py \
    SAN_851x225_rgb565.bin \
    SAN_UEFI/core/SanCorePkg/Resources/rennsproject_logo_a8.bin \
    --rgb565 851x225 \
    --preview-png splash_preview.png

# Option B: Convert a transparent or black-background PNG image
python3 SAN_UEFI/tools/san_make_splash.py \
    my_logo.png \
    SAN_UEFI/core/SanCorePkg/Resources/rennsproject_logo_a8.bin \
    --preview-png splash_preview.png
```

After replacing the asset, rebuild your firmware with `python3 SAN_UEFI/san.py build-uefi --revision <rev>` so `GenFv` packs the updated splash into `FVMAIN_COMPACT`.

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
