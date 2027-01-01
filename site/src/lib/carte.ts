/** La carte du restaurant et les mots pour la commander. Tout ce que Tanal sait reconnaître est ici. */

export type IdPlat = "ceebu" | "yaasa" | "maafe" | "domoda" | "kafe" | "bisaap";
export type IdPrecision = "-kaani" | "+kaani" | "-soble" | "+soble" | "-suukar";

/** `mot` est écrit comme on le prononce. `aussi` liste les autres façons de le dire, en wolof ou en français. */
interface Mot {
  mot: string;
  aussi?: string[];
}

export const PLATS: Record<IdPlat, Mot & { boisson?: true; precisions: IdPrecision[] }> = {
  ceebu: { mot: "ceebu jën", aussi: ["ceebu jen", "ceeb bu jën", "ceeb", "tieboudienne"], precisions: ["-kaani", "+kaani"] },
  yaasa: { mot: "yaasa", aussi: ["yaasa ginaar", "yassa poulet"], precisions: ["-kaani", "+kaani", "-soble", "+soble"] },
  maafe: { mot: "maafe", aussi: ["maafe yàpp", "mafé"], precisions: ["-kaani", "+kaani"] },
  domoda: { mot: "domoda", precisions: ["-kaani", "+kaani"] },
  kafe: { mot: "kafe tuuba", aussi: ["kafe", "café touba", "café"], boisson: true, precisions: ["-suukar"] },
  bisaap: { mot: "bisaap", boisson: true, precisions: ["-suukar"] },
};
export const IDS = Object.keys(PLATS) as IdPlat[];

export const PRECISIONS: Record<IdPrecision, Mot> = {
  "-kaani": { mot: "bu amul kaani", aussi: ["amul kaani", "sans piment", "sans kaani"] },
  "+kaani": { mot: "bu bari kaani", aussi: ["bari kaani", "bu am kaani"] },
  "-soble": { mot: "bu amul soble", aussi: ["amul soble", "sans oignon"] },
  "+soble": { mot: "bu bari soble", aussi: ["bari soble"] },
  "-suukar": { mot: "bu amul suukar", aussi: ["amul suukar", "sans sucre"] },
};

/** Devant un plat, le nombre prend souvent un i : ñaar, mais ñaari yaasa. */
export const NOMBRES: Record<number, string[]> = {
  1: ["benn", "un", "une"],
  2: ["ñaari", "ñaar", "deux"],
  3: ["ñetti", "ñett", "trois"],
  4: ["ñeenti", "ñeent", "quatre"],
  5: ["juróomi", "juróom", "cinq"],
  6: ["juróom benni", "juróom benn", "six"],
  7: ["juróom ñaari", "juróom ñaar", "sept"],
  8: ["juróom ñetti", "juróom ñett", "huit"],
  9: ["juróom ñeenti", "juróom ñeent", "neuf"],
  10: ["fukki", "fukk", "dix"],
};

/** Ce qu'on dit autour de la commande : reconnu, puis laissé de côté. */
export const AUTOUR = ["ak", "et", "bëgg naa", "dama bëgg", "jox ma", "may ma", "indil ma", "damay jël", "su la neexee", "jërëjëf", "salaamaalekum", "nanga def"];
