# BootShim & Android `boot.img` Packaging

MediaTek Stage-2 bootloaders (**LK — Little Kernel**) **cannot boot raw EDK II `.fd` files directly**. They expect an **Android `boot.img`** containing a kernel payload with a valid 64-byte **ARM64 Linux Image header** (magic `ARM\x64` at offset `0x38`).

That bridge is built by **BootShim** + the **`boot.img` packager**.

---

## 1. How BootShim Works

```mermaid
flowchart TD
    A["Android boot.img (v0–v4)<br/>Loaded by MediaTek LK into arbitrary DRAM"] --> B["Decompressed Kernel Payload<br/>BootShim.bin (ARMd header) + UEFI.fd"]
    B --> C["BootShim receives FDT in x0<br/>Copies UEFI.fd to exact fd_base &amp; flushes I/D-Cache"]
    C --> D["Branches to EDK II PrePi at fd_base<br/>Decompresses FVMAIN_COMPACT -> DXE Core"]
```

### Selecting `bootshim_mode` in `board.sancfg`
- **`"simple_reloc"`** *(Default for new board ports)*:
  - Uses **`SAN_UEFI/core/BootShim/BootShimCommon.S`** — zero custom board assembly needed!
  - Automatically receives `-DSAN_FD_BASE` and `-DSAN_FD_SIZE` from `[memory]` in `board.sancfg`.
- **`"dynamic_fdt"`**:
  - Used by advanced ports that validate FDT `compatible`, probe live display scanout registers, and populate a structured `BootInfo` HOB before entering `PrePi`.

---

## 2. Android `boot.img` Header Versions (`v0` – `v4`)

`SAN_UEFI/tools/san_bootimg.py` packs and structurally verifies all Android `boot.img` versions natively in pure Python:

| `header_version` | Typical Android Generation | Key Notes |
|---|---|---|
| **v0 / v1 / v2** | Android 8 – 10 (non-GKI) | Uses board `page_size` (`2048`/`4096`); v2 supports an embedded `dtb` section |
| **v3** | Android 11 GKI | Fixed `page_size = 4096`; DTB moved to `vendor_boot` |
| **v4** | Android 12 – 15 GKI | v3-compatible layout with v4 header extension, fixed `page_size = 4096` |

> [!WARNING]
> **`header_version` and `page_size` MUST match your `stock_boot.img`!**
> Packing a v2 image for a v4 GKI bootloader (or vice versa) causes immediate rejection back to Fastboot before BootShim ever executes.

---

## 3. Compression & Partition Size Guard

- **`compression = "gzip"`:** Supported by nearly all ARM64 Android bootloaders (`Image.gz`). Compresses a 4–7 MiB `UEFI.fd` down to **~0.9–1.8 MiB**, well within typical 32–64 MiB `boot_a` partitions.
- **`compression = "none"`:** Use only if your bootloader cannot gunzip kernel payloads.
- **`partition_limit_mb`:** Set to your real `boot_a` partition size (`fastboot getvar partition-size:boot_a`). The packager refuses images that exceed this limit.

---

**Previous:** [← Display, Framebuffer & GOP](display-and-gop-guide.md) | **Next:** [EFI Modules & LIFO Ordering →](efi-modules-and-lifo.md)
