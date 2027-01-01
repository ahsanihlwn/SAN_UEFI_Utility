# Hardware Limitations & Architectural Honesty

This page sets honest engineering expectations for ARM64 UEFI porting. Understanding these hardware boundaries early saves days of chasing impossible fixes.

---

## 1. ACPI Describes Hardware — It Does Not Replace OS Drivers

This is the single most common misconception in ARM64 porting:

> [!WARNING]
> **Adding a device to an ACPI `DSDT` or `SSDT` will NOT magically make it work in Windows or Linux!**

- **ACPI** only tells the OS *where* hardware lives (`MMIO base/length`, `GSIV IRQ`, `_HID`, `_CRS`, power/dependency metadata).
- The OS still needs a matching **function driver** (Windows `.sys` / Linux `.ko`) that knows how to talk to that silicon:
  - **Standard-interface hardware** (compliant UFSHCI, xHCI, PL011 UART, GICv2/v3, ARM Generic Timer) can often use OS inbox drivers or thin bus wrappers.
  - **Proprietary SoC peripherals** (mobile GPUs, PMIC fuel gauges/chargers, custom USB OTG controllers, camera ISPs, integrated Wi-Fi/BT subsystems, cellular modems) **always** require dedicated OS drivers matching your specific board's silicon.
- **SAN UEFI I Honesty Rule:** Never fake a controller's `_HID`, spoof battery percentages, fabricate TPM/Secure Boot capabilities, or invent ACPI resources just to clear yellow bangs in Device Manager. Report unsupported features honestly.

---

## 2. Exception Level Reality: `EL1` vs `EL2` and Multi-Core (SMP)

When the factory Stage-2 bootloader (**MediaTek LK**) jumps to `BootShim`, the ARM64 CPU enters at either **`EL2`** or **`EL1`**:

| Entry Level | Windows 11 ARM64 Behavior | Impact & Path Forward |
|---|---|---|
| **`EL2` (Non-Secure Hypervisor)** | **Ideal.** Windows initializes all CPU cores cleanly via `PSCI CPU_ON` and supports full SMP + virtualization features. | No Stage-2 bootloader changes needed. |
| **`EL1` (Dropped from EL2 by factory hypervisor, e.g. MediaTek GenieZone / GZ)** | MediaTek's factory GZ hypervisor often intercepts or corrupts secondary-core context during `PSCI CPU_ON`, leaving Windows stuck on **1 CPU core** or causing SMP BSODs. | Check `CurrentEL` on SAN UEFI I Setup UI's **MAIN** page first. If stuck at `EL1` and SMP fails, review [Boot Chain, EL2 & SMP](../02-gathering-hardware-info/boot-chain-el2-and-smp.md). |

---

## 3. Truthful Physical GOP vs Local UI Rotation

Most Android tablets and phones use physically **Portrait** display panels (e.g., `1080×2400` or `1200×1920`), even when designed to be held in **Landscape**.

- **Honest GOP Rule:** `EFI_GRAPHICS_OUTPUT_PROTOCOL` (GOP) exposed to operating systems **must** report the true physical framebuffer resolution, pixel format, and scanline stride.
- **SAN UEFI I Setup UI (`SANIUI2.EFI`)** and its **Built-in Shell** perform **app-local 90° software rotation** so the BIOS menu and Shell are comfortable in Landscape — and automatically hand back the unmodified physical GOP before launching any OS loader.
- Because the physical framebuffer is portrait, the early Windows boot spinner / BGRT logo may remain portrait until the Windows WDDM display driver takes over and rotates the desktop.

---

## 4. Secure Boot vs Windows Test Mode (Unsigned / Test-Signed Drivers)

- Windows 11 ARM64 enforces Kernel-Mode Code Signing (KMCS). Custom or community ARM64 drivers are **test-signed**, not Microsoft WHQL-signed.
- Therefore, while running custom/community drivers:
  - **UEFI Secure Boot** in SAN UEFI I must stay **Disabled** (the default).
  - Target Windows must run in **Test Mode (`testsigning on`)**, with your test-signing public `.cer` certificate trusted in the **target** OS's `Root` and `TrustedPublisher` stores, and **HVCI (Memory Integrity) disabled** on the target OS (covered step-by-step in [Test Mode & Offline Cert Trust](../06-deploying-os/test-mode-and-driver-signing.md)).

---

## 5. Storage Logical Sector Size: UFS (`4096 B`) vs eMMC (`512 B`)

- Modern **UFS** storage exposes **4096-byte logical sectors (`4Kn`)** — the Primary GPT Header sits at **byte offset `4096` (LBA 1)**, NOT byte `512`.
- **eMMC** storage exposes **512-byte logical sectors** — the Primary GPT Header sits at **byte offset `512`**.
- Building a `512 B` GPT image and flashing it onto a `4096 B` UFS partition is the #1 reason UEFI and WinPE fail to detect any Windows partitions! Always match `storage.sector_bytes` to your real hardware.

---

**Previous:** [← Prerequisites](prerequisites.md) | **Next:** [Mandatory Backups & Anti-Brick Safety →](backup-and-safety.md)
