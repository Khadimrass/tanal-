import type { IdPlat, IdPrecision } from "./carte";
import { PLATS, PRECISIONS } from "./carte";
import type { Doute, Ligne } from "./commande";
import type { Morceau, Valeur } from "./decodeur";
import { t } from "./langue";

/** Le nom écrit sur la carte. Dans la phrase entendue, le plat garde son écriture wolof. */
export const NOMS: Record<IdPlat, string> = { ceebu: "ceebu jën", yaasa: "yaasa", maafe: "maafe", domoda: "domoda", kafe: "café touba", bisaap: "bissap" };

export const decrire = (id: IdPlat): string =>
  ({
    ceebu: t("riz, poisson, légumes", "rice, fish, vegetables"),
    yaasa: t("poulet, oignons, citron", "chicken, onions, lemon"),
    maafe: t("bœuf, pâte d’arachide", "beef, peanut sauce"),
    domoda: t("bœuf, sauce tomate liée", "beef, thick tomato sauce"),
    kafe: t("café au poivre de Guinée", "coffee with Guinea pepper"),
    bisaap: t("fleurs d’hibiscus, servi frais", "hibiscus flowers, served cold"),
  })[id];

export const preciser = (id: IdPrecision): string =>
  ({
    "-kaani": t("sans piment", "no chili"),
    "+kaani": t("bien pimenté", "extra chili"),
    "-soble": t("sans oignon", "no onions"),
    "+soble": t("beaucoup d’oignons", "extra onions"),
    "-suukar": t("sans sucre", "no sugar"),
  })[id];

export const majuscule = (x: string) => x[0].toUpperCase() + x.slice(1);

export const nommer = (sujet: Doute["sujet"], v: Valeur): string => (sujet === "plat" ? NOMS[v as IdPlat] : sujet === "precision" ? preciser(v as IdPrecision) : String(v));

/** Une ligne lue à voix haute : « 1 yaasa, sans piment » */
export const dire = (l: Ligne): string => [`${l.nombre} ${NOMS[l.plat]}`, ...l.precisions.map(preciser)].join(", ");

export interface Bout {
  texte: string;
  genre: "sur" | "doute" | "autour";
}

/** La phrase entendue, en bouts à surligner. Le nombre reste collé à son plat. */
export function bouts(morceaux: Morceau[], seuil: number): Bout[] {
  const r: Bout[] = [];
  let nombre: Morceau | null = null;
  for (const m of morceaux) {
    if (nombre && m.sorte !== "plat") r.push({ texte: nombre.texte, genre: "autour" });
    if (m.sorte === "nombre") {
      nombre = m;
      continue;
    }
    if (m.sorte === "plat") {
      const nom = PLATS[m.valeur as IdPlat].mot;
      r.push({ texte: nombre ? `${nombre.texte} ${nom}` : nom, genre: Math.min(m.sur, nombre?.sur ?? 1) < seuil ? "doute" : "sur" });
    } else if (m.sorte === "precision") r.push({ texte: PRECISIONS[m.valeur as IdPrecision].mot, genre: m.sur < seuil ? "doute" : "sur" });
    else if (m.texte) r.push({ texte: m.texte, genre: "autour" });
    nombre = null;
  }
  if (nombre) r.push({ texte: nombre.texte, genre: "autour" });
  return r;
}
