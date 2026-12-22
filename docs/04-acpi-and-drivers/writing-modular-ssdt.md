# Writing Modular SSDTs & AML Audits

This guide walks through creating a clean, modular **SSDT (`.asl`)** for a peripheral controller, compiling it with ACPICA `iasl`, auditing it, and wiring it into your `SAN_UEFI` Device Tree.

---

## 1. Anatomy of a Clean Modular ARM64 SSDT

Save your ASL source under `SAN_UEFI/device/<vendor>/<codename>/Acpi/<Controller>.asl`:

```c
DefinitionBlock ("", "SSDT", 2, "SANI  ", "TOUCH01 ", 0x00000001)
{
    External (\_SB, DeviceObj)

    Scope (\_SB)
    {
        Device (TCH0)
        {
            // Unique 8-character ACPI Hardware ID matched by your OS driver .inf:
            //   %DeviceDesc% = InstallSec, ACPI\SANI0001
            Name (_HID, "SANI0001")
            Name (_UID, 0)

            // 0x0F = Present | Enabled | Visible in UI | Functioning
            Method (_STA, 0, NotSerialized)
            {
                Return (0x0F)
            }

            // Current Resource Settings — EVERY value MUST come from stock DTB!
            // Remember: DTB GIC_SPI N -> ACPI GSIV (N + 32)
            Name (_CRS, ResourceTemplate ()
            {
                // Example: SPI controller MMIO base 0x1100A000, size 0x1000
                Memory32Fixed (ReadWrite, 0x1100A000, 0x00001000)

                // Example: DTB GIC_SPI 110 -> 110 + 32 = 142
                Interrupt (ResourceConsumer, Level, ActiveHigh, Exclusive, ,, )
                {
                    142
                }
            })
        }
    }
}
```

---

## 2. Compiling & Disassembling with `iasl`

Always test compilation **and** round-trip disassembly before adding a table to your build. For **MediaTek MT6789** boards, you can clone the official common SoC ACPI sources directly from [ahsanihlwn/MT6789_ACPI](https://github.com/ahsanihlwn/MT6789_ACPI) and compile any needed module right into your Device Tree:

```bash
# Optional (MediaTek MT6789): clone official common SoC ACPI sources
git clone https://github.com/ahsanihlwn/MT6789_ACPI.git

# Compile an MT6789 SoC SSDT (or your own board SSDT) — fail on any warning!
iasl -we -tc -p device/<vendor>/<codename>/Acpi/MtkUfshci MT6789_ACPI/MT6789_UFSHCI_Storage/MtkUfshci.asl

# Or compile a custom board peripheral SSDT:
iasl -we -tc Acpi/Touch.asl

# Disassemble AML back to DSL to confirm exact compiled output
iasl -d Acpi/Touch.aml
```

> [!TIP]
> For the full list of all 13 common MT6789 ACPI modules (`_HID`s, DXE installers, and board-adaptation checks), see [Officially Supported SoCs — MediaTek MT6789](../08-supported-socs/mt6789.md). If `iasl` reports `Remark` or `Warning` about `_CRS` resource descriptors, missing `External (\_SB, DeviceObj)`, or integer width mismatches, **fix every warning** — Windows `acpi.sys` is far stricter than Linux and will bugcheck with **`0xA5 (ACPI_BIOS_ERROR)`** on malformed AML!

---

## 3. Wiring Into `efi_modules.sancfg`

Simply declare the `.asl` (or precompiled `.aml`) in `device/<vendor>/<codename>/efi_modules.sancfg`:

```toml
[[module]]
name     = "TouchAcpi"
category = "Touch"
kind     = "acpi_asl"           # or "acpi_aml" if precompiled
source   = "Acpi/Touch.asl"
acpi_hid = "SANI0001"
```

During `san.py build-uefi`:
1. `san_acpi_audit.py` compiles `.asl` → `.aml` using `iasl`.
2. Verifies the ACPI table header signature (`SSDT`), exact byte length, and 8-bit ACPI checksum (`sum(bytes) % 256 == 0`).
3. Audits across **all** board tables to guarantee **zero duplicate `_HID` collisions**.
4. Generates `SanAcpiManifest.h` so `SanAcpiLoaderDxe` automatically installs the SSDT via `EFI_ACPI_TABLE_PROTOCOL` at DXE boot!

---

## 4. When Do You Need a DXE Driver Instead of Static `.asl`?

Use static `acpi_asl` / `acpi_aml` whenever MMIO addresses and IRQs are fixed on the board. Write a dedicated **ACPI DXE Driver** (`.inf` / `.efi`) only when:
- You must **probe hardware or board FDT at boot** before deciding whether to install the SSDT (foreign-board safety guard!).
- You must patch a **dynamic runtime address** (such as a firmware-allocated reserved DRAM buffer or dynamic framebuffer base) into the AML table before installing it.
- You need a `ReadyToBoot` hook to perform safe hardware quiescing/handoff before `ExitBootServices()`.

---

**Previous:** [← ARM64 ACPI Fundamentals](acpi-fundamentals.md) | **Next:** [Windows ARM64 Driver Architecture →](windows-driver-architecture.md)
