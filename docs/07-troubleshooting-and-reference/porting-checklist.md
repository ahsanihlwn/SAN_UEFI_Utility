# Device Tree Release Checklist (Maintainer Quality Gate)

Before publishing a new board Device Tree (`SAN_UEFI/device/<vendor>/<codename>/`) or submitting a pull request to the SAN UEFI I ecosystem, verify **every checkbox** below honestly!

---

## 1. Configuration & Architecture Hygiene
- [ ] Board lives cleanly inside `SAN_UEFI/device/<vendor>/<codename>/` (zero modifications to `Common/edk2` or `SAN_UEFI/core/`).
- [ ] `board.sancfg` has a unique freshly generated `platform_guid`, accurate `device_name`, and non-empty `maintainer`.
- [ ] `storage.sector_bytes` is accurately set (`4096` for UFS `4Kn` or `512` for eMMC).
- [ ] `device/<vendor>/<codename>/README.md` documents verified hardware provenance (stock firmware version, DTB source, tested RAM/storage SKU, and honest list of working vs unsupported features).

## 2. Offline Verification (Mandatory Before Any Hardware Claim)
- [ ] `python3 SAN_UEFI/san.py --device <vendor>/<codename> validate` passes with exit code `0`.
- [ ] `python3 -m unittest discover -s SAN_UEFI/tests -p "test_*.py" -v` passes 100%.
- [ ] `DxeCore` compiled as `ET_EXEC` (`-Wl,--no-pie`) with non-zero `DIR64` base relocations verified.
- [ ] All `.asl`/`.aml` tables compile cleanly with `iasl -we` (zero warnings) and pass disjoint `_HID` + MMIO overlap audits.
- [ ] `boot.img` matches target `header_version`, `page_size`, and passes structural validation + partition limit check.
- [ ] Board-specific DXE drivers pass **QEMU ARM64 AAVMF foreign-board refusal** (zero unintended MMIO/SMC execution on QEMU).

## 3. Driver & Security Hygiene
- [ ] Every custom OS driver is named after its **real silicon controller** (no phone marketing model names in file/class names) and cleanly split into `src/` and `build/`.
- [ ] Every kernel `.sys` and `.cat` binary passes `Get-AuthenticodeSignature` (zero completely unsigned binaries).
- [ ] **ZERO private keys (`.pfx`/`.pvk`), ZERO per-device NV/IMEI/serial backups, ZERO Windows ISOs, and ZERO unauthorized proprietary binaries** exist anywhere in the commit!

## 4. Real Hardware Evidence (Report Honestly!)
Clearly label your release's actual verified milestone in `port_status`:
- [ ] **Milestone 1 (`shell-verified`):** Native splash + SAN UEFI I Setup UI (Board Name & Maintainer visible on `ABOUT`) + Built-in UEFI Shell + Watchdog idle ≥ 60s + Fastboot round-trip.
- [ ] **Milestone 2 (`storage-verified`):** On-device read-only storage discovery & Nested GPT ESP visibility in UEFI Shell without PC bridge.
- [ ] **Milestone 3 (`os-verified`):** Autonomous cold boot into Windows 11 ARM64 and/or Linux ARM64 with accurate `CurrentEL`, verified SMP core count, and documented rollback SHA-256.

---

**Congratulations!** You now have everything needed to build, audit, boot, and share your own **SAN UEFI I** ARM64 Device Tree cleanly and safely.

**Previous:** [← Glossary](glossary.md) | **Back to Start:** [Home →](../index.md)
