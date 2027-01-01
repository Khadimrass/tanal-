"""Lit les commandes de mesures/commandes.json avec deux voix de synthèse wolof.

python modele/voix.py mesures/voix
"""

import io
import json
import sys
import zipfile
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from huggingface_hub import hf_hub_download
from transformers import SpeechT5ForTextToSpeech, SpeechT5HifiGan, SpeechT5Processor

MODELE = "bilalfaye/speecht5_tts-wolof-v0.2"
RACINE = Path(__file__).parent.parent


def main(sortie: Path) -> None:
    sortie.mkdir(parents=True, exist_ok=True)
    processeur = SpeechT5Processor.from_pretrained(MODELE)
    modele = SpeechT5ForTextToSpeech.from_pretrained(MODELE).eval()
    vocodeur = SpeechT5HifiGan.from_pretrained("microsoft/speecht5_hifigan").eval()
    archive = zipfile.ZipFile(hf_hub_download("Matthijs/cmu-arctic-xvectors", "spkrec-xvect.zip", repo_type="dataset"))
    noms = sorted(n for n in archive.namelist() if n.endswith(".npy"))
    timbres = {"f": noms[7306], "h": next(n for n in noms if "bdl" in n)}
    torch.manual_seed(0)
    for i, commande in enumerate(json.loads((RACINE / "mesures/commandes.json").read_text())):
        texte = processeur(text=commande["dit"], return_tensors="pt")["input_ids"]
        for lettre, nom in timbres.items():
            timbre = torch.tensor(np.load(io.BytesIO(archive.read(nom))))[None]
            with torch.no_grad():
                son = modele.generate_speech(texte, timbre, vocoder=vocodeur).numpy()
            sf.write(sortie / f"synthese-{i:02d}{lettre}.wav", son, 16_000)


if __name__ == "__main__":
    main(Path(sys.argv[1]))
