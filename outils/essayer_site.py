"""Ouvre le site dans un vrai navigateur, avec les en-têtes de Render, et lui parle par un faux micro.

    pip install playwright && playwright install chromium
    cd site && npm run build && npx vite preview --port 8210 &
    python outils/essayer_site.py http://localhost:8210

Les autres tests remplacent le modèle par un faux. Celui-ci est le seul qui va du son jusqu'au ticket.
"""

import sys
import tempfile
import wave
from pathlib import Path

from playwright.sync_api import sync_playwright

ADRESSE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8210"
VOIX = Path(__file__).parent.parent / "site/public/voix"
ATTENDU = {
    "ceebu-yaasa": "2 ceebu jën ; 1 yaasa, sans piment",
    "kafe": "1 café touba, sans sucre",
    "domoda": "1 domoda, bien pimenté",
}


def micro(nom: str) -> str:
    """La voix, précédée et suivie d'un silence, comme quand on appuie puis qu'on parle."""
    with wave.open(str(VOIX / f"{nom}.wav")) as f:
        infos, son = f.getparams(), f.readframes(f.getnframes())
    vide = b"\0\0" * infos.framerate
    chemin = Path(tempfile.mkdtemp()) / "micro.wav"
    with wave.open(str(chemin), "wb") as f:
        f.setparams(infos)
        f.writeframes(vide + son + vide * 8)
    return str(chemin)


def main() -> None:
    with sync_playwright() as pw:
        for nom, attendu in ATTENDU.items():
            navigateur = pw.chromium.launch(
                args=[
                    "--use-fake-ui-for-media-stream",
                    "--use-fake-device-for-media-stream",
                    f"--use-file-for-fake-audio-capture={micro(nom)}",
                ]
            )
            page = navigateur.new_page(locale="fr-FR")
            erreurs: list[str] = []
            page.on("pageerror", lambda e, erreurs=erreurs: erreurs.append(str(e)))
            page.goto(ADRESSE)
            assert page.evaluate("crossOriginIsolated"), "il manque les en-têtes qui autorisent plusieurs cœurs"
            ailleurs = page.evaluate("fetch('https://example.com').then(() => 'parti', () => 'bloqué')")
            assert ailleurs == "bloqué", "la page peut envoyer des données ailleurs"
            page.locator(".parler").click()
            page.wait_for_selector(".ligne:not(.direct)", timeout=90_000)
            lu = page.locator(".ticket [role=status]").inner_text().strip()
            assert lu == attendu, f"{nom} : « {lu} » au lieu de « {attendu} »"
            assert not erreurs, erreurs
            print(nom, "/", lu)
            navigateur.close()


if __name__ == "__main__":
    main()
