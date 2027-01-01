import { TAILLE, VOCABULAIRE } from "../lib/decodeur";

/** Fabrique ce que le modèle donnerait s'il entendait exactement ce texte : une lettre, puis du vide. */
export function lettres(texte: string, force = 9): Float32Array {
  const suite = [...texte].flatMap((c) => [66, VOCABULAIRE.indexOf(c === " " ? "|" : c), 66]);
  const r = new Float32Array(suite.length * TAILLE);
  suite.forEach((k, t) => {
    if (k < 0) throw new Error(`lettre inconnue dans « ${texte} »`);
    r[t * TAILLE + k] = force;
  });
  return r;
}
