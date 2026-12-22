# Extracting Stock Firmware & DTB

**The #1 rule of ARM64 UEFI porting:**

> [!CAUTION]
> **Never guess MMIO addresses, IRQ numbers, GPIOs, or RAM ranges!**
> Every hardware address placed into `board.sancfg`, `soc.sancfg`, `MemoryMap.sancfg`, and ACPI tables **must** be derived from real evidence: your target's stock DTB/FDT, stock firmware images (`boot.img` / `vendor_boot.img` / `dtbo.img`), GPL kernel sources, and SoC documentation.

---

## 1. Where to Find the Stock DTB (Device Tree Blob)

Modern Android devices store the DTB in one of four places:

| Source | When to Use | Why It Helps |
|---|---|---|
| **Runtime `/sys/firmware/fdt`** *(Best!)* | Device can boot Recovery (ADB root) or rooted Android | Contains the **final bootloader-patched FDT** — already populated with actual RAM banks, active framebuffer, and applied board overlays |
| **`boot.img` (v0 / v1 / v2)** | Older / non-GKI Android devices | DTB lives in the `dtb` section or appended to `Image.gz-dtb` |
| **`vendor_boot.img` (v3 / v4)** | Android 11+ GKI devices | `boot.img` v3/v4 no longer carries DTB; it moved to `vendor_boot.img` + `dtbo.img` |
| **Vendor GPL Kernel Source** | Register offsets, clock IDs, PHY & reset sequences | Check `arch/arm64/boot/dts/<vendor>/` and `drivers/` |

---

## 2. Pulling the Runtime FDT & Memory Layout (Read-Only)

From Recovery or rooted Android over ADB:

```bash
# Pull the live bootloader-patched FDT
adb pull /sys/firmware/fdt stock_runtime.dtb

# Pull live memory map, cmdline, and partition layout (strictly read-only)
adb shell cat /proc/iomem > stock_iomem.txt
adb shell cat /proc/cmdline > stock_cmdline.txt
adb shell cat /proc/partitions > stock_partitions.txt
adb shell ls -la /dev/block/by-name/ > stock_byname.txt
```

> [!TIP]
> `/proc/iomem` is pure gold: it shows exact `System RAM` spans, active peripheral MMIO bases, and regions reserved by TF-A, TrustZone, hypervisors, and modems.

---

## 3. Unpacking `boot.img`, `vendor_boot.img`, and `dtbo.img` Offline

If working offline from a stock firmware archive:

```bash
# Install standard Linux/WSL2 tools
sudo apt update && sudo apt install -y device-tree-compiler python3

# Unpack using AOSP unpack_bootimg.py
python3 unpack_bootimg.py --boot_img stock_boot.img --out unpacked_boot/
python3 unpack_bootimg.py --boot_img stock_vendor_boot.img --out unpacked_vboot/
```

Record these critical parameters from `unpack_bootimg.py` output:
- **`boot_img_header_version`**: `0`, `1`, `2`, `3`, or `4` → must match `boot_image.header_version` in `board.sancfg`.
- **`page_size`**: typically `2048` or `4096` → must match `boot_image.page_size`.
- **Kernel compression**: check whether `unpacked_boot/kernel` starts with gzip (`1F 8B`), LZ4, or raw ARM64 `ARMd` (`file unpacked_boot/kernel`).

---

## 4. Decompiling `.dtb` into Human-Readable `.dts`

```bash
dtc -I dtb -O dts -o stock_runtime.dts stock_runtime.dtb
```

If a `dtb` blob contains **multiple concatenated DTBs** (common in `vendor_boot` / `dtbo`), split them by scanning for the FDT magic `0xD00DFEED`:

```bash
python3 -c "
data = open('unpacked_vboot/dtb', 'rb').read()
off, idx = 0, 0
while True:
    pos = data.find(b'\xd0\x0d\xfe\xed', off)
    if pos < 0: break
    size = int.from_bytes(data[pos+4:pos+8], 'big')
    open(f'dtb_{idx}.dtb', 'wb').write(data[pos:pos+size])
    print(f'dtb_{idx}.dtb offset=0x{pos:x} size={size}')
    off = pos + size; idx += 1
"
```

---

**Previous:** [← Mandatory Backups & Safety](../01-getting-started/backup-and-safety.md) | **Next:** [Reading the DTB & Memory Map →](reading-dtb-and-memory-map.md)
