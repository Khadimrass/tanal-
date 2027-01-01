/**
 * Le modèle donne, toutes les 20 millisecondes, une probabilité à chaque lettre.
 * Le décodeur ne lit pas ces lettres une par une : il cherche, parmi toutes les commandes possibles,
 * celle qui explique le mieux ce qui a été entendu (algorithme de Viterbi sur un graphe CTC).
 */
import { AUTOUR, type IdPlat, type IdPrecision, IDS, NOMBRES, PLATS, PRECISIONS } from "./carte";

export const VOCABULAIRE = ["|", "'", "-", ..."0123456789", ..."abcdefghijklmnopqrstuvwxyz", ..."²àáâãçèéêëíîïñòóôûłŋησ①②③④"];
const VIDE = 66;
/** Vocabulaire du modèle, avec quatre signes techniques après les lettres */
export const TAILLE = 69;

/** Des lettres que le modèle confond souvent, en wolof comme à l'oral */
const PROCHES = ["aàëeé", "eéëiè", "oóuô", "bp", "dt", "gkqc", "jcs", "nñŋ", "fv", "xkq", "sz", "uw", "iy"];
const PART_PROCHE = 0.3;

export type Sorte = "nombre" | "plat" | "precision" | "autour";
export type Valeur = number | IdPlat | IdPrecision | null;

interface Locution {
  sorte: Sorte;
  valeur: Valeur;
  texte: string;
  lettres: number[];
  /** La deuxième lettre d'une paire (le second a de maafe) peut manquer */
  option: boolean[];
}

function locution(sorte: Sorte, valeur: Valeur, texte: string): Locution {
  const l = [...texte.replaceAll(" ", "")];
  return { sorte, valeur, texte, lettres: l.map((c) => VOCABULAIRE.indexOf(c)), option: l.map((c, i) => i > 0 && l[i - 1] === c) };
}

const avec = (m: { mot: string; aussi?: string[] }) => [m.mot, ...(m.aussi ?? [])];
export const LOCUTIONS: Locution[] = [
  ...Object.entries(NOMBRES).flatMap(([n, mots]) => mots.map((m) => locution("nombre", Number(n), m))),
  ...IDS.flatMap((id) => avec(PLATS[id]).map((m) => locution("plat", id, m))),
  ...(Object.keys(PRECISIONS) as IdPrecision[]).flatMap((id) => avec(PRECISIONS[id]).map((m) => locution("precision", id, m))),
  ...AUTOUR.map((m) => locution("autour", null, m)),
];

/** Un morceau de phrase reconnu. `sur` va de 0 à 1 ; `autres` donne les possibilités suivantes, de la plus à la moins probable. */
export interface Morceau {
  sorte: Sorte | "inconnu";
  valeur: Valeur;
  texte: string;
  debut: number;
  fin: number;
  sur: number;
  autres: Valeur[];
}

export interface Reglages {
  /** Prix, par instant, pour dire « ce n'est pas dans la carte » */
  inconnu: number;
  /** Prix de chaque locution, pour ne pas en voir partout */
  locution: number;
}
export const REGLAGES: Reglages = { inconnu: 1.2, locution: 3 };

/** Les scores de chaque lettre à chaque instant. Les espaces comptent comme du vide : le modèle les place mal. */
export function preparer(logits: Float32Array): { s: Float32Array; libre: Float32Array; bruit: Uint8Array; n: number } {
  const n = Math.floor(logits.length / TAILLE);
  const s = new Float32Array(n * TAILLE);
  const libre = new Float32Array(n);
  const bruit = new Uint8Array(n);
  const voisins = VOCABULAIRE.map((c, i) => [...new Set(PROCHES.filter((g) => g.includes(c)).flatMap((g) => [...g]))].map((x) => VOCABULAIRE.indexOf(x)).filter((x) => x >= 0 && x !== i));
  const p = new Float64Array(TAILLE);
  for (let t = 0; t < n; t++) {
    let haut = -Infinity;
    for (let i = 0; i < TAILLE; i++) haut = Math.max(haut, logits[t * TAILLE + i]);
    let total = 0;
    for (let i = 0; i < TAILLE; i++) total += p[i] = Math.exp(logits[t * TAILLE + i] - haut);
    for (let i = 0; i < TAILLE; i++) p[i] /= total;
    p[VIDE] += p[0];
    p[0] = 0;
    let max = 0;
    for (let i = 0; i < TAILLE; i++) {
      let q = p[i];
      if (i < voisins.length) for (const v of voisins[i]) q += PART_PROCHE * p[v];
      s[t * TAILLE + i] = Math.log(q + 1e-6);
      if (p[i] > max) {
        max = p[i];
        bruit[t] = i === VIDE ? 0 : 1;
      }
    }
    libre[t] = Math.log(max);
  }
  return { s, libre, bruit, n };
}

/** Le trajet d'un jeton dans le graphe : ce qui a déjà été reconnu */
interface Trace {
  quoi: number;
  debut: number;
  fin: number;
  avant: Trace | null;
}
const INCONNU = -1;
const DEHORS = 0;
const NOMBRE = 1;
const PLAT = 2;
const ENTREES: Record<Sorte, number[]> = { nombre: [DEHORS], plat: [DEHORS, NOMBRE], precision: [PLAT], autour: [DEHORS] };
const SORTIE: Record<Sorte, number> = { nombre: NOMBRE, plat: PLAT, precision: PLAT, autour: DEHORS };

export function decoder(logits: Float32Array, r: Reglages = REGLAGES): Morceau[] {
  const { s, libre, bruit, n } = preparer(logits);
  // Chaque lettre de chaque locution a deux états : on l'entend (L), ou on est dans le vide qui la suit (B)
  const L = LOCUTIONS.map((l) => new Float64Array(l.lettres.length).fill(-Infinity));
  const B = LOCUTIONS.map((l) => new Float64Array(l.lettres.length).fill(-Infinity));
  const tL = LOCUTIONS.map((l) => new Array<Trace | null>(l.lettres.length).fill(null));
  const tB = LOCUTIONS.map((l) => new Array<Trace | null>(l.lettres.length).fill(null));
  const N = [0, -Infinity, -Infinity];
  const tN: (Trace | null)[] = [null, null, null];
  let F = -Infinity;
  let tF: Trace | null = null;

  for (let t = 0; t < n; t++) {
    const e = t * TAILLE;
    const vide = s[e + VIDE];
    const avN = [...N];
    const avT = [...tN];
    for (let k = 0; k < 3; k++) N[k] = avN[k] + vide;
    // Un mot hors de la carte : il prend la meilleure lettre de chaque instant, mais paie un prix
    const entree = avN[DEHORS] - r.locution;
    if (entree > F) {
      F = entree;
      tF = { quoi: INCONNU, debut: t, fin: t, avant: avT[DEHORS] };
    }
    F += libre[t] - (bruit[t] ? r.inconnu : 0);

    for (let p = 0; p < LOCUTIONS.length; p++) {
      const { lettres, option, sorte } = LOCUTIONS[p];
      const [l, b, tl, tb] = [L[p], B[p], tL[p], tB[p]];
      for (let k = lettres.length - 1; k >= 0; k--) {
        const c = lettres[k];
        const nb = Math.max(l[k], b[k]);
        const ntb = l[k] > b[k] ? tl[k] : tb[k];
        let m = l[k];
        let tr = tl[k];
        const venir = (x: number, d: Trace | null) => {
          if (x <= m) return;
          m = x;
          tr = d;
        };
        for (let j = k - 1; j >= 0; j--) {
          if (lettres[j] !== c) venir(l[j], tl[j]);
          venir(b[j], tb[j]);
          if (!option[j]) break;
        }
        if (k === 0)
          for (const d of ENTREES[sorte]) {
            const x = avN[d] - r.locution;
            if (x > m) venir(x, { quoi: p, debut: t, fin: t, avant: avT[d] });
          }
        l[k] = m + s[e + c];
        tl[k] = tr;
        b[k] = nb + vide;
        tb[k] = ntb;
      }
    }
    const arriver = (k: number, x: number, tr: Trace | null) => {
      if (x <= N[k] || !tr) return;
      N[k] = x;
      tN[k] = { ...tr, fin: t };
    };
    for (let p = 0; p < LOCUTIONS.length; p++) {
      const { option, sorte } = LOCUTIONS[p];
      for (let k = option.length - 1; k >= 0; k--) {
        arriver(SORTIE[sorte], L[p][k], tL[p][k]);
        if (!option[k]) break;
      }
    }
    if (bruit[t]) arriver(DEHORS, F, tF);
    // Après un plat, on peut passer à la suite sans dire « ak »
    if (N[PLAT] > N[DEHORS]) {
      N[DEHORS] = N[PLAT];
      tN[DEHORS] = tN[PLAT];
    }
  }

  const suite: Trace[] = [];
  for (let x = tN[DEHORS]; x; x = x.avant) suite.unshift(x);
  return suite.map(({ quoi, debut, fin }) => {
    if (quoi === INCONNU) return { sorte: "inconnu", valeur: null, texte: lire(logits, debut, fin), debut, fin, sur: 1, autres: [] };
    const { sorte, valeur, texte } = LOCUTIONS[quoi];
    return { sorte, valeur, texte, debut, fin, ...comparer(s, libre, debut, fin, sorte, valeur) };
  });
}

/** Ce que le modèle écrit tout seul, sans l'aide de la carte */
export function lire(logits: Float32Array, debut = 0, fin = Math.floor(logits.length / TAILLE) - 1): string {
  let texte = "";
  let avant = -1;
  for (let t = debut; t <= fin; t++) {
    let k = 0;
    for (let i = 1; i < TAILLE; i++) if (logits[t * TAILLE + i] > logits[t * TAILLE + k]) k = i;
    if (k !== avant && k < VOCABULAIRE.length) texte += k === 0 ? " " : VOCABULAIRE[k];
    avant = k;
  }
  return texte.replace(/ +/g, " ").trim();
}

/** Le score d'une seule locution sur une partie du son */
function aligner(s: Float32Array, debut: number, fin: number, l: Locution): number {
  const n = l.lettres.length;
  const L = new Float64Array(n).fill(-Infinity);
  const B = new Float64Array(n).fill(-Infinity);
  let avant = 0;
  for (let t = debut; t <= fin; t++) {
    const vide = s[t * TAILLE + VIDE];
    for (let k = n - 1; k >= 0; k--) {
      let m = L[k];
      for (let j = k - 1; j >= 0; j--) {
        if (l.lettres[j] !== l.lettres[k]) m = Math.max(m, L[j]);
        m = Math.max(m, B[j]);
        if (!l.option[j]) break;
      }
      if (k === 0) m = Math.max(m, avant);
      const nb = Math.max(L[k], B[k]);
      L[k] = m + s[t * TAILLE + l.lettres[k]];
      B[k] = nb + vide;
    }
    avant += vide;
  }
  let m = -Infinity;
  for (let k = n - 1; k >= 0; k--) {
    m = Math.max(m, L[k], B[k]);
    if (!l.option[k]) break;
  }
  return m;
}

/** À quel point ce morceau ressemble à sa valeur, face aux autres valeurs possibles et face à ce qui a vraiment été entendu */
function comparer(s: Float32Array, libre: Float32Array, debut: number, fin: number, sorte: Sorte, valeur: Valeur): { sur: number; autres: Valeur[] } {
  if (sorte === "autour") return { sur: 1, autres: [] };
  const scores = new Map<Valeur, number>();
  for (const l of LOCUTIONS) if (l.sorte === sorte) scores.set(l.valeur, Math.max(scores.get(l.valeur) ?? -Infinity, aligner(s, debut, fin, l)));
  const tri = [...scores].sort((a, b) => b[1] - a[1]);
  const mien = scores.get(valeur)!;
  const rival = Math.max(...tri.filter(([v]) => v !== valeur).map(([, x]) => x));
  let mieux = 0;
  for (let t = debut; t <= fin; t++) mieux += libre[t];
  const face = 1 / (1 + Math.exp((rival - mien) / 2));
  const fidele = Math.exp((mien - mieux) / 6);
  return { sur: Math.min(1, face * fidele), autres: tri.map(([v]) => v).filter((v) => v !== valeur) };
}
