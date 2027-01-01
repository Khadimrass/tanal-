"""Passe les voix de test dans le modèle et garde ses réponses, pour régler le décodeur sans tout recalculer.

python modele/preparer_mesures.py mesures/voix mesures/lettres
cd site && npx tsx outils/mesurer.ts ../mesures/lettres --ecrire
"""

import csv
import io
import json
import random
import sys
from pathlib import Path

import librosa
import numpy as np
import onnxruntime as ort
import pyarrow.parquet as pq
import soundfile as sf
from huggingface_hub import hf_hub_download, snapshot_download

RACINE = Path(__file__).parent.parent
# Deux vraies personnes disent le nom d'un plat de la carte : ce ne sont pas des erreurs
VRAIS = {"dakar43": ["1 ceebu"], "fleurs17": ["1 kafe"]}


def lire(source) -> np.ndarray:
    son, cadence = sf.read(source, dtype="float32")
    if son.ndim > 1:
        son = son.mean(1)
    return son if cadence == 16_000 else librosa.resample(son, orig_sr=cadence, target_sr=16_000)


def vraies_voix():
    bus = pq.read_table(hf_hub_download("vonewman/urban-bus-wolof", "data/test-00000-of-00001.parquet", repo_type="dataset")).to_pylist()
    fleurs = pq.read_table(
        hf_hub_download("google/fleurs", "parquet-data/wo_sn/test-00000-of-00001.parquet", repo_type="dataset")
    ).to_pylist()
    random.seed(1)
    for i, r in enumerate(random.sample(bus, 80)):
        yield f"bus{i}", io.BytesIO(r["audio"]["bytes"]), r["sentence"]
    for i, r in enumerate(random.sample(fleurs, 40)):
        yield f"fleurs{i}", io.BytesIO(r["audio"]["bytes"]), r["transcription"]
    dakar = Path(snapshot_download("westafricandata/wolof-speech-demo", repo_type="dataset"))
    with (dakar / "metadata.csv").open(encoding="utf-8-sig") as f:
        for i, r in enumerate(list(csv.DictReader(f))[:60]):
            if (dakar / r["file_name"]).exists():
                yield f"dakar{i}", dakar / r["file_name"], r["wolof_text"]
    random.seed(9)
    for i, r in enumerate(random.sample(bus, 300)):
        yield f"autrebus{i}", io.BytesIO(r["audio"]["bytes"]), r["sentence"]


def main(voix: Path, sortie: Path) -> None:
    sortie.mkdir(parents=True, exist_ok=True)
    session = ort.InferenceSession(str(RACINE / "site/public/modele/tanal.onnx"))
    sons = {}

    def passer(nom: str, source, **infos) -> None:
        son = lire(source)
        son = (son - son.mean()) / (son.std() + 1e-7)
        session.run(None, {"x": son[None].astype("float32")})[0][0].astype("<f4").tofile(sortie / f"{nom}.f32")
        sons[nom] = infos

    commandes = json.loads((RACINE / "mesures/commandes.json").read_text())
    for fichier in sorted(voix.glob("synthese-*.wav")):
        passer(fichier.stem, fichier, **commandes[int(fichier.stem[9:11])])
    for nom, source, dit in vraies_voix():
        passer(nom, source, dit=dit, **({"attendu": VRAIS[nom]} if nom in VRAIS else {}))
    (sortie / "sons.json").write_text(json.dumps(sons, ensure_ascii=False))
    print(f"{len(sons)} sons")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
