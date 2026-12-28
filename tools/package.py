"""Create the offline release from an explicit list of built files."""

import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
archive = root / f"Sovereign-v{version}.zip"
files = ("index.html", "journal.html", "privacy.html", "terms.html", "licenses.html", "credits.txt", "LICENSE",
         "THIRD_PARTY_NOTICES.txt")

for name in ("LICENSE", "THIRD_PARTY_NOTICES.txt"):
    original = (root / name).read_bytes()
    if (dist / name).read_bytes() != original or original.replace(b"\r\n", b"\n") not in (
        dist / "credits.txt"
    ).read_bytes():
        raise ValueError(f"Missing or outdated {name}")

with ZipFile(archive, "w") as output:
    for name in files:
        data = (dist / name).read_bytes()
        if b"googletagmanager.com" in data or b"google-analytics.com" in data:
            raise ValueError(f"Found analytics code in {name}")
        info = ZipInfo(name)  # Fixed timestamps and permissions across builds
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        output.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)

with ZipFile(archive) as check:
    for name in files:
        if check.read(name) != (dist / name).read_bytes():
            raise ValueError(f"Archive verification failed for {name}")

checksum = hashlib.sha256(archive.read_bytes()).hexdigest()
line = f"{checksum}  {archive.name}\n"
(dist / "SHA256SUMS").write_bytes(line.encode("ascii"))
print(line, end="")
