"""Prépare le modèle pour le navigateur : format ONNX, puis poids réduits à 4 bits (378 Mo deviennent 90 Mo).

pip install -r modele/requirements.txt
python modele/convertir.py
"""

from pathlib import Path

import onnx
import torch
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer
from transformers import AutoModelForCTC

MODELE = "abdouaziz/wolof-hubert-base-ctc-v2"
VERSION = "28513373e465729f0280a3ee7da67dec123081e6"
SORTIE = Path(__file__).parent.parent / "site/public/modele/tanal.onnx"


def main() -> None:
    complet = Path(__file__).parent / "complet.onnx"
    modele = AutoModelForCTC.from_pretrained(MODELE, revision=VERSION, attn_implementation="eager").eval()
    torch.onnx.export(
        modele,
        (torch.randn(1, 32_000),),
        str(complet),
        input_names=["x"],
        output_names=["y"],
        dynamic_axes={"x": {1: "t"}, "y": {1: "f"}},
        opset_version=17,
        dynamo=False,
    )
    # Seules les grandes multiplications sont réduites : la partie qui lit le son garde toute sa précision
    reducteur = MatMulNBitsQuantizer(onnx.load(complet), bits=4, block_size=32, is_symmetric=True, accuracy_level=4)
    reducteur.process()
    reducteur.model.save_model_to_file(str(SORTIE))
    complet.unlink()
    print(f"{SORTIE.name} : {SORTIE.stat().st_size / 1e6:.0f} Mo")


if __name__ == "__main__":
    main()
