/** Des morceaux reconnus à une commande : des lignes, et la liste de ce qui reste à confirmer. */
import type { IdPlat, IdPrecision } from "./carte";
import { PLATS } from "./carte";
import type { Morceau, Valeur } from "./decodeur";

/** En dessous, Tanal demande au lieu de décider */
export const SEUIL = 0.5;

export interface Doute {
  sujet: "nombre" | "plat" | "precision";
  valeur: Valeur;
  autres: Valeur[];
}

export interface Ligne {
  cle: string;
  plat: IdPlat;
  nombre: number;
  precisions: IdPrecision[];
  doutes: Doute[];
}

export function lignes(morceaux: Morceau[], prefixe = ""): Ligne[] {
  const r: Ligne[] = [];
  let nombre: Morceau | null = null;
  const douter = (l: Ligne, m: Morceau, sujet: Doute["sujet"], autres = m.autres) => {
    if (m.sur < SEUIL) l.doutes.push({ sujet, valeur: m.valeur, autres });
  };
  for (const m of morceaux) {
    if (m.sorte === "nombre") nombre = m;
    else if (m.sorte === "plat") {
      const l: Ligne = { cle: `${prefixe}${r.length}`, plat: m.valeur as IdPlat, nombre: (nombre?.valeur as number) ?? 1, precisions: [], doutes: [] };
      douter(l, m, "plat");
      if (nombre) douter(l, nombre, "nombre");
      r.push(l);
      nombre = null;
    } else if (m.sorte === "precision" && r.length) {
      const l = r.at(-1)!;
      const p = m.valeur as IdPrecision;
      // « Sans sucre » après un yaasa n'a pas de sens : on garde la meilleure précision possible pour ce plat, et on demande
      const permises = PLATS[l.plat].precisions;
      const garde = permises.includes(p) ? p : (m.autres.find((x) => permises.includes(x as IdPrecision)) as IdPrecision | undefined);
      if (!garde || l.precisions.includes(garde)) continue;
      l.precisions.push(garde);
      const autres = [...m.autres, p].filter((x) => x !== garde && permises.includes(x as IdPrecision));
      if (garde !== p || m.sur < SEUIL) l.doutes.push({ sujet: "precision", valeur: garde, autres });
    } else if (m.sorte === "inconnu") nombre = null;
  }
  return r;
}

const pareil = (a: Ligne, b: Ligne) => a.plat === b.plat && !a.doutes.length && !b.doutes.length && [...a.precisions].sort().join() === [...b.precisions].sort().join();

/** Ajoute des lignes au ticket. Un même plat demandé deux fois ne fait qu'une ligne. */
export function ajouter(ticket: Ligne[], nouvelles: Ligne[]): Ligne[] {
  let r = ticket;
  for (const n of nouvelles) {
    const i = r.findIndex((l) => pareil(l, n));
    r = i < 0 ? [...r, n] : r.map((l, j) => (j === i ? { ...l, nombre: l.nombre + n.nombre } : l));
  }
  return r;
}
