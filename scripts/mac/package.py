"""Build a universal macOS launcher archive with the Vite distribution."""
import os
import plistlib
import shutil
import struct
import subprocess
import tempfile
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[2]
desktop = root / "apps/desktop"
output = root / "dist/Kinetik-Mac.zip"
output.parent.mkdir(exist_ok=True)
prefix = "Kinetik.app/Contents/"
binary_entry = prefix + "MacOS/Kinetik"

if shutil.which("go"):
    # Mach-O universal header followed by two 16 KiB aligned binaries.
    binary = bytearray(16384)
    struct.pack_into(">II", binary, 0, 0xCAFEBABE, 2)
    with tempfile.TemporaryDirectory() as tmp:
        for i, arch in enumerate(("amd64", "arm64")):
            target = Path(tmp) / arch
            subprocess.run(
                ["go", "build", "-trimpath", "-ldflags=-s -w", "-o", target,
                 Path(__file__).with_name("main.go")],
                check=True,
                env=dict(os.environ, GOOS="darwin", GOARCH=arch, CGO_ENABLED="0"),
            )
            data = target.read_bytes()
            cpu, subtype = struct.unpack_from("<II", data, 4)
            binary.extend(bytes(-len(binary) % 16384))
            struct.pack_into(">IIIII", binary, 8 + 20 * i, cpu, subtype, len(binary), len(data), 14)
            binary.extend(data)
    binary_bytes = bytes(binary)
elif output.is_file():
    with zipfile.ZipFile(output, "r") as existing:
        if binary_entry not in existing.namelist():
            raise SystemExit("Go est requis pour compiler le lanceur macOS.")
        binary_bytes = existing.read(binary_entry)
else:
    raise SystemExit("Go est requis pour compiler le lanceur macOS.")

icon = (desktop / "src-tauri/icons/icon.png").read_bytes()
info = dict(
    CFBundleName="Kinetik",
    CFBundleExecutable="Kinetik",
    CFBundleIdentifier="dev.kinetik.browser",
    CFBundlePackageType="APPL",
    CFBundleVersion="1",
    CFBundleShortVersionString="1.0.0",
    CFBundleIconFile="Kinetik.icns",
    LSMinimumSystemVersion="12.0",
)
web = desktop / "dist"
if not (web / "index.html").is_file():
    raise SystemExit("Exécutez npm run build avant de créer l’archive.")

readme_mac = """Kinetik pour macOS (Apple Silicon & Intel)
==========================================

Installation rapide :
1. Double-cliquez sur "Installer Kinetik.command" (ou faites glisser Kinetik.app dans Applications).
2. Si macOS affiche un avertissement de sécurité (application non signée) :
   - Faites un clic droit sur "Installer Kinetik.command" (ou Kinetik.app) -> Ouvrir,
   - ou ouvrez le Terminal et collez :
     xattr -dr com.apple.quarantine /Applications/Kinetik.app && open /Applications/Kinetik.app
"""

install_script = Path(__file__).with_name("install.sh").read_bytes()

with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
    exe_info = zipfile.ZipInfo(binary_entry)
    exe_info.create_system = 3
    exe_info.external_attr = 0o100755 << 16
    archive.writestr(exe_info, binary_bytes, zipfile.ZIP_DEFLATED)

    archive.writestr(prefix + "Info.plist", plistlib.dumps(info))
    archive.writestr(
        prefix + "Resources/Kinetik.icns",
        struct.pack(">4sI4sI", b"icns", len(icon) + 16, b"ic09", len(icon) + 8) + icon,
    )
    for path in web.rglob("*"):
        if path.is_file():
            archive.write(path, prefix + "Resources/web/" + path.relative_to(web).as_posix())

    cmd_info = zipfile.ZipInfo("Installer Kinetik.command")
    cmd_info.create_system = 3
    cmd_info.external_attr = 0o100755 << 16
    archive.writestr(cmd_info, install_script, zipfile.ZIP_DEFLATED)
    archive.writestr("LISEZMOI-MAC.txt", readme_mac.encode("utf-8"))

print(output)
