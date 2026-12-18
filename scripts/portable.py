# portable archive
from __future__ import annotations

import errno
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
import tempfile
import zipfile

DIST_EXES = (
    "AutoEnglish.exe",
    "AutoEnglish-cli.exe",
    "AutoEnglish-tray.exe",
)
DIST_FILES = (*DIST_EXES, "build-manifest.json")
ROOT_FILES = (
    "LICENSE",
    "THIRD-PARTY-NOTICES.txt",
    "QUICKSTART.md",
)
MANIFEST_KEYS = frozenset(("source", "build", "outputs"))
BUILD_PREFIXES = frozenset(("scripts", "webview"))
SEMVER_RE = re.compile(
    r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)"
    r"(?:-(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)"
    r"(?:\.(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*))*)?"
    r"(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?"
)
SHA256_RE = re.compile(r"[0-9a-f]{64}")
SAFE_SEG_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,127}")
WIN_RESERVED = frozenset(
    {"con", "prn", "aux", "nul"}
    | {f"com{i}" for i in range(1, 10)}
    | {f"lpt{i}" for i in range(1, 10)}
)
CHUNK_SIZE = 65536
MAX_JSON_BYTES = 4 * 1024 * 1024
ZIP_EPOCH = (1980, 1, 1, 0, 0, 0)


def _is_reparse_link(st: os.stat_result) -> bool:
    if stat.S_ISLNK(st.st_mode):
        return True
    tag = getattr(st, "st_reparse_tag", 0)
    link_tags = {
        getattr(stat, "IO_REPARSE_TAG_SYMLINK", 0xA000000C),
        getattr(stat, "IO_REPARSE_TAG_MOUNT_POINT", 0xA0000003),
    }
    return bool(tag and tag in link_tags)


def _require_dir(path: Path) -> Path:
    st = os.lstat(path)
    if _is_reparse_link(st) or not stat.S_ISDIR(st.st_mode):
        raise ValueError(f"Expected non-symlink directory: {path}")
    return path


def _lstat_regular_file(path: Path, expected_parent: Path) -> os.stat_result:
    st = os.lstat(path)
    if _is_reparse_link(st) or not stat.S_ISREG(st.st_mode):
        raise ValueError(f"Expected regular non-symlink file: {path}")
    if path.resolve().parent != expected_parent:
        raise ValueError(f"Path escapes expected directory: {path}")
    return st


def _verify_same_file(lst: os.stat_result, fst: os.stat_result, path: Path) -> None:
    if not stat.S_ISREG(fst.st_mode):
        raise ValueError(f"Not a regular file: {path}")
    if lst.st_ino and fst.st_ino and (fst.st_ino != lst.st_ino or fst.st_dev != lst.st_dev):
        raise ValueError(f"File changed during read: {path}")


def _no_dup_pairs(pairs: list[tuple[str, object]]) -> dict[str, object]:
    out: dict[str, object] = {}
    for key, val in pairs:
        if key in out:
            raise ValueError(f"Duplicate JSON key: {key}")
        out[key] = val
    return out


def _no_json_const(token: str) -> object:
    raise ValueError(f"Invalid JSON constant: {token}")


def _read_json(path: Path, expected_parent: Path) -> dict[str, object]:
    lst = _lstat_regular_file(path, expected_parent)
    if lst.st_size > MAX_JSON_BYTES:
        raise ValueError(f"JSON file too large: {path}")
    with open(path, "rb") as fh:
        _verify_same_file(lst, os.fstat(fh.fileno()), path)
        raw = fh.read(MAX_JSON_BYTES + 1)
    if len(raw) > MAX_JSON_BYTES:
        raise ValueError(f"JSON file too large: {path}")
    try:
        data = json.loads(
            raw.decode("utf-8"),
            object_pairs_hook=_no_dup_pairs,
            parse_constant=_no_json_const,
        )
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValueError(f"Invalid JSON in {path.name}: {exc}") from exc
    if not isinstance(data, dict):
        raise ValueError(f"Expected JSON object in {path.name}")
    return data


def _read_version(root: Path, root_resolved: Path) -> str:
    pkg = _read_json(root / "package.json", root_resolved)
    version = pkg.get("version")
    if not isinstance(version, str) or len(version) > 128 or not SEMVER_RE.fullmatch(version):
        raise ValueError(f"Invalid semver version: {version!r}")
    return version


def _is_safe_segment(seg: str) -> bool:
    if not SAFE_SEG_RE.fullmatch(seg) or ".." in seg or seg.endswith("."):
        return False
    return seg.split(".", 1)[0].lower() not in WIN_RESERVED


def _is_safe_manifest_key(section: str, key: str) -> bool:
    if not isinstance(key, str) or not key or "\\" in key or ":" in key:
        return False
    if section == "build" and "/" in key:
        parts = key.split("/")
        if len(parts) < 2 or len(parts) > 8 or parts[0] not in BUILD_PREFIXES:
            return False
        return all(_is_safe_segment(part) for part in parts[1:])
    if "/" in key:
        return False
    return _is_safe_segment(key)


def _read_manifest_outputs(dist: Path, dist_resolved: Path) -> dict[str, str]:
    manifest = _read_json(dist / "build-manifest.json", dist_resolved)
    if set(manifest.keys()) != MANIFEST_KEYS:
        raise ValueError("build-manifest.json must have exact keys: source, build, outputs")
    for section in ("source", "build", "outputs"):
        mapping = manifest[section]
        if not isinstance(mapping, dict):
            raise ValueError(f"Manifest section {section!r} must be an object")
        for key, digest in mapping.items():
            if not _is_safe_manifest_key(section, key):
                raise ValueError(f"Unsafe manifest key in {section}: {key!r}")
            if not isinstance(digest, str) or not SHA256_RE.fullmatch(digest):
                raise ValueError(f"Invalid sha256 in {section}[{key!r}]")
    outputs = manifest["outputs"]
    assert isinstance(outputs, dict)
    if set(outputs.keys()) != set(DIST_EXES):
        raise ValueError("Manifest outputs must match exact allowlisted executables")
    return {k: str(v) for k, v in outputs.items()}


def _hash_regular_file(path: Path, expected_parent: Path) -> str:
    lst = _lstat_regular_file(path, expected_parent)
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        _verify_same_file(lst, os.fstat(fh.fileno()), path)
        while True:
            chunk = fh.read(CHUNK_SIZE)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def _write_zip_member(
    zf: zipfile.ZipFile,
    arcname: str,
    src: Path,
    expected_parent: Path,
) -> str:
    lst = _lstat_regular_file(src, expected_parent)
    zinfo = zipfile.ZipInfo(filename=arcname, date_time=ZIP_EPOCH)
    zinfo.compress_type = zipfile.ZIP_DEFLATED
    zinfo.create_system = 0
    zinfo.external_attr = 0
    h = hashlib.sha256()
    with open(src, "rb") as fin:
        _verify_same_file(lst, os.fstat(fin.fileno()), src)
        with zf.open(zinfo, "w") as fout:
            while True:
                chunk = fin.read(CHUNK_SIZE)
                if not chunk:
                    break
                h.update(chunk)
                fout.write(chunk)
    return h.hexdigest()


def _verify_zip(zip_path: Path, expected_hashes: dict[str, str]) -> None:
    with zipfile.ZipFile(zip_path, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            raise ValueError(f"ZIP CRC check failed for {bad}")
        infos = zf.infolist()
        names = [info.filename for info in infos]
        if len(names) != len(set(names)):
            raise ValueError("ZIP contains duplicate entries")
        if set(names) != set(expected_hashes):
            raise ValueError("ZIP entries do not match allowlist")
        for info in infos:
            if info.is_dir():
                raise ValueError(f"Unexpected directory entry: {info.filename}")
            if info.compress_type != zipfile.ZIP_DEFLATED:
                raise ValueError(f"Unexpected compression for {info.filename}")
            h = hashlib.sha256()
            with zf.open(info, "r") as member:
                while True:
                    chunk = member.read(CHUNK_SIZE)
                    if not chunk:
                        break
                    h.update(chunk)
            if h.hexdigest() != expected_hashes[info.filename]:
                raise ValueError(f"ZIP SHA256 mismatch for {info.filename}")


def _create_temp(directory: Path, prefix: str) -> Path:
    fd, raw_path = tempfile.mkstemp(prefix=prefix, suffix=".tmp", dir=str(directory))
    os.close(fd)
    return Path(raw_path)


def _safe_unlink(path: Path) -> None:
    try:
        path.unlink()
    except FileNotFoundError:
        pass


def _publish_exclusive(src: Path, dst: Path) -> None:
    try:
        os.link(src, dst)
    except FileExistsError:
        raise
    except OSError as exc:
        if exc.errno == errno.EEXIST:
            raise FileExistsError(str(dst)) from exc
        if os.path.lexists(dst):
            raise FileExistsError(str(dst)) from exc
        if os.name == "nt":
            os.rename(src, dst)
            return
        fd = os.open(dst, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o644)
        try:
            with os.fdopen(fd, "wb") as out, open(src, "rb") as inp:
                while True:
                    chunk = inp.read(CHUNK_SIZE)
                    if not chunk:
                        break
                    out.write(chunk)
        except BaseException:
            _safe_unlink(dst)
            raise


def build(root: Path) -> Path:
    root = Path(root)
    _require_dir(root)
    root_resolved = root.resolve()
    dist = root / "dist"
    _require_dir(dist)
    dist_resolved = dist.resolve()
    if dist_resolved.parent != root_resolved:
        raise ValueError("dist directory escapes project root")

    version = _read_version(root, root_resolved)
    manifest_outputs = _read_manifest_outputs(dist, dist_resolved)

    zip_name = f"AutoEnglish-Copilot-v{version}-win64.zip"
    zip_path = dist / zip_name
    sha_path = dist / f"{zip_name}.sha256"
    if os.path.lexists(zip_path):
        raise FileExistsError(f"Archive already exists: {zip_path}")
    if os.path.lexists(sha_path):
        raise FileExistsError(f"Checksum already exists: {sha_path}")

    inputs: list[tuple[str, Path, Path]] = [
        *((name, dist / name, dist_resolved) for name in DIST_FILES),
        *((name, root / name, root_resolved) for name in ROOT_FILES),
    ]
    expected_hashes: dict[str, str] = {}
    for arcname, src, parent in inputs:
        digest = _hash_regular_file(src, parent)
        if arcname in manifest_outputs and digest != manifest_outputs[arcname]:
            raise ValueError(f"Output SHA256 mismatch for {arcname}")
        expected_hashes[arcname] = digest

    own_partials: list[Path] = []
    published_zip = False
    try:
        tmp_zip = _create_temp(dist, f".{zip_name}.")
        own_partials.append(tmp_zip)
        with zipfile.ZipFile(tmp_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for arcname, src, parent in inputs:
                streamed = _write_zip_member(zf, arcname, src, parent)
                if streamed != expected_hashes[arcname]:
                    raise ValueError(f"Input changed during archiving: {arcname}")
        _verify_zip(tmp_zip, expected_hashes)
        zip_digest = _hash_regular_file(tmp_zip, dist_resolved)

        tmp_sha = _create_temp(dist, f".{sha_path.name}.")
        own_partials.append(tmp_sha)
        with open(tmp_sha, "wb") as fh:
            fh.write(f"{zip_digest}  {zip_name}\n".encode("ascii"))

        if os.path.lexists(zip_path):
            raise FileExistsError(f"Archive already exists: {zip_path}")
        if os.path.lexists(sha_path):
            raise FileExistsError(f"Checksum already exists: {sha_path}")

        _publish_exclusive(tmp_zip, zip_path)
        published_zip = True
        _publish_exclusive(tmp_sha, sha_path)
        return zip_path
    except BaseException:
        if published_zip:
            _safe_unlink(zip_path)
        raise
    finally:
        for partial in own_partials:
            _safe_unlink(partial)


def main() -> int:
    archive = build(Path(__file__).resolve().parents[1])
    print(archive)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"error: {exc}", file=sys.stderr)
        raise SystemExit(1)
