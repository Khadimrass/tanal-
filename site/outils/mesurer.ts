/**
 * Mesure le décodeur sur des sons déjà passés dans le modèle, et écrit les résultats montrés sur le site.
 *   npx tsx outils/mesurer.ts <dossier>                      les erreurs, une par une
 *   npx tsx outils/mesurer.ts <dossier> --reglages           plusieurs réglages côte à côte
 *   npx tsx outils/mesurer.ts <dossier> --ecrire             met à jour src/donnees/mesures.json
 * Le dossier est fabriqué par modele/preparer_mesures.py.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { lignes } from "../src/lib/commande";
import { decoder, lire, REGLAGES, type Reglages } from "../src/lib/decodeur";

interface Son {
  nom: string;
  dit: string;
  /** La commande attendue. Absente pour une vraie voix qui parle d'autre chose */
  attendu?: string[];
  lettres: Float32Array;
}

const [dossier, mode] = process.argv.slice(2);
const liste: Record<string, { dit: string; attendu?: string[] }> = JSON.parse(readFileSync(`${dossier}/sons.json`, "utf8"));
const vus = new Set<string>();
const sons: Son[] = Object.entries(liste).flatMap(([nom, s]) => {
  const b = readFileSync(`${dossier}/${nom}.f32`);
  const empreinte = createHash("md5").update(b).digest("hex");
  if (vus.has(empreinte)) return [];
  vus.add(empreinte);
  return [{ nom, ...s, lettres: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }];
});

const nettoyer = (x: string) => x.toLowerCase().replace(/[^a-zà-ÿŋ0-9]+/g, " ").trim();
const ecrire = (l: ReturnType<typeof lignes>) => l.map((x) => [`${x.nombre} ${x.plat}`, ...x.precisions].join(" "));

function essayer(r: Reglages, bavard = false) {
  const c = { commandes: 0, justes: 0, lettresJustes: 0, doutes: 0, voix: 0, fausses: 0 };
  for (const { nom, dit, attendu, lettres } of sons) {
    const m = decoder(lettres, r);
    const l = lignes(m);
    const eu = ecrire(l).join(" + ");
    const juste = eu === (attendu ?? []).join(" + ");
    if (nom.startsWith("synthese")) {
      c.commandes++;
      c.justes += +juste;
      c.doutes += +l.some((x) => x.doutes.length);
      c.lettresJustes += +(nettoyer(lire(lettres)) === nettoyer(dit));
    } else if (!attendu) {
      c.voix++;
      c.fausses += +!juste;
    }
    if (bavard && !juste) console.log(`${nom} | ${dit} | ${eu || "rien"}`);
  }
  return c;
}

if (mode === "--reglages") {
  for (const inconnu of [0.8, 1, 1.2, 1.4, 1.6, 2]) for (const locution of [1, 2, 3, 4]) console.log(inconnu, locution, JSON.stringify(essayer({ inconnu, locution })));
} else {
  const c = essayer(REGLAGES, true);
  console.log(c);
  if (mode === "--ecrire") {
    const exemples = ["synthese-02h", "synthese-16h", "synthese-21f"].map((n) => {
      const s = sons.find((x) => x.nom === n)!;
      return { dit: s.dit, seul: lire(s.lettres), morceaux: decoder(s.lettres).map(({ sorte, valeur, texte }) => ({ sorte, valeur, texte })) };
    });
    writeFileSync("src/donnees/mesures.json", `${JSON.stringify({ ...c, exemples }, null, 2)}\n`);
  }
}
