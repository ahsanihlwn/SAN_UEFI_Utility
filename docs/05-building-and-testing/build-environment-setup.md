# Build Environment Setup

`SAN_UEFI` supports a clean dual-host workflow:
- **Linux / WSL2 Ubuntu:** Full EDK II FV compilation (`build.py` + `GenFv` + `LzmaCompress` + `iasl`) → final Android `boot.img` + QEMU ARM64 AAVMF testing.
- **Native Windows:** Fast native compilation of SAN I Setup UI (`SANIUI2.EFI`), `BootShim.bin`, DSC/FDF codegen, optional WinPE Driver Kit packaging, USB Agent, and Windows OS deployment (`DISM` / `bcdboot` / `fastboot`).

---

## 1. Linux / WSL2 Ubuntu Setup (Full `boot.img` Build)

Tested on **Ubuntu 22.04 LTS** and **Ubuntu 24.04 LTS** (native Linux or WSL2):

```bash
sudo apt update
sudo apt install -y \
    git python3 python3-pip python3-pil \
    build-essential uuid-dev \
    clang llvm lld \
    binutils-aarch64-linux-gnu \
    acpica-tools device-tree-compiler \
    qemu-system-aarch64 qemu-efi-aarch64

# Optional (needed for MediaTek LK EL2/No-GZ ELF hook patching & image inspection)
pip3 install --user pyelftools
```

Verify your toolchain versions:

```bash
python3 --version          # Must be >= 3.11 (for built-in tomllib)
clang --version            # Clang 15+ recommended
ld.lld --version
iasl -v | head -n 3
qemu-system-aarch64 --version
```

### Expected Workspace Layout After Cloning `SAN_UEFI`

```tree
workspace/
├── Common/edk2/           # TianoCore EDK II base submodule (kept unmodified)
├── SAN_UEFI/              # Firmware core + board.sancfg + socs/ + device/<vendor>/<codename>/
└── my-arm64-drivers/      # (Optional) Your own local Windows/ACPI driver workspace
```

> [!WARNING]
> **EDK II Forbids Spaces in Workspace Paths (`error 3001: No space is allowed in PACKAGES_PATH`):**
> TianoCore EDK II's `build.py` rejects any `WORKSPACE` or `PACKAGES_PATH` containing whitespace (for example `/mnt/d/My Projects/edk2`). Always clone into a space-free path such as `~/workspace/` — `SAN_UEFI/san.py` also automatically creates space-free `/tmp` symlinks when invoked from a WSL2 path that contains spaces.

> [!TIP]
> **WSL2 Build Speed:** Storing your workspace inside WSL2's native Linux filesystem (`~/workspace`) is **~5× faster** for EDK II compilation than building across Windows NTFS (`/mnt/c/` or `/mnt/d/`) due to 9P filesystem overhead.

> [!NOTE]
> `SAN_UEFI` never patches your `Common/edk2` submodule directly — any private BaseTools build artifacts and `Conf/` files are created in isolated build directories (built with `CC="gcc -std=gnu17"` for Ubuntu 24.04 compatibility) so upstream EDK II stays untouched.

---

## 2. Native Windows Setup (UI, BootShim & OS Deployment)

1. **Python 3.11+** (`python --version`, ensure `python` is in `PATH`).
2. **LLVM / Clang ARM64 + LLD** (included with **Visual Studio Build Tools** → *"C++ Clang tools for Windows"*, or standalone LLVM Win64 release).
   - `SAN_UEFI/san.py` auto-detects `clang.exe`, `lld-link.exe`, `ld.lld.exe`, and `llvm-objcopy.exe` from `PATH` or Visual Studio BuildTools automatically.
3. **Android Platform Tools (`adb` & `fastboot`)** in `PATH`.
4. **Windows Deployment Utilities** (`dism.exe`, `bcdboot.exe`, `bcdedit.exe`, `diskpart.exe`, `Mount-DiskImage` — all built into Windows 10/11; **Hyper-V is NOT required**).

---

**Previous:** [← UEFI Secure Boot & TPM 2.0](../04-acpi-and-drivers/secure-boot-and-tpm2.md) | **Next:** [Compiling `SAN_UEFI` →](compiling-san-uefi.md)
