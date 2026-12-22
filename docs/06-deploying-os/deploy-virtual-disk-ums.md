# Deploy Path 1: High-Speed Virtual Disk / UMS

In **Virtual Disk (USB Mass Storage / UMS)** mode, your device exposes **strictly `/dev/block/by-name/userdata`** to your Windows PC as a high-speed USB drive (~30–40 MB/s on USB 2.0 High-Speed). Your PC formats the Nested GPT, applies Windows 11 ARM64 directly with `DISM`, injects your ARM64 drivers, configures **Test Mode**, and writes the UEFI bootloader in one clean pass (~5 minutes, zero WinPE).

```mermaid
flowchart LR
    A["1. Expose userdata Only<br/>Recovery ConfigFS or UEFI UMS"] --> B["2. Verify USB Disk on PC<br/>Get-Disk (USB &amp; Non-System)"]
    B --> C["3. Create Nested GPT<br/>ESP FAT32 + MSR + Windows NTFS"]
    C --> D["4. DISM Apply + Drivers<br/>Offline Certs + HVCI=0 + Target BCD"]
    D --> E["5. Eject &amp; Flash boot_a<br/>Boot Windows 11 ARM64 OOBE"]
```

---

## Recommended Linear Workflow Using `SAN_I_Tools`

If you have cloned [ahsanihlwn/SAN_I_Tools](https://github.com/ahsanihlwn/SAN_I_Tools), run these 5 linear steps from an **Administrator PowerShell** window on Windows:

### Step 1: Expose ONLY `userdata` Over USB ConfigFS (Android Recovery)
`SAN_I_Tools` includes a guarded Recovery helper (`scripts/Setup-RecoveryUms.sh`) that resolves `/dev/block/by-name/userdata` and refuses to expose whole disks (`/dev/block/sda` or `/dev/block/mmcblk0`):

```powershell
adb push SAN_I_Tools\scripts\Setup-RecoveryUms.sh /tmp/
adb shell sh /tmp/Setup-RecoveryUms.sh start
```

### Step 2: Identify the Safe USB Virtual Disk Number
`list-disks` automatically hides all host PC NVMe/SATA/system drives and shows only safe removable USB candidates:

```powershell
cd SAN_I_Tools
.\san-tools.cmd list-disks
```

Confirm that the reported **`Size`** and **`Sector`** (`4096B` for UFS or `512B` for eMMC) match your device's `userdata` partition, and note its `Disk #<N>`.

### Step 3: Dry-Run & Audit Driver Signatures First
Run `--dry-run` before writing anything to disk — this verifies the Nested GPT plan, audits every `.sys` and `.cat` signature, and exports **only public `.cer`** certificates:

```powershell
.\san-tools.cmd --san-uefi ..\SAN_UEFI --drivers-dir C:\path\to\arm64-drivers `
    deploy-virtual-disk --iso D:\ISO\Win11_ARM64.iso --dry-run
```

### Step 4: Execute Full Deploy to the USB Virtual Disk
Replace `<N>` with the disk number from Step 2. `SAN_I_Tools` automatically creates the Nested GPT (`SAN_ESP` + `MSR` + `SAN_Windows`), applies Windows 11 ARM64 via `DISM` (ISO mounted **Read-Only**), injects your drivers, writes `bcdboot`, and configures all 4 Target-Only Test Mode layers without touching your host PC:

```powershell
# Single Windows C: partition filling userdata:
.\san-tools.cmd --san-uefi ..\SAN_UEFI --drivers-dir C:\path\to\arm64-drivers `
    deploy-virtual-disk --iso D:\ISO\Win11_ARM64.iso --disk <N>

# Optional: split userdata into Windows (C:) + Data (D:, 64 GiB NTFS):
.\san-tools.cmd --san-uefi ..\SAN_UEFI --drivers-dir C:\path\to\arm64-drivers `
    deploy-virtual-disk --iso D:\ISO\Win11_ARM64.iso --disk <N> --data-gib 64
```

### Step 5: Eject, Guarded Flash of `boot_a` & Boot Windows
Eject the virtual drive cleanly (or stop UMS in Recovery with `adb shell sh /tmp/Setup-RecoveryUms.sh stop`), reboot to Fastboot, and flash your SAN I UEFI `boot.img` with the built-in partition guard:

```powershell
.\san-tools.cmd --san-uefi ..\SAN_UEFI flash-uefi --slot boot_a --reboot
```

Keep Secure Boot **Disabled** in SAN I Setup UI, and your device will boot straight into **Windows 11 ARM64 OOBE**!

---

## Under the Hood: Manual Equivalent (Step-by-Step Reference)

If you want to understand every command `SAN_I_Tools` executes internally — or run a manual recovery pass without the tool — here is the exact low-level equivalent:

### Manual Step 1: Expose ONLY `userdata` Over USB ConfigFS (Android Recovery)

From a Recovery with ADB root (never expose `/dev/block/sda` or `/dev/block/mmcblk0` whole disks — **ONLY `by-name/userdata`**!):

```bash
adb shell '
USERDATA=$(readlink -f /dev/block/by-name/userdata)
echo "Target userdata block: $USERDATA"

# Safety guard: abort if whole disk resolved
case "$USERDATA" in */sda|*/sdb|*/sdc|*/mmcblk0) echo "BLOCKED"; exit 1 ;; esac

umount /data 2>/dev/null || true
umount /sdcard 2>/dev/null || true

G=/config/usb_gadget/g1
[ -d "$G" ] || G=/sys/kernel/config/usb_gadget/g1
UDC=$(ls /sys/class/udc | head -n 1)

echo "" > "$G/UDC"
mkdir -p "$G/functions/mass_storage.0/lun.0"
echo 0 > "$G/functions/mass_storage.0/lun.0/ro"
echo 1 > "$G/functions/mass_storage.0/lun.0/removable"
echo "$USERDATA" > "$G/functions/mass_storage.0/lun.0/file"
ln -sf "$G/functions/mass_storage.0" "$G/configs/b.1/mass_storage.0"
echo "$UDC" > "$G/UDC"
echo "UMS ACTIVE (userdata only)"
'
```

---

### Manual Step 2: Identify the USB Virtual Disk Safely on Windows (Admin PowerShell)

```powershell
Get-Disk | Where-Object { $_.BusType -eq 'USB' -and -not $_.IsSystem -and -not $_.IsBoot } |
    Format-Table Number, FriendlyName, @{n='SizeGiB';e={[math]::Round($_.Size/1GB,2)}}, LogicalSectorSize, PartitionStyle -AutoSize
```

Confirm that **`SizeGiB`** and **`LogicalSectorSize`** (`4096` for UFS, `512` for eMMC) match your device's `userdata` partition! Replace `<N>` below with that exact disk number.

---

### Manual Step 3: Create the Nested GPT Layout (`ESP` + `MSR` + `Windows` [+ Optional `Data`])

```powershell
$DiskNum = <N>   # Double-check from Step 2!

Clear-Disk -Number $DiskNum -RemoveData -RemoveOEM -Confirm:$false
Initialize-Disk -Number $DiskNum -PartitionStyle GPT

# 1. EFI System Partition (512 MiB FAT32) -> S:
$esp = New-Partition -DiskNumber $DiskNum -Size 512MB -GptType "{c12a7328-f81f-11d2-ba4b-00a0c93ec93b}" -DriveLetter S
Format-Volume -Partition $esp -FileSystem FAT32 -NewFileSystemLabel "SAN_ESP" -Confirm:$false | Out-Null

# 2. Microsoft Reserved Partition (16 MiB)
New-Partition -DiskNumber $DiskNum -Size 16MB -GptType "{e3c9e316-0b5c-4db8-817d-f92df00215ae}" | Out-Null

# 3. Windows NTFS Partition -> W: (use -Size to leave room for an optional Data D: partition!)
$win = New-Partition -DiskNumber $DiskNum -UseMaximumSize -DriveLetter W
Format-Volume -Partition $win -FileSystem NTFS -NewFileSystemLabel "SAN_Windows" -Confirm:$false | Out-Null
```

---

### Manual Step 4: Apply Windows 11 ARM64, Inject Your Drivers & Write UEFI Bootloader

```powershell
# 1. Mount your official Windows 11 ARM64 ISO READ-ONLY (never modifies the ISO)
$iso = Mount-DiskImage -ImagePath "D:\ISO\Win11_ARM64.iso" -Access ReadOnly -PassThru
$isoDrive = ($iso | Get-Volume).DriveLetter + ":"

# 2. Check available editions/indexes inside sources\install.wim (or install.esd)
dism /Get-WimInfo /WimFile:"$isoDrive\sources\install.wim"

# 3. Apply chosen index (e.g., Index 1) to W:\
dism /Apply-Image /ImageFile:"$isoDrive\sources\install.wim" /Index:1 /ApplyDir:W:\

# 4. Inject your ARM64 drivers (storage, input, battery, etc.)
dism /Image:W:\ /Add-Driver /Driver:"C:\path\to\your\arm64-drivers" /Recurse /ForceUnsigned

# 5. Install Windows UEFI Boot Manager onto S:\ (SAN_ESP)
bcdboot W:\Windows /s S: /f UEFI

# 6. Dismount the ISO cleanly
Dismount-DiskImage -ImagePath $iso.ImagePath
```

---

### Manual Step 5: Configure Target-Only Test Mode & Reboot

Before ejecting the virtual disk, complete the 3 short commands on [Test Mode & Offline Cert Trust](test-mode-and-driver-signing.md) (enable `testsigning on` on `S:\EFI\Microsoft\Boot\BCD`, trust your public `.cer` in `W:\Windows\System32\config\SOFTWARE`, and set `HVCI=0` in `W:\Windows\System32\config\SYSTEM`).

Then eject the virtual drive cleanly, flash your verified `boot-SAN-I-<codename>.img` to `boot_a` (if not already flashed), verify Secure Boot is **Disabled** in SAN I Setup UI, and reboot straight into **Windows 11 ARM64 OOBE**!

---

**Previous:** [← Nested GPT Storage Layout](storage-layout-nested-gpt.md) | **Next:** [Deploy Path 2: Fastboot Sparse (`.simg`) →](deploy-fastboot-sparse.md)
