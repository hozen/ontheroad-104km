import json
import tempfile
import unittest
from pathlib import Path

from build import read_input, reconcile, write


class IntakeTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.inbox = self.root / "inbox"
        self.inbox.mkdir()
        self.data = self.root / "data"
        self.day = "2026-12-23"
        self.item = {"id": "episode-one", "title": "An episode", "type": "podcast",
                     "sourceUrl": "https://example.org/one", "rights": "link-only"}

    def input(self, items=None, suffix=".json"):
        path = self.inbox / (self.day + suffix)
        source = {"date": self.day, "theme": "An edition", "items": items or [self.item]}
        if suffix == ".md":
            path.write_text("```json\n" + json.dumps(source) + "\n```\n", encoding="utf-8")
        else:
            write(path, source)
        return path

    def seed(self, editions=None):
        write(self.data / "archive-index.json", {"startMonth": "2026-12", "editions": editions or {}})
        write(self.data / "week.json", {"days": {}})

    def test_create_and_repeat_deterministically(self):
        self.seed()
        self.input(suffix=".md")
        reconcile(self.root, self.inbox)
        first = {p: p.read_bytes() for p in self.data.rglob("*.json")}
        reconcile(self.root, self.inbox)
        self.assertEqual(first, {p: p.read_bytes() for p in self.data.rglob("*.json")})

    def test_preserve_original_and_append_once(self):
        self.seed({self.day: {"archive": self.day}})
        archive = self.data / f"weeks/{self.day}.json"
        write(archive, {"days": {self.day: {"primary": [
            {"id": "older", "title": "Original", "url": "https://example.org/older"}
        ]}}})
        previous = archive.read_bytes()
        self.input()
        reconcile(self.root, self.inbox)
        reconcile(self.root, self.inbox)
        self.assertEqual(previous, archive.read_bytes())
        supplement = json.loads((self.data / f"supplements/{self.day}.json").read_text(encoding="utf-8"))
        self.assertEqual([self.item["id"]], [x["id"] for x in supplement["days"][self.day]["primary"]])

    def test_duplicate_and_unapproved_audio_fail(self):
        with self.assertRaisesRegex(ValueError, "Duplicate episode"):
            read_input(self.input([self.item, self.item]))
        with self.assertRaisesRegex(ValueError, "Link-only"):
            read_input(self.input([{**self.item, "audio": "https://example.org/audio.mp3"}]))

    def test_invalid_dates_and_private_urls_fail(self):
        bad = self.inbox / "2026-02-30.json"
        write(bad, {"date": "2026-02-30", "theme": "Invalid", "items": [self.item]})
        with self.assertRaises(ValueError):
            read_input(bad)
        with self.assertRaisesRegex(ValueError, "IP-literal"):
            read_input(self.input([{**self.item, "sourceUrl": "https://127.0.0.1/one"}]))
