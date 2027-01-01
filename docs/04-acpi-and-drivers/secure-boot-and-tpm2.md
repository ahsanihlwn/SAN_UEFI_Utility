# UEFI Secure Boot & TPM 2.0 (`fTPM`)

Modern Windows 11 ARM64 installations and enterprise features (BitLocker, Windows Hello, Device Encryption) interact closely with **UEFI Secure Boot** and **TPM 2.0**. This page explains how **SAN UEFI I** handles both honestly — without publishing fake security capabilities and without breaking custom test-signed ARM64 drivers.

---

## 1. UEFI Secure Boot in SAN UEFI I

### Default Policy: `Disabled` (Safe for Custom ARM64 Drivers)

In **SAN UEFI I Setup UI (`SECURITY` tab)**, **`UEFI Secure Boot`** defaults to **`Disabled`**:

| Setting | Default | Persistent Storage | Effect on Windows 11 ARM64 |
|---|---|---|---|
| **UEFI Secure Boot** | **`Disabled`** | SAN UEFI I NVRAM (`SanINvramStore`, A/B ping-pong) | Allows `bcdedit testsigning on` to load test-signed ARM64 drivers (storage, touch, battery, GPU, wireless) cleanly. |

> [!CAUTION]
> **Why Test-Signed ARM64 Drivers Fail When Secure Boot Is Enabled:**
> Whenever UEFI Secure Boot is active, Windows `winload.efi` **ignores `bcdedit testsigning on`**. Any kernel `.sys` driver not signed by Microsoft WHQL (or a certificate trusted by an active custom Secure Boot `db` + Code Integrity policy) fails with **`0xc0000428 (Invalid Image Hash)`** or **Device Manager Code 52**!

### Honest Architecture Status & Enabling Full Cryptographic Secure Boot

SAN UEFI I Setup UI persists the `secure_boot_enable` toggle across reboots and reserves a dedicated `512 KiB` slot (`0x200000..0x27FFFF`) in its NVRAM layout for Secure Boot key backups.

However, **true cryptographic UEFI Secure Boot enforcement** in EDK II requires additional build-time and provisioning steps on your Device Tree:
1. **EDK II `SecurityPkg` Integration:** Include `DxeImageVerificationLib`, `AuthVariableLib`, and `VariableRuntimeDxe` backed by authenticated non-volatile storage in your platform `.dsc`/`.fdf`.
2. **Custom Key Enrollment (`PK` / `KEK` / `db` / `dbx`):** Enroll a Platform Key (`PK`), Key Exchange Key (`KEK`), and Authorized Signature Database (`db`) containing Microsoft UEFI CA + your own signing certificate (or Linux `shim` + MOK).
3. **Signed Boot Chain & Drivers:** Sign every EFI executable (`SANIUI2.EFI`, `AutoBoot`, `bootmgfw.efi` / `grubaa64.efi`) and ensure your OS kernel drivers meet your active Code Integrity policy.

**Rule of thumb:** Keep **UEFI Secure Boot = `Disabled`** throughout bring-up and whenever using community/test-signed ARM64 drivers.

---

## 2. TPM 2.0 on ARM64 (`TrustZone S-EL1 fTPM 2.0`)

Windows 11 ARM64 checks for a **TPM 2.0** device (`ACPI\MSFT0101` + ACPI `TPM2` table). Because Android phones and tablets rarely include a discrete SPI/I2C TPM chip, ARM64 UEFI ports implement **firmware TPM 2.0 (`fTPM`)** running inside **ARM TrustZone (`S-EL1` TEE)**.

### Golden Rule: Never Publish Fake TPM 2.0 Tables

> [!IMPORTANT]
> **SAN UEFI I never publishes a stub or fake `TPM2` ACPI table!**
> Publishing a non-functional `TPM2` table causes Windows `tpm.sys` timeouts, failed BitLocker sealing, or boot hangs. If an S-EL1 fTPM backend is not actually running in your device's `tee_a` partition, the ACPI provider (`FtpmAcpiDxe`) probes via SMC and exits silently with **zero** TPM tables installed.

### How SAN UEFI I S-EL1 fTPM 2.0 Works

```mermaid
flowchart LR
    A["Windows 11 ARM64<br/>tpm.sys / tpm.msc"] --> B["ACPI TPM2 Rev 4 + \\_SB.TPM0<br/>HID: MSFT0101<br/>Start Method 11 (CRB + ARM SMC)"]
    B --> C["ARM64 EL3 TF-A BL31<br/>Routes SMC to Secure World"]
    C --> D["S-EL1 fTPM 2.0 Engine<br/>Executes TPM 2.0 Commands in CRB"]
    D <--> E["SAN UEFI I Persistent NVRAM<br/>Atomic Ping-Pong A/B Sealed Blob<br/>(STNV AES-256-GCM, up to 64 KiB)"]
```

| Component | Specification |
|---|---|
| **ACPI Device** | `\_SB.TPM0` — `_HID = "MSFT0101"`, `_CID = "MSFT0101"` |
| **ACPI Static Table** | **`TPM2` Revision 4** with **Start Method `11`** (*Command Response Buffer with ARM SMC*) |
| **Safe Auto-Detection** | `FtpmAcpiDxe` checks board identity + probes `GET_STATUS` over SMC; exits cleanly on stock `tee_a` or foreign/QEMU boards |
| **Persistent TPM NV Storage** | Sealed AES-256-GCM blob (`STNV`, up to `64 KiB`) synced atomically across ping-pong NVRAM **Slot A (`0x100000`)** and **Slot B (`0x180000`)** in Tier-1 4 MiB GPT NVRAM or Tier-2 `\EFI\SANI\NVRAM.BIN` |

### `SECURITY` Tab Controls in SAN UEFI I Setup UI

Open **SAN UEFI I Setup UI** (press `Delete` during startup) → **`SECURITY`** tab:

| Option | Default | Description |
|---|---|---|
| **TrustZone fTPM 2.0** | `Enabled` | Enables `FtpmAcpiDxe` auto-detection and publishes `TPM2` + `MSFT0101` when the S-EL1 fTPM backend responds over SMC. |
| **UEFI Secure Boot** | `Disabled` | Persistent NVRAM policy flag. Keep `Disabled` when using test-signed ARM64 drivers. |
| **TPM NV Auto-Sync** | `Enabled` | Automatically loads the sealed TPM NV blob at boot and persists updated TPM state back to NVRAM A/B slots across reboots/power loss. |
| **Clear TPM NV on Next Boot** | `Disabled` | One-shot recovery switch (`Pending`) that wipes stored TPM NV state on the next startup (useful if resetting Windows Hello / TPM ownership). |

### Verifying TPM 2.0 Inside Windows 11 ARM64

Once booted into Windows 11 ARM64, verify live TPM 2.0 status from an **Administrator PowerShell** window:

```powershell
Get-Tpm
# Check: TpmPresent = True, TpmReady = True, ManufacturerVersion = 2.0
```

Or press `Win + R` → run `tpm.msc`.

> [!TIP]
> **Installing Windows 11 ARM64 Without an Active fTPM Backend:**
> If your board still runs stock `tee_a` (no S-EL1 fTPM installed yet), deploying via **`SAN_I_Tools`** (`DISM /Apply-Image`) bypasses the interactive Windows Setup hardware-check wizard cleanly and boots straight into Windows 11 ARM64 OOBE without needing any registry hacks or fake TPM tables!

---

**Previous:** [← Packaging & Signing Drivers](winpe-driver-manifest.md) | **Next:** [5.1 Build Environment Setup →](../05-building-and-testing/build-environment-setup.md)
