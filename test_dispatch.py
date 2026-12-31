import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import pipeline
import worker


class Dispatch(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.j = Path(tmp.name)
        profile = self.j / ".hermes/profiles/winter-fe"
        profile.mkdir(parents=True)
        (profile / "SOUL.md").touch()
        self.cli = self.j / ".gemini/bin/agy"
        self.cli.parent.mkdir(parents=True)
        self.home = patch.object(worker, "HOME", self.j)
        self.home.start()
        self.addCleanup(self.home.stop)

    def test_faults(self):
        (self.j / "fe").mkdir()
        self.cli.write_text("#!/bin/sh\nexit 42\n")
        with self.assertRaises(PermissionError):
            worker.invoke(self.j, "fe", "test")
        self.cli.chmod(0o700)
        with self.assertRaisesRegex(RuntimeError, "exit=42"):
            worker.invoke(self.j, "fe", "test")
        self.cli.write_text("#!/bin/sh\nexec sleep 15\n")
        with self.assertRaisesRegex(RuntimeError, "timeout"):
            worker.invoke(self.j, "fe", "test", 0.1)

    def test_fix_review(self):
        repo = str(Path(__file__).resolve().parent / "smoke")
        spec = {
            "repo": repo,
            "base": pipeline.git(repo, "rev-parse", "HEAD").decode().strip(),
            "contract": "ping",
            "fe": "f",
            "be": "b",
        }
        (self.j / "task.json").write_text(worker.json.dumps(spec))
        calls = []

        def fake(j, role, prompt):
            calls.append(role)
            if role == "review":
                return worker.json.dumps(
                    {"fe": "fix" if calls.count("review") == 1 else "", "be": ""}
                )
            folder = j / role / ("frontend" if role == "fe" else "backend")
            folder.mkdir(exist_ok=True)
            (folder / "x").write_text(prompt)
            return "ok"

        with patch.object(pipeline, "invoke", fake):
            pipeline.pipeline(self.j)
        self.assertEqual(calls.count("be"), 1)
        self.assertEqual(calls.count("fe"), 2)
        self.assertEqual(calls.count("review"), 2)
        self.assertEqual((self.j / "state").read_text(), "passed")
