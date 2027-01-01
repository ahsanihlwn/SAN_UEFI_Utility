# Windows ARM64 Driver Architecture & Subsystem Porting

Getting `SAN_UEFI` to boot is only half the journey if your goal is **Windows 11 ARM64**. Once `bootmgfw.efi` calls `ExitBootServices()`, firmware drivers stop running and Windows requires **native ARM64 kernel/user-mode drivers** bound to the ACPI devices you published.

This page explains how every hardware subsystem on a MediaTek ARM64 board binds into Windows, which driver frameworks to use, and how to structure your own driver workspace cleanly without locking it to a single device model.

---

## How UEFI ACPI Connects to Windows Drivers

```mermaid
flowchart LR
    A["UEFI Firmware (SAN_UEFI)<br/>Publishes Modular SSDT<br/>_HID + _CRS (MMIO + GSIV IRQ)"] --> B["Windows acpi.sys &amp; PnP Manager<br/>Enumerates ACPI\\&lt;HID&gt;\\0<br/>Checks Zero MMIO Overlap"]
    B --> C["Matched ARM64 Driver (.inf + .sys)<br/>Receives Translated MMIO &amp; IRQ<br/>in EvtDevicePrepareHardware"]
    C --> D["Windows Subsystem Stack<br/>StorPort / HID / BattC / WDDM /<br/>WaveRT / NetAdapterCx / AVStream"]
```

---

## Complete Windows ARM64 Subsystem Porting Matrix

Always bring up subsystems in **priority order** — never attempt GPU, audio, or wireless before storage, SMP, and basic input are rock-solid!

| Bring-Up Priority | Subsystem | Windows Driver Model / Class | Engineering Requirements & Common Pitfalls |
|---|---|---|---|
| **1 (Critical)** | **Internal Storage (UFS / eMMC)** | **`StorPort` Miniport** (or **Bus + Bounded Child SCSI Disk** architecture) | Must translate virtual LBA 0 → physical `userdata` first LBA and **enforce strict range/overflow checks** on every `READ`/`WRITE` so Windows can never corrupt Outer GPT or NV partitions! Must handle cache coherency, DMA alignment, and `TEST UNIT READY` / `INQUIRY` / `READ CAPACITY(16)` / `SYNCHRONIZE CACHE`. |
| **2 (Critical)** | **Touchscreen, Buttons & Keyboard** | **`KMDF` + `VHF`** (Virtual HID Framework) or **`HIDClass` Minidriver** | Reads packets over SPI, I2C, or UART and emits standard HID multi-touch/keyboard/consumer-control reports. Required to interact with WinPE and Windows OOBE without external USB peripherals. |
| **3 (High)** | **Battery, Fuel Gauge & Charger** | **Windows `BattC` Miniclass** (`BATTERY_MINIPORT_INFO`) | Queries PMIC ADC / fuel gauge and I2C charger IC for real voltage, current, temperature, and charging state. Never publish fabricated static percentages; report unavailable fields honestly. |
| **4 (High)** | **Display Backlight, Thermal & CPUFreq** | **`KMDF` / PEP / ACPI Thermal** | Controls PWM backlight & physical buttons, monitors SoC thermal zones, and manages big.LITTLE cluster frequencies safely within vendor OPP tables. |
| **5 (Medium)** | **Display & 3D Graphics (GPU)** | Start with inbox **`BasicDisplay`** (GOP), later **`WDDM` KMD + UMD** | **Always reach Windows Desktop with Microsoft Basic Display first!** Only after storage, power, and stability are verified should you introduce a custom WDDM graphics stack (such as a native Direct3D 9/10/11 / OpenGL / Vulkan WDDM driver). |
| **6 (Medium)** | **USB Host & Type-C OTG** | **`xHCI`** (inbox if standard) or custom **`KMDF`/`UCX` Host** + Type-C CC DRP | Must coordinate VBUS sourcing (`DRVVBUS`) with the Type-C CC controller and charger OTG boost path so plugging in flash drives works without power faults. |
| **7 (Optional)** | **Audio (Speakers & Mic)** | **`PortCls` / `WaveRT`** | Drives SoC AFE/I2S DMA engine + PMIC codec + external I2C speaker amplifier(s). |
| **8 (Optional)** | **Wi-Fi, Bluetooth, Camera & Modem** | **`NetAdapterCx`** (Wi-Fi), **`BthMini`/`BthX`** (BT), **`AVStream`** (Camera), **`MBBCx`** (Modem) | Most complex subsystems; rely on vendor firmware blobs loaded from disk/registry and strict power/reset sequencing. |

---

## Solving Shared-Bus Conflicts (Preventing Device Manager `Code 12`)

On mobile ARM64 SoCs, two unrelated peripherals frequently sit behind the **exact same I2C controller or PMIC wrapper bus** (for example, an audio smart-amp and a Type-C CC controller sharing I2C bus N, or battery telemetry and audio codec sharing the same PMIC bus).

> [!CAUTION]
> **If two separate ACPI SSDTs declare the same `Memory32Fixed` MMIO block for a shared I2C/PMIC controller, Windows PnP will fail one of them with `Code 12 (CM_PROB_NORMAL_CONFLICT)`!**

### The Clean Solution: Bus Owner + Lightweight Proxy Interface
1. Assign the shared bus controller's `Memory32Fixed` MMIO resource to **exactly ONE owning ACPI device** (usually the primary bus or PMIC/battery/audio driver that already manages that bus).
2. Expose a locked, serialized **device interface** (`WdfDeviceCreateDeviceInterface` + direct call or internal IOCTL) from the bus owner so secondary drivers issue bounded register reads/writes without ever mapping duplicate MMIO!
3. Declare `_DEP` in ACPI if a secondary device should wait for the bus owner to start.

---

## Organizing Your Own Driver Workspace Cleanly

Even when developing privately on your own PC, keep your driver workspace **separate from `SAN_UEFI`** and **named by real silicon controller** (never by a phone's marketing name) so any driver can be reused if you port a second device:

```tree
my-arm64-drivers/
├── <SoC_Family>/                      # SoC-level blocks shared by all devices using this SoC
│   ├── ACPI/
│   │   ├── src/<Controller>/          # Modular .asl or ACPI DXE C sources
│   │   └── build/<Controller>/        # Compiled .aml / .efi binaries
│   └── Windows/
│       ├── src/<Controller>/          # WDK KMDF / StorPort / WDDM C/C++ sources
│       └── build/<Controller>/        # Clean test-signed .inf + .cat + .sys + .dll
│
└── <Board_Peripherals>/               # Discrete external ICs (touch, charger, audio amp, dock)
    ├── ACPI/{src,build}/<Controller>/
    └── Windows/{src,build}/<Controller>/
```

### Workspace Hygiene Rules
- Keep `build/` free of compiler junk (`.pdb`, `.obj`, `.tlog`, `.log`) — only ship runtime deliverables (`.inf`, `.cat`, `.sys`, `.dll`).
- **Never** commit private signing keys (`.pfx`/`.pvk`) or proprietary vendor firmware blobs without redistribution rights into public Git repositories.
- Maintain a clear `README.md` per controller recording the exact DTB/kernel contract, driver version, SHA-256 hash, and hardware test status.

---

## Official Common SoC Windows Driver Source Code (MediaTek MT6789)

If you are porting a **MediaTek MT6789** device — or want a real working ARM64 WDK/KMDF/WDDM reference for porting another MediaTek SoC — driver sources are split cleanly into two layers:
- **Common SoC drivers:** [`MT6789_Windows_Drivers`](https://github.com/ahsanihlwn/MT6789_Windows_Drivers) + [`mt6789-mali-winarm64`](https://github.com/ahsanihlwn/mt6789-mali-winarm64) (matching [`MT6789_ACPI`](https://github.com/ahsanihlwn/MT6789_ACPI))
- **Board-specific peripheral drivers** (touch IC, pogo dock, charger/PMIC wiring, audio amps, camera sensors): kept directly inside each board's Device Tree repository under `Drivers/` — see [`SAN_Device_Itel_P13001L/Drivers`](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L/tree/main/Drivers) for a complete working example:

- **Common SoC Windows Drivers:** [github.com/ahsanihlwn/MT6789_Windows_Drivers](https://github.com/ahsanihlwn/MT6789_Windows_Drivers) ([Download `.zip`](https://github.com/ahsanihlwn/MT6789_Windows_Drivers/archive/refs/heads/main.zip))
- **Dedicated ARM Mali-G57 MC2 GPU Driver (WDDM 2.9 / Full Native Direct3D 9/10/11, D3D12 in progress / OpenGL & GLES 3.2 / OpenCL 3.0 / Vulkan 1.3):** [github.com/ahsanihlwn/mt6789-mali-winarm64](https://github.com/ahsanihlwn/mt6789-mali-winarm64) ([Download `.zip`](https://github.com/ahsanihlwn/mt6789-mali-winarm64/archive/refs/heads/main.zip))
- **Full MT6789 SoC Reference (ACPI + Windows Drivers):** [Officially Supported SoCs — MediaTek MT6789](../08-supported-socs/mt6789.md)

```bash
git clone https://github.com/ahsanihlwn/MT6789_Windows_Drivers.git
git clone https://github.com/ahsanihlwn/mt6789-mali-winarm64.git
```

> [!NOTE]
> **`MT6789_Windows_Drivers`** ships **pure source code only** (`MT6789_UFSHCI_Storage`, `MT6789_CPUFreq`, `MT6789_LVTS_Thermal`, `MT6789_DISP_PWM_Buttons`, `MT6789_MUSB20_Host`, `RennsProtocol_Display`, `MT6789_Vcodec`, `MT6789_JpgEnc`, `MT6789_ISP6s_CamSys`, `MT6631_WiFi`, `MT6631_Bluetooth`, and `MT6789_Gen97_Modem` — zero prebuilt `.sys`/`.dll` binaries and zero `.pfx` keys), while the **ARM Mali-G57 MC2** GPU stack lives in its dedicated repository [`mt6789-mali-winarm64`](https://github.com/ahsanihlwn/mt6789-mali-winarm64) to avoid duplication. Both have been **tested on the itel VistaTab 30 Pro** running Windows 11 ARM64; **minor board-specific adjustments** may be needed on other MT6789 devices, and discrete board peripherals (touchscreen, battery/charger IC, audio amp) remain board-specific.

### Reference Hardware Verification Status

The table below reflects actual native test status on the reference **itel VistaTab 30 Pro** (`itel/p13001l`, MediaTek MT6789 — [`SAN_Device_Itel_P13001L`](https://github.com/ahsanihlwn/SAN_Device_Itel_P13001L)) running Windows 11 ARM64 (Build 26100) with zero Windows binary patching:

| Subsystem | Controller / Stack | ACPI `_HID` | Driver Layer | Native Status |
|---|---|---|---|---|
| **CPU, SMP & Power** | 6× Cortex-A55 + 2× Cortex-A76 (EL2 No-GZ LK, S0ix Modern Standby, SMBIOS Tablet `0x1E`) | `ACPI0007` (`CP00..CP07`) | Common SoC (`MT6789_ACPI`) | **Verified (8/8 cores + S0ix)** |
| **Storage** | MediaTek MT6789 UFSHCI (`4Kn` Nested GPT, reported as `SSD (UFS)`) | `MTKU0001` | Common SoC (`MT6789_Windows_Drivers`) | **Verified** |
| **GPU & Display** | ARM Mali-G57 MC2 (`OVL0/DSI0`, WDDM 2.9, Full Native Direct3D 9/10/11, OpenGL/GLES 3.2, OpenCL 3.0, Vulkan 1.3; **Direct3D 12 in progress**) | `SANI0062` / `SANI0004` | Common SoC (`mt6789-mali-winarm64`) | **Verified (D3D12 in progress)** |
| **Hardware Video Codec** | MT6789 `VDEC` + `VENC` (KMDF + H.264 Media Foundation MFT) | `SANI0010` | Common SoC (`MT6789_Windows_Drivers`) | **Verified** |
| **Backlight & Buttons** | MT6789 DISP PWM & Power/Volume Buttons (S0ix backlight sleep/wake) | `SANI000B` | Common SoC (`MT6789_Windows_Drivers`) | **Verified** |
| **Thermal & CPUFreq** | MT6789 LVTS Thermal + big.LITTLE DVFS Governor | `SANI0063` / `SANI000D` | Common SoC (`MT6789_Windows_Drivers`) | **Verified** |
| **USB Host & Auto-OTG** | MUSB20 USB 2.0 Host + AW35615 Type-C DRP | `SANI000A` | Common SoC (`MT6789_Windows_Drivers`) | **Verified** |
| **Wi-Fi** | MediaTek MT6631 ConnSys Wi-Fi Gen4m | `SANI0007` | Common SoC (`MT6789_Windows_Drivers`) | **Verified** |
| **Bluetooth** | MediaTek MT6631 ConnSys Bluetooth 5.4 | `SANI0006` | Common SoC (`MT6789_Windows_Drivers`) | **Verified** |
| **Cellular Modem** | MT6789 Gen97 Dual-SIM DSSA 4G LTE (MbbCx) | `SANI0009` | Common SoC (`MT6789_Windows_Drivers`) | **Verified** |
| **Dual Camera** | ISP6s CamSys + `HI1333` Rear / `S5K4HAYX` Front (30 fps) | `SANI000E` | Common SoC + Board (`Drivers/`) | **Verified** |
| **Hardware TPM 2.0** | TrustKernel S-EL1 CRB fTPM 2.0 | `MSFT0101` | Common SoC (`MT6789_ACPI`) + Inbox `tpm.inf` | **Verified** |
| **Touchscreen & Pen** | FocalTech FT8205 SPI (volatile SRAM FW via `TouchBootDxe`) | `SANI0001` | Board (`SAN_Device_Itel_P13001L/Drivers`) | **Verified** |
| **Pogo Dock** | MID UART Magnetic Keyboard & Trackpad | `SANI000F` / `ROOT\MIDUARTPOGO` | Board (`SAN_Device_Itel_P13001L/Drivers`) | **Verified** |
| **Battery & Charger** | MT6366 PMIC PWRAP + Southchip SC89890H | `SANI0005` | Board (`SAN_Device_Itel_P13001L/Drivers`) | **Verified** |
| **Audio & Mic** | MT6366 Codec + AW87391 Quad Speakers + Dual Mic | `SANI0008` | Board (`SAN_Device_Itel_P13001L/Drivers`) | **Verified** |

---

## Building & Test-Signing ARM64 Drivers from Source

Once you have Visual Studio (with **C++ ARM64 build tools**) and the **Windows Driver Kit (WDK 10.0.26100+)** installed, build and test-sign each driver module into your staging folder (`build/<DriverName>/`):

```powershell
# 1. Create a local self-signed Code Signing certificate ONCE (keep the .pfx private — never commit!)
$cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject "CN=SAN UEFI I Experimental Driver Test" `
    -KeyUsage DigitalSignature -FriendlyName "SAN UEFI I Test Cert" -CertStoreLocation "Cert:\CurrentUser\My"
$pw = ConvertTo-SecureString -String "changeme" -Force -AsPlainText
Export-PfxCertificate -Cert $cert -FilePath "LocalCerts\test.pfx" -Password $pw
Export-Certificate    -Cert $cert -FilePath "LocalCerts\test.cer"

# 2. Build an ARM64 KMDF/WDDM/Storport driver project (.vcxproj / .sln) from WDK Developer PowerShell
msbuild MyDriver.vcxproj /p:Configuration=Release /p:Platform=ARM64 /p:DriverTargetPlatform=Desktop

# 3. Generate the signed catalog (.cat) for Windows 11 24H2 ARM64 (use 10_VB_ARM64 for older Windows 10/11 builds) and sign both .sys and .cat
inf2cat.exe /driver:"build\MyDriver" /os:10_GE_ARM64
signtool.exe sign /fd SHA256 /f "LocalCerts\test.pfx" /p "changeme" "build\MyDriver\*.sys" "build\MyDriver\*.cat"

# 4. Verify zero unsigned binaries before running SAN_I_Tools
.\SAN_I_Tools\san-tools.cmd --san-uefi .\SAN_UEFI --device <vendor>/<codename> --drivers-dir .\compiled-arm64-drivers audit-drivers
```

### Expected `--drivers-dir` Folder Layout for `SAN_I_Tools`

Do **not** dump all `.inf`/`.sys` files flat into one folder. Place each compiled & test-signed driver package (`.inf` + `.cat` + `.sys`/`.dll`) at the **exact relative `source` path declared in your Device Tree's `winpe_drivers.sancfg`** (or compile in-place inside your cloned Device Tree):

```tree
compiled-arm64-drivers/
├── Drivers/
│   ├── FocalTech_FT8205_Touch/          # FocalTechFt8205.inf + .cat + .sys
│   ├── MID_UART_PogoDock/               # MidUartPogoDock.inf + .cat + .sys
│   ├── MT6366_SC89890H_Battery/         # Mtk6366Sc89890hBat.inf + .cat + .sys
│   └── MT6366_AW87391_Audio/            # MtkAw87391Audio.inf + .cat + .sys
└── vendor/
    ├── MT6789_Windows_Drivers/
    │   ├── MT6789_UFSHCI_Storage/Parent/ # MtkUfshciBus.inf + .cat + .sys
    │   ├── MT6789_UFSHCI_Storage/Child/  # MtkUfshciDisk.inf + .cat + .sys
    │   └── ...                           # Other declared SoC drivers
    └── mt6789-mali-winarm64/gpu/         # RennsProject_arm_mali.inf + .cat + .sys + UMDs
```

Run `audit-drivers` (Step 4 above) before deploying — it validates every declared path, checks that every `.sys`/`.cat` carries a valid Authenticode signature, and tells you immediately if any single package is missing.

> [!TIP]
> For ACPI `.asl` compilation (including tables that use C preprocessor `#ifdef` directives like `Audio.asl` and `MaliGpuDisplay.asl`), run the bundled helper script inside your board tree:
> ```bash
> bash SAN_Device_Itel_P13001L/Acpi/build_acpi.sh /tmp/san_aml_out
> ```

---

**Previous:** [← Writing Modular SSDTs](writing-modular-ssdt.md) | **Next:** [Packaging, Signing & Declaring Drivers →](winpe-driver-manifest.md)
