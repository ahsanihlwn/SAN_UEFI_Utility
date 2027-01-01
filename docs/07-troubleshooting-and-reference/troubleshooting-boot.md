# Troubleshooting Boot & Firmware

When a new ARM64 UEFI port fails to boot, narrow down **which boot stage** stopped first instead of guessing randomly.

---

## Quick Diagnostic Matrix

| Symptom | Stage That Failed | Most Common Root Causes | Fix |
|---|---|---|---|
| **Instantly returns to Fastboot** (in < 1 second) | Stage-2 Bootloader (**MediaTek LK**) | Wrong `boot_image.header_version` (v0–v4), wrong `page_size`, or unsupported kernel `compression` | Compare `unpack_bootimg.py` output of `stock_boot.img` against `[boot_image]` in `board.sancfg` |
| **Black screen, zero UART output, no USB** | `BootShim` or `PrePi` | `fd_base` overlaps `reserved-memory` (`no-map` TEE/ATF/Modem), wrong `ram_base`, or bad MMU attribute (`NS_DEVICE` missing on MMIO!) | Re-check `stock_iomem.txt` & `MemoryMap.sancfg`; ensure zero overlap with any `no-map` node |
| **Stuck right after PrePi / never enters DXE drivers** | `DxeCore` | **PIE `ET_DYN` DxeCore!** Modern Clang/LLD emitted dynamic relocs that `GenFw` skipped, leaving `gEventSignalQueue` zeroed! | Ensure `-Wl,--no-pie` is passed and `DxeCore` passes `SAN_UEFI/tools/san_pe_audit.py` (`ET_EXEC` + `DIR64` fixups — run automatically by `san.py`) |
| **Stuck permanently at stock vendor logo, zero USB CDC** | `APRIORI DXE` / Timer IRQ | A GIC handoff driver (`GicHandoffDxe`) ran **after** `TimerDxe` in `APRIORI DXE`, stopping `cntp_ctl_el0` and disabling timer PPI 30! | Verify in `SanTarget.fdf` that `GicHandoffDxe` appears **after** `ArmGicDxe`/`CpuDxe` and **strictly before** `TimerDxe` |
| **Splash / UI appears, then reboots after ~15–30 s** | Hardware Watchdog (WDT) | Bootloader left WDT armed and UEFI never disabled or kicked it | Set verified `wdt_base` & `wdt_disable_val` in `socs/<soc>/soc.sancfg` |
| **Screen stays black, but UART/USB Shell works!** | Display / GOP | Wrong `fb_base`, wrong `PixelsPerScanLine`, or framebuffer mapped `WRITE_BACK` instead of `UNCACHED_UNBUFFERED` | Match `fb_base` from live `/proc/iomem` & set `arm_attributes = "UNCACHED_UNBUFFERED"` |
| **UI crashes or shows garbled text in Shell** | Console / Font / TPL | `ConOut` modified without refreshing `gST->Hdr.CRC32`, or invalid GOP stride | Use `SanIShellHost.c` untouched and verify Physical GOP stride matches hardware |
| **`san.py validate` fails with schema/memory error** | Config Validator | Missing required key, overlapping memory region, duplicate `_HID`, or missing module file | Read the exact error line printed by `san.py validate` and compare against `device/_template/board_sample/` |

---

## Emergency Recovery When a Candidate `boot.img` Hangs

1. Hold **Power + Volume Down** (or your device's hardware Fastboot key combo) for ~10–15 seconds until Fastboot appears.
2. Verify connection:
   ```bash
   fastboot devices
   fastboot getvar current-slot
   ```
3. Flash your **known-good rollback image** to `boot_a` ONLY:
   - If `userdata` holds Windows → flash your last working `boot-SAN-I-<codename>.img`!
   - If returning to Android → flash your backed-up `stock_boot.img` (and `fastboot -w` only if wiping Windows).
4. **Stop-After-Three Rule:** If 3 builds fail with the same symptom and no new log evidence, pause flashing and verify your `DxeCore` relocation audit, `MemoryMap.sancfg`, and QEMU AAVMF run offline first.

---

**Previous:** [← Booting Linux & Other OSes](../06-deploying-os/booting-linux-and-other-os.md) | **Next:** [Troubleshooting Storage & USB →](troubleshooting-storage-usb.md)
