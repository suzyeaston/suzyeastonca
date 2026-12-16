"""Export original TOAST//VISUALS frames for the portfolio (Node + Pillow)."""
import base64
import json
from pathlib import Path
import subprocess
import shutil

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RENDERER = ROOT / "apps/suzy-ai/suzy_ai/music/mrt3_visuals.js"
# The portfolio uses the same byte-for-byte renderer as JAM LAB. Refresh the
# deployed copy with the stills whenever the art renderer is revised.
shutil.copyfile(RENDERER, ROOT / "assets/js/toast-projects-renderer.js")
for scene, time in [("harbour", 4), ("window", 2), ("gastown", 3), ("hastings", 5)]:
    result = subprocess.check_output(
        ["node", "-e", """
const v = require(process.argv[1]);
const s = v.makeScene({scene: process.argv[2], time: Number(process.argv[3]),
  format: 'landscape', palette: 'afterimage', seed: 'Appliance Latent Space', tracks: []});
process.stdout.write(JSON.stringify({width:s.width,height:s.height,
  colors:s.colors,pixels:Buffer.from(s.indexed).toString('base64')}));
""", str(RENDERER), scene, str(time)]
    )
    frame = json.loads(result)
    image = Image.frombytes("P", (frame["width"], frame["height"]), base64.b64decode(frame["pixels"]))
    image.putpalette([int(color[i:i+2], 16) for color in frame["colors"] for i in (1, 3, 5)])
    image.save(ROOT / "assets/brand" / f"toast-projects-{scene}.png", optimize=True)
