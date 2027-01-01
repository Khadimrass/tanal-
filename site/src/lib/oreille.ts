import type { Morceau } from "./decodeur";

/** Ce que Tanal a compris, ce que le modèle avait écrit tout seul, et le temps de calcul. */
export interface Entendu {
  morceaux: Morceau[];
  brut: string;
  ms: number;
}
type Message = { genre: "avance"; part: number } | { genre: "pret" } | { genre: "reponse"; id: number; entendu: Entendu } | { genre: "erreur"; id: number; message: string };

let ouvrier: Worker | undefined;
let suivant = 0;
const attente = new Map<number, { oui: (e: Entendu) => void; non: (e: Error) => void }>();
const curieux = new Set<(part: number) => void>();

/** Prévient de l'avancée du chargement, de 0 à 1. */
export function suivre(f: (part: number) => void): () => void {
  curieux.add(f);
  return () => curieux.delete(f);
}

function demander(son?: Float32Array<ArrayBuffer>): Promise<Entendu> {
  if (!ouvrier) {
    ouvrier = new Worker(new URL("./ouvrier.ts", import.meta.url), { type: "module" });
    ouvrier.onmessage = ({ data }: MessageEvent<Message>) => {
      if (data.genre === "avance" || data.genre === "pret") for (const f of curieux) f(data.genre === "pret" ? 1 : data.part * 0.98);
      else {
        const a = attente.get(data.id);
        attente.delete(data.id);
        if (data.genre === "reponse") a?.oui(data.entendu);
        else a?.non(new Error(data.message));
      }
    };
    ouvrier.onerror = () => {
      for (const a of attente.values()) a.non(new Error("l'ouvrier s'est arrêté"));
      attente.clear();
      ouvrier = undefined;
    };
  }
  const id = ++suivant;
  return new Promise((oui, non) => {
    attente.set(id, { oui, non });
    ouvrier!.postMessage({ id, son }, son ? [son.buffer] : []);
  });
}

export const charger = (): Promise<unknown> => demander();
export const ecouter = (son: Float32Array<ArrayBuffer>): Promise<Entendu> => demander(son);
