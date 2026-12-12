"""Tests of sprite.py, sfx.mjs and music.py: python3 -m unittest assets_test (sfx needs `just setup` once)."""
import base64
import json
import subprocess
import sys
import tempfile
import unittest
import wave
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
PALETTE = {"k": "#102030", "r": "#ff000080", ".": None}


def run(*cmd):
    return subprocess.run([str(c) for c in cmd], capture_output=True, text=True)


class SpriteTest(unittest.TestCase):
    def sprite(self, spec):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        (Path(tmp.name) / "hero.json").write_text(json.dumps(spec))
        return Path(tmp.name), run(sys.executable, HERE / "sprite.py", Path(tmp.name) / "hero.json", Path(tmp.name) / "out", "--preview", Path(tmp.name) / "p.png")

    def test_sheet_is_frames_side_by_side_with_exact_pixels(self):
        tmp, done = self.sprite({"palette": PALETTE, "animations": {"idle": [["k.", ".r"], ["rr", "k."]]}})
        self.assertEqual(done.returncode, 0, done.stderr)
        image = Image.open(tmp / "out" / "hero_idle.png")
        self.assertEqual(image.size, (4, 2))
        self.assertEqual(image.getpixel((0, 0)), (16, 32, 48, 255))
        self.assertEqual(image.getpixel((1, 0)), (0, 0, 0, 0))
        self.assertEqual(image.getpixel((1, 1)), (255, 0, 0, 128))
        self.assertEqual(image.getpixel((2, 0)), (255, 0, 0, 128))
        self.assertTrue((tmp / "p.png").exists())

    def test_bad_specs_fail_naming_the_place(self):
        cases = {
            "idle frame 1 row 1: width 1": {"idle": [["kk", "kk"], ["kk", "k"]]},
            "idle frame 0 row 0 col 1: 'x'": {"idle": [["kx"]]},
            "frames differ in size": {"idle": [["kk"], ["kk", "kk"]]},
        }
        for message, animations in cases.items():
            with self.subTest(message):
                _, done = self.sprite({"palette": PALETTE, "animations": animations})
                self.assertEqual(done.returncode, 1)
                self.assertIn(message, done.stderr)
        _, done = self.sprite({"palette": {"k": "red"}, "animations": {"a": [["k"]]}})
        self.assertIn("not #rrggbb", done.stderr)


class SfxTest(unittest.TestCase):
    def sfx(self, tmp, name, preset, seed):
        path = Path(tmp) / name
        done = run("node", HERE / "sfx.mjs", preset, path, "--seed", seed)
        self.assertEqual(done.returncode, 0, done.stderr)
        return path

    def test_same_seed_same_bytes_and_a_real_wav(self):
        with tempfile.TemporaryDirectory() as tmp:
            a, b = self.sfx(tmp, "a.wav", "jump", 3), self.sfx(tmp, "b.wav", "jump", 3)
            c = self.sfx(tmp, "c.wav", "jump", 4)
            self.assertEqual(a.read_bytes(), b.read_bytes())
            self.assertNotEqual(a.read_bytes(), c.read_bytes())
            with wave.open(str(a)) as file:
                self.assertEqual((file.getframerate(), file.getsampwidth()), (44100, 2))
                self.assertGreater(file.getnframes(), 1000)

    def test_unknown_preset_fails(self):
        done = run("node", HERE / "sfx.mjs", "nope", "x.wav")
        self.assertEqual(done.returncode, 1)


class MusicTest(unittest.TestCase):
    def render(self, score):
        with tempfile.TemporaryDirectory() as tmp:
            score_path, out = Path(tmp) / "s.json", Path(tmp) / "loop.wav"
            score_path.write_text(json.dumps(score))
            done = run(sys.executable, HERE / "music.py", score_path, out)
            return done, (out.read_bytes() if out.exists() else None)

    def score(self, **overrides):
        score = {
            "tempo": 120,
            "beats_per_bar": 4,
            "bars": 2,
            "tracks": [
                {"wave": "square", "volume": 0.9, "notes": [["C4", 4], ["F#3", 2], ["R", 2]]},
                {"wave": "noise", "volume": 0.9, "notes": [["C4", 8]]},
            ],
        }
        score.update(overrides)
        return score

    def test_loop_length_peak_and_determinism(self):
        done, first = self.render(self.score())
        self.assertEqual(done.returncode, 0, done.stderr)
        _, second = self.render(self.score())
        self.assertEqual(first, second)
        with tempfile.NamedTemporaryFile(suffix=".wav") as file:
            file.write(first)
            file.flush()
            with wave.open(file.name) as wav:
                self.assertEqual(wav.getnframes(), 8 * 22050)  # 8 beats at 120 bpm = 4 s
                samples = wav.readframes(wav.getnframes())
        import numpy as np

        data = np.frombuffer(samples, "<i2").astype(float) / 32768
        self.assertLessEqual(np.max(np.abs(data)), 0.9 + 1e-3)
        self.assertGreater(np.max(np.abs(data)), 0.5)
        self.assertLess(abs(data[-1]), 0.005)  # the last note fades out, so the loop closes without a click

    def test_bad_scores_fail(self):
        short = self.score(tracks=[{"wave": "square", "notes": [["C4", 3]]}])
        long = self.score(tracks=[{"wave": "square", "notes": [["C4", 8.5]]}])
        for score, message in [
            (short, "has 3 beats, the loop is 8"),
            (long, "has 8.5 beats, the loop is 8"),
            (self.score(tracks=[{"wave": "square", "notes": [["H4", 8]]}]), "not a note"),
            (self.score(tracks=[{"wave": "sine", "notes": [["R", 8]]}]), "wave must be"),
            (self.score(tracks=[{"wave": "square", "notes": ["C4"]}]), "note 'C4' must be [name, beats]"),
            (self.score(tracks=[{"wave": "square", "notes": [["C4", "8"]]}]), "must be [name, beats]"),
        ]:
            with self.subTest(message):
                done, out = self.render(score)
                self.assertEqual(done.returncode, 1)
                self.assertIn(message, done.stderr)
                self.assertIsNone(out)


SPEC = {"palette": {"k": "#102030", "r": "#ff0000", ".": None}, "animations": {"idle": [["k.", ".r"], ["rr", "k."]]}}


def make_game(tmp, sprite=True):
    game = Path(tmp) / "game"
    (game / "assets" / "source").mkdir(parents=True)
    (game / "project.godot").write_text("")
    if sprite:
        (game / "assets" / "source" / "hero.json").write_text(json.dumps(SPEC))
        done = run(sys.executable, HERE / "sprite.py", game / "assets" / "source" / "hero.json", game / "assets" / "sprites")
        assert done.returncode == 0, done.stderr
    return game


def gallery(game):
    done = run(sys.executable, HERE / "gallery.py", game)
    return done, (game / "assets" / "gallery.html")


class ArtShTest(unittest.TestCase):
    def test_sprite_sfx_and_music_of_one_name_keep_three_sources(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp, sprite=False)
            spec, score = Path(tmp) / "boss.json", Path(tmp) / "boss_score.json"
            spec.write_text(json.dumps(SPEC))
            score.write_text(json.dumps({"tempo": 120, "beats_per_bar": 4, "bars": 1, "tracks": [{"wave": "square", "notes": [["C4", 4]]}]}))
            for args in (("sprite", game, spec), ("sfx", game, "jump", "boss.wav", "--seed", 7), ("music", game, score, "boss.wav")):
                done = run("bash", HERE / "art.sh", *args)
                self.assertEqual(done.returncode, 0, done.stderr)
            source = game / "assets" / "source"
            self.assertIn("animations", json.loads((source / "boss.json").read_text()))
            self.assertEqual(json.loads((source / "boss.sfx.json").read_text()), {"preset": "jump", "seed": 7})
            self.assertIn("tracks", json.loads((source / "boss.music.json").read_text()))
            self.assertTrue((game / "assets" / "audio" / "music" / "boss.wav").exists())
            self.assertEqual(run("bash", HERE / "art.sh", "sprite", Path(tmp) / "nope", spec).returncode, 1)


class CheckTest(unittest.TestCase):
    def check(self, game):
        return run(sys.executable, HERE / "sprite.py", game / "assets" / "source" / "hero.json", game / "assets" / "sprites", "--check")

    def test_matching_sheet_passes_and_check_writes_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp)
            sheet = game / "assets" / "sprites" / "hero_idle.png"
            before = sheet.stat().st_mtime_ns
            self.assertEqual(self.check(game).returncode, 0)
            self.assertEqual(sheet.stat().st_mtime_ns, before)

    def test_changed_spec_or_missing_sheet_fails_naming_the_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp)
            spec = game / "assets" / "source" / "hero.json"
            spec.write_text(json.dumps({**SPEC, "palette": {**SPEC["palette"], "r": "#00ff00"}}))
            done = self.check(game)
            self.assertEqual(done.returncode, 1)
            self.assertIn("hero_idle.png", done.stderr)
            (game / "assets" / "sprites" / "hero_idle.png").unlink()
            self.assertIn("missing", self.check(game).stderr)


class GalleryTest(unittest.TestCase):
    def test_lists_sprite_audio_and_static_image_with_facts(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp)
            (game / "assets" / "audio").mkdir()
            done = run("node", HERE / "sfx.mjs", "jump", game / "assets" / "audio" / "jump.wav")
            self.assertEqual(done.returncode, 0, done.stderr)
            Image.new("RGBA", (3, 3), (1, 2, 3, 255)).save(game / "assets" / "bg.png")
            done, page = gallery(game)
            self.assertEqual(done.returncode, 0, done.stderr)
            html = page.read_text()
            for text in ("hero_idle", "2 frames", "2x2", "#102030", "#ff0000", "jump.wav", "bg.png", "data:audio/wav;base64", "data:image/gif;base64"):
                self.assertIn(text, html)
            self.assertNotIn("model-viewer", html)

    def test_tabs_search_data_and_volume(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp)
            (game / "assets" / "audio").mkdir()
            run("node", HERE / "sfx.mjs", "jump", game / "assets" / "audio" / "Jump.wav")
            Image.new("RGBA", (3, 3), (1, 2, 3, 255)).save(game / "assets" / "bg.png")
            _, page = gallery(game)
            html = page.read_text()
            for tab in ('data-tab="home" aria-selected="true">Home (3)<', 'data-tab="sprites">Sprites (1)<', 'data-tab="audio">Audio (1)<', 'data-tab="images">Images (1)<'):
                self.assertIn(tab, html)
            self.assertNotIn('data-tab="models"', html)
            self.assertIn('data-type="sprites" data-search="hero_idle assets/sprites/hero_idle.png #102030 #ff0000"', html)
            self.assertIn('data-type="audio" data-search="jump.wav assets/audio/jump.wav"', html)
            self.assertIn("a.volume=0.5", html)
            self.assertEqual(html.count(base64.b64encode((game / "assets" / "audio" / "Jump.wav").read_bytes()).decode()), 1)

    def test_blend_in_assets_source_is_listed_but_specs_are_not(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp)
            (game / "assets" / "source" / "hero.blend").write_bytes(b"BLENDER")
            _, page = gallery(game)
            html = page.read_text()
            self.assertIn('data-type="other" data-search="hero.blend assets/source/hero.blend"', html)
            self.assertNotIn("hero.json", html.replace("assets/sprites/hero_idle.png", ""))

    def test_wide_png_outside_sprites_is_a_plain_image(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp, sprite=False)
            Image.new("RGBA", (64, 32), (1, 2, 3, 255)).save(game / "assets" / "banner.png")
            _, page = gallery(game)
            html = page.read_text()
            self.assertNotIn("estimated", html)
            self.assertIn('data-type="images"', html)

    def test_large_audio_is_linked_not_embedded(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp, sprite=False)
            (game / "assets" / "audio").mkdir()
            big = game / "assets" / "audio" / "big.wav"
            with wave.open(str(big), "wb") as file:
                file.setnchannels(1)
                file.setsampwidth(2)
                file.setframerate(44100)
                file.writeframes(bytes(5_000_000))
            _, page = gallery(game)
            html = page.read_text()
            self.assertIn('src="audio/big.wav"', html)
            self.assertIn("linked, not embedded", html)
            self.assertLess(len(html), 200_000)

    def test_same_assets_same_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp)
            _, page = gallery(game)
            first = page.read_bytes()
            gallery(game)
            self.assertEqual(first, page.read_bytes())

    def test_empty_game_says_so(self):
        with tempfile.TemporaryDirectory() as tmp:
            done, page = gallery(make_game(tmp, sprite=False))
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertIn("No assets yet", page.read_text())
            self.assertNotIn("data-tab=", page.read_text())

    def test_sheet_without_spec_is_marked_estimated(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp, sprite=False)
            (game / "assets" / "sprites").mkdir()
            Image.new("RGBA", (24, 8), (255, 0, 0, 255)).save(game / "assets" / "sprites" / "orc.png")
            _, page = gallery(game)
            self.assertIn("3 frames (estimated)", page.read_text())

    def test_glb_embeds_the_viewer_once(self):
        import struct

        body = b'{"asset":{"version":"2.0"}}'
        body += b" " * (-len(body) % 4)
        glb = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(body)) + struct.pack("<I4s", len(body), b"JSON") + body
        with tempfile.TemporaryDirectory() as tmp:
            game = make_game(tmp, sprite=False)
            (game / "assets" / "models").mkdir()
            for name in ("a.glb", "b.glb"):
                (game / "assets" / "models" / name).write_bytes(glb)
            done, page = gallery(game)
            self.assertEqual(done.returncode, 0, done.stderr)
            html = page.read_text()
            self.assertEqual(html.count('id="model-viewer-lib"'), 1)
            self.assertEqual(html.count('src="data:model/gltf-binary'), 2)
            self.assertEqual(html.count('<model-viewer loading="lazy"'), 2)


if __name__ == "__main__":
    unittest.main()
