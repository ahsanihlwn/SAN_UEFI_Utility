# Troubleshooting Storage & USB

Storage geometry mismatches and USB transport quirks account for the majority of OS deployment headaches. Use this checklist to isolate them rapidly.

---

## 1. UEFI Shell (`map -r`) Sees No `FS0:` / Nested GPT Partitions Missing

| Symptom | Root Cause | Fix |
|---|---|---|
| `BLK0:` appears, but **no `FS0:` (FAT32 ESP)** is mounted | **Sector Size Mismatch (`4096 B` vs `512 B`)!** A 512-byte GPT image was written to a 4096-byte UFS `userdata` partition (GPT header sits at byte `512` instead of `4096`)! | Confirm `logical_block_size` (`4096` for UFS, `512` for eMMC), set `storage.sector_bytes` in `board.sancfg`, and rebuild your Nested GPT with the matching sector size |
| `UserdataView` / GPT validator reports `EFI_COMPROMISED_DATA` | Missing Protective MBR (`0x55AA` / `0xEE` at LBA 0) or Backup GPT does not sit at exact `LastLBA` of `userdata` | Re-verify live Outer GPT first; never overwrite Outer GPT! Rebuild Nested GPT with matching total LBAs |
| UFS returns `CHECK CONDITION` / `Sense Key 0x06` (Unit Attention) on first `TEST UNIT READY` | Normal power-on / reset state of UFS LUNs — the first TUR after reset returns Unit Attention! | Retry TUR cleanly (up to 3–5 bounded attempts) before treating as a fatal storage error |
| Storage fails only after pressing Delete late and retrying OS boot | Attempting to reset the UFS host controller **underneath an already-resident BlockIO driver** | Do not re-reset an already-initialized UFS controller in the same UEFI session; perform a cold reset or reuse the existing BlockIO handle |

---

## 2. High-Speed USB Deployment Issues

### Windows `Get-Disk` Shows No USB Drive in Virtual Disk (UMS) Mode
1. Verify Recovery ConfigFS bound `by-name/userdata` cleanly:
   ```bash
   adb shell 'cat /config/usb_gadget/g1/UDC; cat /config/usb_gadget/g1/functions/mass_storage.0/lun.0/file'
   ```
   Confirm `UDC` is non-empty and `lun.0/file` points to your real `userdata` partition (never a whole physical disk).
2. Open Windows **Disk Management** (`diskmgmt.msc`) — if the disk shows **Offline**, bring it online (`Set-Disk -Number <N> -IsOffline $false`), and connect your USB cable directly to a motherboard port.
3. Always double-check `BusType -eq 'USB'` and `-not $_.IsSystem` before running `Clear-Disk`!

### `fastboot flash userdata <simg>` Fails on Multi-Gigabyte Sparse Images
- **Cause:** Some vendor LK fastboot bootloaders reject sparse `DONT_CARE` seeks past 32-bit byte boundaries (> 4 GiB) or have a tiny `max-download-size`.
- **Workarounds:**
  1. Check `fastboot getvar max-download-size`.
  2. Keep `vhdx_gib = 14` or `16` (the compact auto-extending image only streams ~7–9 GiB non-zero data).
  3. If your LK still rejects sparse writes > 4 GiB on `userdata`, switch cleanly to **[Deploy Path 1: Virtual Disk / UMS](../06-deploying-os/deploy-virtual-disk-ums.md)** via `Setup-RecoveryUms.sh` — kernel Linux USB Mass Storage has zero 4 GiB limit!

### `SAN_UEFI` USB Agent (`agent.cmd devices`) Never Detects the Tablet
- Ensure you started `agent.cmd devices` **before** rebooting the tablet so the PC catches the early startup handshake window.
- Verify Windows Device Manager shows a USB Serial (CDC ACM) `COMx` port matching `usb_agent.usb_instance_suffix` in `board.sancfg`.
- Remember: the UEFI USB CDC console **stops at `ExitBootServices()`** — it is a pre-boot firmware tool, not a Windows runtime bridge.

---

**Previous:** [← Troubleshooting Boot & Firmware](troubleshooting-boot.md) | **Next:** [Troubleshooting Windows ARM64 BSODs →](troubleshooting-windows-bsod.md)
