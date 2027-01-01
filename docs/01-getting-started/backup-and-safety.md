# Mandatory Backups & Anti-Brick Safety

Before running your first `fastboot flash` or formatting `userdata` for Windows, treat this page as mandatory. Losing per-device calibration or NV/IMEI partitions is **permanent** — downloading a stock ROM from the internet will NOT bring them back.

> [!CAUTION]
> **NEVER flash, erase, or repartition any of the following during UEFI porting or OS deployment:**
> - **Identity / Baseband / NV:** `nvram`, `nvdata`, `nvcfg`, `proinfo`, `persist`, `protect1`, `protect2`, `otp`, `flashinfo`, `efs`, `modemst1`, `modemst2`, `fsg`, `fsc`
> - **Critical Boot / Android System:** `preloader*`, `lk*`, `super`, `vendor_boot*`, `vbmeta*`, `tee*`, `gz*`, `seccfg`
> - **Physical Outer GPT:** Never alter the factory outer GPT! SAN UEFI I isolates Windows inside a **Nested GPT within `userdata` only**.

---

## Mandatory Backup Checklist (Store Safely Off-Device — NEVER Commit to Git!)

| Backup Asset | Why It Matters | How to Collect |
|---|---|---|
| **1. Stock `boot_a` / `boot_b`** | Instant return to stock Android | Extract from official stock ROM or dump via Recovery/ADB/BROM (`dd if=/dev/block/by-name/boot_a`) |
| **2. Stock `lk_a` / `lk_b`** | Essential before any bootloader/EL2 research | Dump via BROM (`mtkclient`) or Recovery prior to any bootloader work |
| **3. Physical Outer GPT** | Proves exact `userdata` boundaries & verifies NV partitions never moved | `sgdisk --print /dev/block/sda` + dump first/last 64 sectors of every LUN |
| **4. Identity / NV Partitions** | Holds IMEI, Wi-Fi/BT MACs, serial number, sensor/display/battery calibration | Dump via Recovery root ADB or MediaTek BROM (`mtkclient`), and record **SHA-256** hashes |
| **5. Stock `vendor_boot` & `dtbo`** | Primary source of authentic DTB & recovery rollback | Extract from stock firmware package |

---

## Safe Firmware Testing Discipline

1. **Test via `fastboot boot` First (When Supported by Bootloader):**
   ```bash
   fastboot boot boot-SAN-I-<codename>.img
   ```
   This boots your candidate purely from RAM — if it hangs, hold Power to reboot straight back into your known-good firmware.
2. **Always Keep a Verified Rollback Checkpoint When Flashing:**
   - Check the active slot first:
     ```bash
     fastboot getvar current-slot
     ```
   - Flash **only** `boot_a` (or your verified active slot). Never touch `vendor_boot`, and never overwrite both slots before verifying the new build.
   - Keep the exact file & SHA-256 hash of your last working `boot-SAN-I` image as your immediate UEFI rollback.
3. **The Stop-After-Three Rule:**
   - If **3 consecutive boot attempts fail** without new diagnostic evidence (UART log, USB log, or QEMU trace), **stop flashing**. Analyze the root cause offline before producing another build.

---

## Clean Rollback Back to Stock Android

Because **SAN UEFI I** places Windows inside a **Nested GPT inside `userdata`** without touching the Outer GPT or `super`, returning to stock Android takes 4 commands:

```bash
# 1. Enter Fastboot (hardware keys or "Reboot to Fastboot" inside SAN UEFI I Setup UI)
fastboot getvar current-slot

# 2. Restore your backed-up stock Android boot image
fastboot flash boot_a stock_boot.img

# 3. Reformat userdata back to stock Android filesystem
#    WARNING: This wipes the Windows installation inside userdata!
fastboot -w

# 4. Reboot into stock Android
fastboot reboot
```

> [!NOTE]
> To roll back a broken `SAN_UEFI` update **without erasing Windows**, flash your previous known-good `boot-SAN-I` image to `boot_a` — **do NOT** flash stock Android `boot.img` and **do NOT** run `fastboot -w` while `userdata` contains Windows!

---

**Previous:** [← Hardware Limitations](hardware-limitations.md) | **Next:** [2.1 Extracting Stock Firmware & DTB →](../02-gathering-hardware-info/extracting-stock-firmware.md)
