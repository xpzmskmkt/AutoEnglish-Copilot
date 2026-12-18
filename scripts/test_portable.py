# offline tests
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock
import zipfile

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import portable


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _make_fixture(
    root: Path,
    version: str = "1.0.0",
    manifest_override: dict | None = None,
) -> dict[str, bytes]:
    dist = root / "dist"
    dist.mkdir()
    files: dict[str, bytes] = {
        "AutoEnglish.exe": b"MZ\x90\x00main-exe-binary",
        "AutoEnglish-cli.exe": b"MZ\x90\x00cli-exe-binary",
        "AutoEnglish-tray.exe": b"MZ\x90\x00tray-exe-binary",
        "LICENSE": b"MIT License\nSynthetic test license.\n",
        "THIRD-PARTY-NOTICES.txt": b"Third-party notices\n",
        "QUICKSTART.md": b"# Quickstart\nRun AutoEnglish.exe\n",
    }
    for name in portable.DIST_EXES:
        (dist / name).write_bytes(files[name])
    for name in portable.ROOT_FILES:
        (root / name).write_bytes(files[name])
    (root / "package.json").write_text(
        json.dumps({"name": "autolearn", "version": version}),
        encoding="utf-8",
    )
    manifest = {
        "source": {
            "package.json": _sha256(b"src-pkg"),
            "index.js": _sha256(b"src-index"),
        },
        "build": {
            "esbuild.config.mjs": _sha256(b"bld-cfg"),
            "scripts/build.mjs": _sha256(b"bld-script"),
            "webview/index.html": _sha256(b"bld-web"),
        },
        "outputs": {name: _sha256(files[name]) for name in portable.DIST_EXES},
    }
    if manifest_override is not None:
        manifest = manifest_override
    manifest_bytes = json.dumps(manifest, indent=2).encode("utf-8")
    (dist / "build-manifest.json").write_bytes(manifest_bytes)
    files["build-manifest.json"] = manifest_bytes
    return files


class PortableTests(unittest.TestCase):
    def test_valid_build_and_excludes_runtime_and_original_data(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            files = _make_fixture(root)
            (root / "runtime").mkdir()
            (root / "runtime" / "session.db").write_bytes(b"sqlite-runtime")
            (root / ".env").write_text("SECRET=1\n", encoding="utf-8")
            (root / "original-data.json").write_text("{\"user\":\"me\"}", encoding="utf-8")
            (root / "dist" / "runtime.log").write_text("runtime-log", encoding="utf-8")
            (root / "dist" / "keep.tmp").write_bytes(b"unrelated-partial")

            archive = portable.build(root)
            expected_zip = root / "dist" / "AutoEnglish-Copilot-v1.0.0-win64.zip"
            expected_sha = root / "dist" / "AutoEnglish-Copilot-v1.0.0-win64.zip.sha256"
            self.assertEqual(archive, expected_zip)
            self.assertTrue(expected_zip.is_file())
            self.assertTrue(expected_sha.is_file())

            sha_text = expected_sha.read_text(encoding="ascii")
            self.assertEqual(sha_text, f"{_sha256(expected_zip.read_bytes())}  {expected_zip.name}\n")

            with zipfile.ZipFile(expected_zip, "r") as zf:
                self.assertIsNone(zf.testzip())
                names = zf.namelist()
                self.assertEqual(len(names), 7)
                self.assertEqual(set(names), set(files.keys()))
                for info in zf.infolist():
                    self.assertFalse(info.is_dir())
                    self.assertEqual(info.compress_type, zipfile.ZIP_DEFLATED)
                    self.assertEqual(zf.read(info.filename), files[info.filename])

            self.assertEqual((root / "dist" / "keep.tmp").read_bytes(), b"unrelated-partial")
            self.assertEqual(list((root / "dist").glob(".AutoEnglish-*.tmp")), [])

    def test_rejects_altered_exe_and_preserves_unrelated_partials(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _make_fixture(root)
            unrelated = root / "dist" / "keep.tmp"
            unrelated.write_bytes(b"keep")
            (root / "dist" / "AutoEnglish-cli.exe").write_bytes(b"TAMPERED")

            with self.assertRaises(ValueError):
                portable.build(root)

            self.assertFalse((root / "dist" / "AutoEnglish-Copilot-v1.0.0-win64.zip").exists())
            self.assertFalse((root / "dist" / "AutoEnglish-Copilot-v1.0.0-win64.zip.sha256").exists())
            self.assertEqual(unrelated.read_bytes(), b"keep")
            self.assertEqual(list((root / "dist").glob(".AutoEnglish-*.tmp")), [])

    def test_rejects_manifest_extras_and_unsafe_entries(self) -> None:
        h = _sha256(b"x")
        base_outputs = {
            "AutoEnglish.exe": _sha256(b"MZ\x90\x00main-exe-binary"),
            "AutoEnglish-cli.exe": _sha256(b"MZ\x90\x00cli-exe-binary"),
            "AutoEnglish-tray.exe": _sha256(b"MZ\x90\x00tray-exe-binary"),
        }
        cases = [
            ("extra_top_key", {"source": {}, "build": {}, "outputs": dict(base_outputs), "meta": {"user": "alice"}}),
            ("missing_top_key", {"source": {}, "outputs": dict(base_outputs)}),
            ("extra_output", {"source": {}, "build": {}, "outputs": {**base_outputs, "extra.exe": h}}),
            ("missing_output", {"source": {}, "build": {}, "outputs": {"AutoEnglish.exe": base_outputs["AutoEnglish.exe"]}}),
            ("source_subdir", {"source": {"scripts/a.js": h}, "build": {}, "outputs": dict(base_outputs)}),
            ("source_traversal", {"source": {"../secret.txt": h}, "build": {}, "outputs": dict(base_outputs)}),
            ("source_win_path", {"source": {r"C:\Users\alice\a.txt": h}, "build": {}, "outputs": dict(base_outputs)}),
            ("build_arbitrary_dir", {"source": {}, "build": {"users/alice/a.js": h}, "outputs": dict(base_outputs)}),
            ("build_traversal", {"source": {}, "build": {"scripts/../evil.js": h}, "outputs": dict(base_outputs)}),
            ("build_backslash", {"source": {}, "build": {r"webview\index.html": h}, "outputs": dict(base_outputs)}),
            ("bad_hash", {"source": {"a.js": "not-a-sha256"}, "build": {}, "outputs": dict(base_outputs)}),
        ]
        for label, bad_manifest in cases:
            with self.subTest(label=label):
                with tempfile.TemporaryDirectory() as td:
                    root = Path(td)
                    _make_fixture(root, manifest_override=bad_manifest)
                    with self.assertRaises(ValueError):
                        portable.build(root)
                    self.assertEqual(list((root / "dist").glob("*.zip*")), [])

    def test_rejects_unsafe_versions(self) -> None:
        bad_versions = [
            "../3.0.0",
            "3.0.0/evil",
            r"3.0.0\evil",
            "v3.0.0",
            "03.0.0",
            "3.0",
            "3.0.0-alpha.01",
            "3.0.0\n",
            "3.0.0;calc",
            "",
        ]
        for version in bad_versions:
            with self.subTest(version=version):
                with tempfile.TemporaryDirectory() as td:
                    root = Path(td)
                    _make_fixture(root, version=version)
                    with self.assertRaises(ValueError):
                        portable.build(root)
                    self.assertEqual(list((root / "dist").glob("*.zip*")), [])

    def test_existing_zip_and_checksum_protected(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _make_fixture(root)
            existing_zip = root / "dist" / "AutoEnglish-Copilot-v1.0.0-win64.zip"
            existing_zip.write_bytes(b"protected-zip")
            with self.assertRaises(FileExistsError):
                portable.build(root)
            self.assertEqual(existing_zip.read_bytes(), b"protected-zip")
            self.assertFalse((root / "dist" / "AutoEnglish-Copilot-v1.0.0-win64.zip.sha256").exists())

        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _make_fixture(root)
            existing_sha = root / "dist" / "AutoEnglish-Copilot-v1.0.0-win64.zip.sha256"
            existing_sha.write_bytes(b"protected-sha\n")
            with self.assertRaises(FileExistsError):
                portable.build(root)
            self.assertEqual(existing_sha.read_bytes(), b"protected-sha\n")
            self.assertFalse((root / "dist" / "AutoEnglish-Copilot-v1.0.0-win64.zip").exists())

    def test_rejects_non_file_and_symlink(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _make_fixture(root)
            qs = root / "QUICKSTART.md"
            qs.unlink()
            qs.mkdir()
            with self.assertRaises(ValueError):
                portable.build(root)

        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _make_fixture(root)
            real_file = root / "real.md"
            real_file.write_bytes(b"real")
            qs = root / "QUICKSTART.md"
            qs.unlink()
            try:
                os.symlink(real_file, qs)
            except (OSError, NotImplementedError):
                return
            with self.assertRaises(ValueError):
                portable.build(root)

    def test_cleans_up_only_own_partials_on_verify_failure(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            _make_fixture(root)
            unrelated = root / "dist" / "keep.tmp"
            unrelated.write_bytes(b"keep")
            with mock.patch.object(portable, "_verify_zip", side_effect=ValueError("crc error")):
                with self.assertRaises(ValueError):
                    portable.build(root)
            self.assertEqual(unrelated.read_bytes(), b"keep")
            self.assertEqual(list((root / "dist").glob(".AutoEnglish-*.tmp")), [])
            self.assertEqual(list((root / "dist").glob("*.zip*")), [])


if __name__ == "__main__":
    unittest.main()
