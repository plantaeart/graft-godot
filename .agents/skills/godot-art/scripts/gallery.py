#!/usr/bin/env python3
"""One self-contained HTML page with every asset of a game: sprites (animated), audio (with waveform), models, images.

Usage: gallery.py <game> [out.html]      default: <game>/assets/gallery.html

Sprite sheets are the <name>_<animation>.png files that sprite.py writes; their frame count and palette come from the
spec <name>.json in assets/source/. A sheet without a spec whose width is a whole number of square frames is shown as an
estimate. Audio is .wav, .ogg or .mp3, models are .glb (the viewer, about 1 MB, is embedded only when there is one:
`just setup` installs it). Images, audio and models are embedded as base64, so the file opens from any browser.
The same assets give the same bytes: sorted names, no dates.
"""
import base64
import html
import io
import json
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

AUDIO = {".wav": "audio/wav", ".ogg": "audio/ogg", ".mp3": "audio/mpeg"}
IMAGES = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}
MODEL_LIB = Path(__file__).resolve().parents[4] / ".cache/modelviewer/node_modules/@google/model-viewer/dist/model-viewer-umd.min.js"
FRAME_MS = 125
BACKDROP = (70, 70, 80, 255)
PEAKS = 600
WARN_BYTES = 25_000_000
LINK_OVER = 4_000_000  # an audio or model file bigger than this is linked by path, not embedded

CSS = """
body{background:#222;color:#eee;font:15px/1.4 sans-serif;max-width:1100px;margin:2em auto;padding:0 1em}
h1,h2{font-weight:600}h2{border-bottom:1px solid #444;padding-bottom:.2em;margin-top:2em}
.grid{display:flex;flex-wrap:wrap;gap:16px}.card{background:#2c2c34;border-radius:8px;padding:12px;min-width:200px}
.card h3{margin:0 0 .4em;font-size:15px}.meta{color:#aaa;font-size:13px}.sprite,.still{image-rendering:pixelated;display:block;margin:8px 0}.still{max-width:100%}
.palette span{display:inline-block;width:16px;height:16px;margin:1px;border:1px solid #111}
audio{width:300px;margin-top:6px}svg{display:block;background:#1c1c22}
a{color:#8ab4f8}details{margin-top:6px}pre{max-width:320px;overflow:auto;font-size:11px}
[hidden]{display:none!important}header{display:flex;flex-wrap:wrap;align-items:center;gap:16px}
#q{flex:1;min-width:220px;padding:8px 10px;border-radius:6px;border:1px solid #444;background:#1c1c22;color:#eee;font-size:15px}
nav{display:flex;flex-wrap:wrap;gap:6px;margin:1em 0}nav button{background:#2c2c34;color:#ddd;border:1px solid #444;border-radius:6px;padding:6px 12px;font-size:14px;cursor:pointer}
nav button[aria-selected=true]{background:#38b764;color:#102010;border-color:#38b764}#status{color:#aaa}
"""
JS = """
const zoom=document.getElementById('zoom'),q=document.getElementById('q'),status=document.getElementById('status');
const tabs=[...document.querySelectorAll('nav button')],cards=[...document.querySelectorAll('.card')],sections=[...document.querySelectorAll('main section')];
function applyZoom(){document.querySelectorAll('.sprite').forEach(i=>{i.style.width=(i.dataset.w*zoom.value)+'px'})}
const state={tab:'home',q:''};
function readHash(){const p=new URLSearchParams(location.hash.slice(1));state.tab=tabs.some(t=>t.dataset.tab===p.get('tab'))?p.get('tab'):'home';state.q=p.get('q')||'';q.value=state.q}
function render(){
 const words=state.q.toLowerCase().split(/\\s+/).filter(Boolean);let shown=0;
 cards.forEach(c=>{const s=c.dataset.search;const ok=words.length?words.every(w=>s.includes(w)):(state.tab==='home'||state.tab===c.dataset.type);c.hidden=!ok;if(ok)shown++});
 sections.forEach(s=>{const n=s.querySelectorAll('.card:not([hidden])').length;s.hidden=!n;s.querySelector('h2').textContent=s.dataset.title+' ('+n+')'});
 tabs.forEach(t=>t.setAttribute('aria-selected',String(!words.length&&t.dataset.tab===state.tab)));
 status.textContent=words.length?(shown?shown+' match'+(shown>1?'es':''):'No match'):'';
 zoom.parentElement.hidden=!(words.length||state.tab==='home'||state.tab==='sprites');
 const p=new URLSearchParams();if(state.tab!=='home')p.set('tab',state.tab);if(state.q)p.set('q',state.q);
 history.replaceState(null,'',p.toString()?'#'+p:location.pathname+location.search);
}
tabs.forEach(t=>t.addEventListener('click',()=>{state.tab=t.dataset.tab;state.q='';q.value='';render()}));
q.addEventListener('input',()=>{state.q=q.value;render()});
zoom.addEventListener('change',applyZoom);applyZoom();readHash();render();
document.querySelectorAll('audio').forEach(a=>{a.volume=0.5;const d=a.parentElement.querySelector('.dur');
const show=()=>{if(d&&isFinite(a.duration))d.textContent=a.duration.toFixed(2)+' s'};a.addEventListener('loadedmetadata',show);show();
const l=a.parentElement.querySelector('input[type=checkbox]');if(l)l.addEventListener('change',()=>{a.loop=l.checked})});
"""


def uri(mime, data):
    return f"data:{mime};base64,{base64.b64encode(data).decode()}"


def esc(text):
    return html.escape(str(text))


def load_specs(source):
    specs = {}
    for path in sorted(source.glob("*.json")):
        try:
            data = json.loads(path.read_text())
        except json.JSONDecodeError:
            continue
        if isinstance(data, dict) and "animations" in data and "palette" in data:
            specs[path.stem] = (data, path.read_text())
    return specs


def palette(image):
    colors = {px for _, px in image.getcolors(image.width * image.height) if px[3] > 0}
    return [f"#{r:02x}{g:02x}{b:02x}" for r, g, b, _ in sorted(colors)][:32]


def gif(image, frames):
    """The sheet's frames as one looping GIF on a dark backdrop, or the PNG when there is one frame."""
    fw = image.width // frames
    out = []
    for i in range(frames):
        frame = Image.new("RGBA", (fw, image.height), BACKDROP)
        frame.alpha_composite(image.crop((i * fw, 0, (i + 1) * fw, image.height)))
        out.append(frame.convert("RGB").convert("P", palette=Image.ADAPTIVE))
    buffer = io.BytesIO()
    out[0].save(buffer, "GIF", save_all=True, append_images=out[1:], duration=FRAME_MS, loop=0, optimize=False)
    return buffer.getvalue()


def attrs(kind, *words):
    """data-type for the tabs, data-search (lowercase name, path, colours) for the search box."""
    return f' data-type="{kind}" data-search="{esc(" ".join(words).lower())}"'


def sprite_card(path, rel, image, frames, note, spec_text):
    fw = image.width // frames
    if frames > 1:
        src = uri("image/gif", gif(image, frames))
    else:
        flat = Image.new("RGBA", image.size, BACKDROP)
        flat.alpha_composite(image)
        buffer = io.BytesIO()
        flat.save(buffer, "PNG")
        src = uri("image/png", buffer.getvalue())
    colors = "".join(f'<span title="{c}" style="background:{c}"></span>' for c in palette(image))
    names = " ".join(palette(image))
    details = f"<details><summary>spec</summary><pre>{esc(spec_text)}</pre></details>" if spec_text else ""
    sheet_png = io.BytesIO()
    image.save(sheet_png, "PNG")
    return (
        f'<div class="card"{attrs("sprites", path.stem, rel, names)}><h3>{esc(path.stem)}</h3>'
        f'<img class="sprite" data-w="{fw}" width="{fw}" src="{src}" alt="{esc(path.stem)}">'
        f'<div class="meta">{frames} frame{"s" if frames != 1 else ""}{note}, {fw}x{image.height}<br>{esc(rel)}</div>'
        f'<div class="palette" title="{names}">{colors}</div>'
        f'<a href="{uri("image/png", sheet_png.getvalue())}" download="{esc(path.name)}">sheet png</a>{details}</div>'
    )


def waveform(path):
    """An inline SVG of the audio's peaks, or nothing when ffmpeg cannot decode it."""
    run = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", "8000", "-"], capture_output=True)
    if run.returncode != 0 or not run.stdout:
        return ""
    data = np.frombuffer(run.stdout, "<i2").astype(float) / 32768
    chunks = np.array_split(data, min(PEAKS, len(data)))
    top = " ".join(f"{i},{30 - 30 * c.max():.1f}" for i, c in enumerate(chunks))
    bottom = " ".join(f"{i},{30 - 30 * c.min():.1f}" for i, c in reversed(list(enumerate(chunks))))
    return f'<svg viewBox="0 0 {len(chunks)} 60" width="300" height="60" preserveAspectRatio="none"><polygon fill="#5fcde4" points="{top} {bottom}"/></svg>'


def media(path, mime, base):
    """The src of a media file: embedded, or its path from the page when it is big. Returns (src, note)."""
    if path.stat().st_size > LINK_OVER:
        return esc(Path(os.path.relpath(path, base)).as_posix()), " (linked, not embedded)"
    return uri(mime, path.read_bytes()), ""


def audio_card(path, rel, base):
    src, note = media(path, AUDIO[path.suffix], base)
    return (
        f'<div class="card"{attrs("audio", path.name, rel)}><h3>{esc(path.name)}</h3>{waveform(path)}'
        f'<audio controls src="{src}"></audio>'
        f'<div class="meta"><span class="dur"></span> <label><input type="checkbox"> loop</label><br>{esc(rel)}{note}</div></div>'
    )


def model_card(path, rel, base):
    src, note = media(path, "model/gltf-binary", base)
    return (
        f'<div class="card"{attrs("models", path.name, rel)}><h3>{esc(path.name)}</h3>'
        f'<model-viewer loading="lazy" camera-controls auto-rotate shadow-intensity="1" src="{src}"></model-viewer>'
        f'<div class="meta">{esc(rel)}{note}</div></div>'
    )


def build(game, base):
    assets = game / "assets"
    specs = load_specs(assets / "source")
    files = sorted(p for p in assets.rglob("*") if p.is_file() and not any(part.startswith(".") for part in p.relative_to(assets).parts))
    # assets/source/ holds the JSON sources the page reads (and may hold .blend files, which are listed)
    files = [p for p in files if p.name != "gallery.html" and p.suffix != ".import" and not ("source" in p.relative_to(assets).parts[:-1] and p.suffix == ".json")]
    claimed = {}
    for stem, (spec, text) in specs.items():
        for name, frames in spec["animations"].items():
            claimed[f"{stem}_{name}.png"] = (len(frames), text)
    sections = {"sprites": [], "audio": [], "models": [], "images": [], "other": []}
    titles = {"sprites": "Sprites", "audio": "Audio", "models": "3D models", "images": "Images", "other": "Other files"}
    models = False
    total = 0
    for path in files:
        rel = path.relative_to(game).as_posix()
        total += path.stat().st_size
        suffix = path.suffix.lower()
        if suffix == ".png" and path.name in claimed:
            frames, text = claimed[path.name]
            image = Image.open(path).convert("RGBA")
            note = "" if image.width % frames == 0 else " (spec out of date: the sheet is not that many frames wide)"
            sections["sprites"].append(sprite_card(path, rel, image, frames if not note else 1, note, text))
        elif suffix in IMAGES:
            image = Image.open(path).convert("RGBA")
            if suffix == ".png" and path.relative_to(assets).parts[0] == "sprites" and image.width > image.height and image.width % image.height == 0:
                sections["sprites"].append(sprite_card(path, rel, image, image.width // image.height, " (estimated)", ""))
            else:
                src = uri(IMAGES[suffix], path.read_bytes())
                sections["images"].append(f'<div class="card"{attrs("images", path.name, rel)}><h3>{esc(path.name)}</h3><img class="still" width="{image.width}" src="{src}"><div class="meta">{image.width}x{image.height}<br>{esc(rel)}</div></div>')
        elif suffix in AUDIO:
            sections["audio"].append(audio_card(path, rel, base))
        elif suffix == ".glb":
            models = True
            sections["models"].append(model_card(path, rel, base))
        elif suffix in (".blend", ".gltf", ".fbx", ".obj"):
            sections["other"].append(f'<div class="card"{attrs("other", path.name, rel)}><h3>{esc(path.name)}</h3><div class="meta">{esc(rel)} (not embedded)</div></div>')
    # One card per asset: a tab only hides the cards of other types, so the page does not carry a file twice.
    body = "".join(f'<section data-title="{titles[kind]}"><h2>{titles[kind]} ({len(cards)})</h2><div class="grid">{"".join(cards)}</div></section>' for kind, cards in sections.items() if cards)
    count = sum(len(cards) for cards in sections.values())
    zoom = '<label>zoom <select id="zoom">' + "".join(f'<option value="{z}"{" selected" if z == 4 else ""}>{z}x</option>' for z in (1, 2, 4, 8, 16)) + "</select></label>"
    tabs = f'<button data-tab="home" aria-selected="true">Home ({count})</button>' + "".join(f'<button data-tab="{kind}">{titles[kind]} ({len(cards)})</button>' for kind, cards in sections.items() if cards)
    top = f'<header><h1>{esc(game.name)}: assets</h1><input id="q" type="search" placeholder="Search name, folder or #colour" aria-label="Search assets">{zoom}</header><nav>{tabs}</nav><p id="status"></p><main>{body}</main>'
    lib = ""
    if models:
        if not MODEL_LIB.exists():
            raise SystemExit("gallery: the 3D viewer is not installed: run `just setup`")
        lib = '<style>model-viewer{width:320px;height:320px;background:#1c1c22}</style>' + f'<script id="model-viewer-lib">{MODEL_LIB.read_text().replace("</script", "<" + chr(92) + "/script")}</script>'
    page = f'<!doctype html><html><head><meta charset="utf-8"><title>{esc(game.name)} assets</title><style>{CSS}</style></head><body>{top if body else f"<h1>{esc(game.name)}: assets</h1><p>No assets yet.</p>"}{lib}{f"<script>{JS}</script>" if body else ""}</body></html>'
    return page, total


def main(argv):
    if not argv or not (Path(argv[0]) / "project.godot").is_file():
        print("usage: gallery.py <game> [out.html]  (a folder with a project.godot)", file=sys.stderr)
        return 1
    game = Path(argv[0])
    out = Path(argv[1]) if len(argv) > 1 else game / "assets" / "gallery.html"
    page, total = build(game, out.resolve().parent)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page)
    print(f"{out}: {out.stat().st_size / 1e6:.1f} MB")
    if total > WARN_BYTES:
        print(f"gallery: the assets are {total / 1e6:.0f} MB, the page is large", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
