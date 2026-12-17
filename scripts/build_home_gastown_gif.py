#!/usr/bin/env python3
"""Export the ambient Gastown loop with the existing TOAST visual renderer.

Requires Node.js and Pillow. No model, network, or audio input.
"""
from pathlib import Path
import json
import subprocess
from tempfile import TemporaryDirectory

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = r"""
const fs = require('node:fs');
const dir = process.argv[1];
const renderer = require('./assets/js/toast-projects-renderer.js');
const frames = Array.from({length:36}, (_, i) => renderer.makeScene({
    scene:'gastown', time:3+i/12, format:'landscape', palette:'afterimage',
    seed:'Appliance Latent Space', tracks:[]
}));
fs.writeFileSync(dir+'/info.json', JSON.stringify({
    width:frames[0].width, height:frames[0].height, colors:frames[0].colors
}));
frames.forEach((f,i)=>fs.writeFileSync(dir+'/'+i+'.bin',f.indexed));
"""


def main():
    target = ROOT / 'assets/brand'
    with TemporaryDirectory(prefix='toast-gastown-') as path:
        work = Path(path)
        subprocess.run(['node', '-e', SCRIPT, path], cwd=ROOT, check=True)
        info = json.loads((work / 'info.json').read_text())
        palette = [v for color in info['colors'] for v in bytes.fromhex(color[1:])]
        frames = []
        for i in range(36):
            frame = Image.frombytes('P', (info['width'], info['height']),
                                    (work / f'{i}.bin').read_bytes())
            frame.putpalette(palette)
            frames.append(frame.resize((320, 180), Image.Resampling.NEAREST))
        frames[0].save(target / 'home-gastown-night.png', optimize=True)
        frames[0].save(target / 'home-gastown-night.gif', save_all=True,
                       append_images=frames[1:], duration=[80, 80, 90]*12,
                       loop=0, optimize=True, disposal=1)


if __name__ == '__main__':
    main()
