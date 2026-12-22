# Identifying Real Hardware Controllers

Every MediaTek phone or tablet pairs the main SoC with a different combination of external chips (touchscreen IC, battery charger, audio amplifier, Type-C CC controller, camera sensors, display panel). **Never assume two devices with the same SoC use the same external controllers!**

Always name your ACPI devices, source directories, and OS drivers after the **real silicon vendor & controller** rather than a phone's marketing model — that way drivers remain clean and reusable whenever two boards share the same IC.

---

## Discovering Real Silicon from Android / Recovery

Inspect your decompiled `stock_runtime.dts` and run read-only sysfs checks from Recovery/Android:

| Subsystem | Where to Inspect in DTS / Sysfs | What to Record |
|---|---|---|
| **Storage (UFS / eMMC)** | `ufshc@` / `mmc@`, `cat /sys/block/sda/queue/logical_block_size` | Controller type (`UFSHCI` vs `SDHCI/MSDC`), MMIO base, IRQ, and **logical sector size** (`4096 B` vs `512 B`) |
| **GPU** | `mali@` / `gpu@` / `mfg@` | GPU architecture/generation, MMIO base, power domain, and DVFS clock table |
| **Touchscreen & Stylus** | Child nodes of `spi@` / `i2c@`, `cat /proc/bus/input/devices` | Touch IC `compatible` string, parent SPI/I2C bus + CS/slave address, reset & interrupt GPIOs |
| **Battery, PMIC & Charger** | `pmic`, `charger@`, `gauge`, `/sys/class/power_supply/*/uevent` | PMIC model, PWRAP/SPMI bus, external I2C charger IC + 7-bit address, sense resistor / calibration |
| **USB & Type-C CC** | `usb@` / `musb@` / `ssusb@` + `tcpc@` / Type-C node | USB controller IP, PHY base, and Type-C PD/CC controller IC + I2C address |
| **Audio Codec & Amp** | `sound`, `afe@`, codec & smart-amp child nodes | AFE/I2S base, PMIC audio codec, external I2C speaker amplifier(s), and routing |
| **Wi-Fi & Bluetooth** | `connsys` / `wcn` / `sdio` / `pcie@` + `/vendor/firmware/` | Integrated wireless combo chip ID, host interface, and firmware filenames |
| **Camera ISP & Sensors** | `/vendor/lib64/camera/`, `camsys` / `isp@` + sensor I2C nodes | ISP version, CSI-2 lanes, sensor IC IDs, and power/clock sequencing |
| **Buttons & Keyboard Dock** | `gpio-keys`, `pmic-keys`, UART/I2C dock nodes | Physical key polarity/GPIOs and dock bus interface |

---

## Recording the 5-Point Hardware Contract per Controller

Before writing any UEFI driver, ACPI SSDT, or OS driver, document these 5 verified facts from your own device's DTB and kernel source:

1. **MMIO Base & Size** — verify it is **100% disjoint** from every other ACPI device!
2. **Interrupt Vector (DTB → ACPI GSIV Conversion):**
   > [!TIP]
   > Linux Device Trees specify `GIC_SPI` (`0`) interrupts relative to SPI 0, whereas **ARM64 ACPI** uses **GSIV (Global System Interrupt Vector)**:
   > - DTB `GIC_SPI N` = **`N + 32`** in ACPI!
   > - DTB `GIC_PPI N` = **`N + 16`** in ACPI!
   >
   > Forgetting `+ 32` is the #1 bug when translating DTB interrupts into ACPI!
3. **Parent Bus & Slave Address** (I2C bus + 7-bit slave address, SPI bus + chip select, PWRAP/SPMI).
4. **Clocks, Resets & Power Rails** — check whether LK leaves the block powered/clocked or whether the driver must ungate it safely.
5. **Required Firmware Blobs** (e.g., wireless ROM patches or touch firmware) — record exact filenames from `/vendor/firmware/` and avoid redistributing proprietary vendor blobs in public source repos if their license forbids it.

---

**Previous:** [← Reading the DTB & Memory Map](reading-dtb-and-memory-map.md) | **Next:** [Boot Chain, EL2 & Multi-Core SMP →](boot-chain-el2-and-smp.md)
