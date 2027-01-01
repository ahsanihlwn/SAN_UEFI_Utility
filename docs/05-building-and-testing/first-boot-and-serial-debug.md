# First Boot on Hardware & Serial/USB Debugging

You have verified backups, built your Device Tree, passed all offline audits, and tested SAN UEFI I Setup UI in QEMU. Now it is time for **first boot on real silicon**.

---

## 1. Boot Safely: `fastboot boot` vs Guarded `flash-uefi`

### Option A: Volatile RAM Boot (Try This First!)
```bash
fastboot boot SAN_UEFI/out/<codename>/<rev>/boot-SAN-I-<codename>.img
```
- Writes **zero bytes** to internal flash.
- If the device hangs or stays black, simply hold **Power (~10–15 seconds)** to force reboot straight back to your working firmware.

### Option B: Guarded Flash to Active `boot_a` / `boot_b` Only
If your bootloader does not support `fastboot boot`:

```bash
# 1. Confirm active slot & product identity
fastboot getvar product
fastboot getvar current-slot

# 2. Dry-run safety check first (verifies ANDROID! magic & partition size limit without flashing):
python3 SAN_UEFI/agent/san_agent.py flash-boot --slot a SAN_UEFI/out/<codename>/<rev>/boot-SAN-I-<codename>.img

# 3. Pass --confirm to flash ONLY boot_a (or --slot b for boot_b) and reboot:
python3 SAN_UEFI/agent/san_agent.py flash-boot --slot a SAN_UEFI/out/<codename>/<rev>/boot-SAN-I-<codename>.img --confirm
```

> [!WARNING]
> During initial bring-up, set `setup_default = true` and `autoboot_enabled = false` in `board.sancfg` so the device lands straight in **SAN UEFI I Setup UI** instead of trying to boot an OS before storage is verified.

---

## 2. First-Boot Verification Checklist Inside SAN UEFI I Setup UI

When SAN UEFI I boots on screen, verify these items in order:

1. **Display & UI Orientation:** Does **SAN UEFI I Setup UI** appear cleanly in landscape without diagonal tearing, swapped colors, or stray diagnostic overlays?
2. **Entering Setup Without a Keyboard (Volume Down + Touch):**
   - Press/hold **Volume Down** during SAN UEFI I startup (or press **Delete** on a connected keyboard) to open **SAN UEFI I Setup UI** cleanly without needing a keyboard dock.
   - If your board provides `EFI_ABSOLUTE_POINTER_PROTOCOL` (touchscreen driver in `efi_modules.sancfg`), you can **tap tabs, rows, right-rail shortcuts (`F2 UEFI Shell`, `F10 Save`, `Esc Exit`), and the Exit modal** directly on screen (landscape coordinate rotation is handled automatically).
3. **Watchdog Stability:** Leave the device sitting idle in Setup UI for **at least 60 seconds**. If it spontaneously reboots after ~15–30 seconds, your hardware Watchdog (`wdt_base`) is still running!
4. **`MAIN` & `ABOUT` Pages:**
   - Confirm **`BIOS Vendor: RennsProject SAN I`**.
   - Confirm your **`Board Name`** and **`Maintainer`** from `board.sancfg`.
   - Note **`CurrentEL`** (`EL2` vs `EL1`)!
5. **Built-in UEFI Shell (`F2` or `BOOT -> Launch Built-in UEFI Shell`):**
   - Run `ver`, `memmap`, `map -r`, and `smbiosview -t 0` / `smbiosview -t 1` to confirm memory map, partitions, and SMBIOS identity.
6. **Clean Fastboot Round-Trip:**
   - Select **`BOOT -> Reboot to Fastboot`** (or run `fastboot` in Shell) and verify the device returns cleanly to MediaTek LK Fastboot!

---

## 3. Debugging Without a Screen: Serial UART & USB Agent

### Hardware UART Console
If the display stays black on your very first boot, connect a 1.8V USB-TTL UART adapter to your board's debug UART pads (`115200` or `921600` baud, 8N1) to read `PrePi` and `DXE` debug output directly.

### USB Agent (`san_agent.py`)
For boards equipped with a USB CDC console driver (`usb_console = true`), you can automatically catch UEFI startup from your PC and drop straight into the built-in UEFI Shell without pressing physical keys:

```powershell
# Start waiting on PC BEFORE rebooting the tablet
.\SAN_UEFI\agent.cmd devices

# Once connected, run UEFI Shell commands directly over USB
.\SAN_UEFI\agent.cmd shell "map -r"
```

---

**Previous:** [← Offline Audits & QEMU Testing](offline-audits-and-qemu.md) | **Next:** [6.1 Nested GPT Storage Layout (`userdata`) →](../06-deploying-os/storage-layout-nested-gpt.md)
