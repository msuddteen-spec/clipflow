"""Voice B narration, one WAV per scene. vo_batch.py ref.wav ref.txt scripts out [scene numbers...]"""
import sys, numpy as np, soundfile as sf, torch
from pathlib import Path
from omnivoice import OmniVoice
ref = Path(sys.argv[1]); rt = Path(sys.argv[2]).read_text(encoding='utf-8').strip(); out = Path(sys.argv[4]); out.mkdir(exist_ok=True)
scripts = sorted(Path(sys.argv[3]).glob('scene*.txt'))
if len(sys.argv) > 5: scripts = [s for s in scripts if s.stem[5:] in sys.argv[5:]]
m = OmniVoice.from_pretrained('k2-fsa/OmniVoice', device_map='cpu', dtype=torch.float32)
for s in scripts:
    a = np.asarray(m.generate(text=s.read_text(encoding='utf-8').strip(), language_id='th', ref_audio=str(ref), ref_text=rt, num_step=32, speed=0.9)[0], dtype=np.float32)
    sf.write(out / (s.stem + '.wav'), a, 24000, subtype='PCM_16'); print('done', s.stem, round(len(a) / 24000, 2), 's', flush=True)
