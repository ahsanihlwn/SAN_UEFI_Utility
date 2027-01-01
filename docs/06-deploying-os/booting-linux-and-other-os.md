# Booting Linux ARM64 & Other Operating Systems

**SAN UEFI I** is built from the ground up as an **OS-independent ARM64 UEFI firmware** — Windows 11 ARM64 is just the first milestone, not the only OS you can run!

---

## How Standard UEFI Boot Discovery Works in SAN UEFI I

When you place any UEFI-compliant OS inside a Nested GPT volume (or on an external USB-C drive when USB Host is enabled), SAN UEFI I discovers standard EFI bootloaders automatically:

| OS / Bootloader | Standard ESP Path | Notes |
|---|---|---|
| **UEFI Removable / Fallback** | `\EFI\BOOT\BOOTAA64.EFI` | Default discovery path used by Linux live media, GRUB, `systemd-boot`, and installers |
| **Linux (GRUB / `systemd-boot`)** | `\EFI\ubuntu\grubaa64.efi`, `\EFI\fedora\grubaa64.efi`, `\EFI\systemd\systemd-bootaa64.efi` | Launches via `Boot####` entries or manually from the Built-in UEFI Shell |
| **Windows 11 ARM64** | `\EFI\Microsoft\Boot\bootmgfw.efi` | Uses ACPI tables published by SAN UEFI I |

---

## Booting Linux ARM64: DTB vs ACPI

Linux ARM64 can boot on SAN UEFI I via two paths:

1. **Device Tree (DTB) Mode *(Recommended for Mobile ARM64 SoCs)*:**
   - Most mobile ARM64 peripherals already have rich mainline/downstream Linux Device Tree drivers (display DRM, UFS/MMC, USB, Wi-Fi, audio, PMIC).
   - In GRUB (`grub.cfg`) or `systemd-boot`, pass your board's `.dtb` explicitly via the `devicetree` directive (and `efi=noruntime` if UEFI runtime services are not yet proven on your board):
     ```text
     menuentry "Linux ARM64 (DTB)" {
         linux /vmlinuz root=PARTLABEL=SAN_Linux rw earlycon clk_ignore_unused pd_ignore_unused
         initrd /initrd.img
         devicetree /dtbs/board.dtb
     }
     ```
2. **ACPI Mode (`acpi=force`):**
   - Useful for testing your SAN UEFI I ACPI `MADT`, `GTDT`, `FADT`, and standard `UFSHCI`/`xHCI` tables with Linux's strict ACPI parser before moving to Windows!

---

## Multi-OS Booting via SAN UEFI I Setup UI

Because SAN UEFI I Setup UI (`SANIUI2.EFI`) includes a full **Boot Manager** (`BOOT` tab) and **Built-in UEFI Shell (`F2`)**:
- You can partition `userdata`'s Nested GPT with **1 shared `SAN_ESP` (512 MiB FAT32)** + **`SAN_Windows` (NTFS)** + **`SAN_Linux` (ext4/btrfs)**!
- Press **Delete** (or your board's setup hotkey) during the SAN UEFI I splash screen to open Setup UI, pick any `Boot####` entry on the **`BOOT`** tab, or press **`F2`** to launch any `.efi` binary manually from the Shell (`FS0:\EFI\...`).

---

**Previous:** [← Test Mode & Driver Signing](test-mode-and-driver-signing.md) | **Next:** [7.1 Troubleshooting Boot & Firmware →](../07-troubleshooting-and-reference/troubleshooting-boot.md)
