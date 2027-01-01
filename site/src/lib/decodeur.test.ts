import { lettres } from "../test/lettres";
import { IDS, NOMBRES, PLATS, PRECISIONS } from "./carte";
import { ajouter, type Ligne, lignes, SEUIL } from "./commande";
import { decoder, lire, VOCABULAIRE } from "./decodeur";

const entendre = (x: string) => lignes(decoder(lettres(x)));
const ecrire = (l: Ligne[]) => l.map((x) => [`${x.nombre} ${x.plat}`, ...x.precisions].join(" ")).join(" + ");

it("range les lettres comme le modèle", () => {
  expect(VOCABULAIRE).toHaveLength(65);
  expect([VOCABULAIRE.indexOf("a"), VOCABULAIRE.indexOf("ë"), VOCABULAIRE.indexOf("ñ"), VOCABULAIRE.indexOf("ŋ")]).toEqual([13, 48, 52, 58]);
});

it("comprend une commande entière", () => {
  expect(ecrire(entendre("ñaari ceebu jën ak benn yaasa bu amul kaani"))).toBe("2 ceebu + 1 yaasa -kaani");
  expect(ecrire(entendre("salaamaalekum bëgg naa ñetti maafe ak ñeenti bisaap bu amul suukar"))).toBe("3 maafe + 4 bisaap -suukar");
});

it.each([
  ["benn ceebu jan", "1 ceebu"],
  ["ñeti maaffe", "3 maafe"],
  ["ñaar bisab", "2 bisaap"],
  ["benn domuda bu bari caany", "1 domoda +kaani"],
  ["deux yassa poulet sans piment", "2 yaasa -kaani"],
])("retrouve « %s » malgré les fautes du modèle", (dit, attendu) => {
  expect(ecrire(entendre(dit))).toBe(attendu);
});

it("connaît chaque plat, chaque nombre et chaque précision de la carte", () => {
  for (const id of IDS) for (const m of [PLATS[id].mot, ...(PLATS[id].aussi ?? [])]) expect(ecrire(entendre(m))).toBe(`1 ${id}`);
  for (const [n, mots] of Object.entries(NOMBRES)) for (const m of mots) expect(ecrire(entendre(`${m} maafe`))).toBe(`${n} maafe`);
  for (const id of IDS) for (const p of PLATS[id].precisions) expect(ecrire(entendre(`benn ${PLATS[id].mot} ${PRECISIONS[p].mot}`))).toBe(`1 ${id} ${p}`);
});

it("ne voit pas de plat quand on parle d'autre chose", () => {
  for (const x of ["nanga def", "sama yaay mu ngi dem dakar", "fan la gare bi nekk", "jërëjëf waay", "xale yi jàng nañu"]) expect(entendre(x)).toEqual([]);
  expect(decoder(new Float32Array())).toEqual([]);
});

it("doute quand le mot est à moitié reconnaissable, pas quand il est net", () => {
  const net = decoder(lettres("benn maafe"));
  expect(net.every((m) => m.sur >= SEUIL)).toBe(true);
  const flou = decoder(lettres("benn marse"));
  expect(flou.find((m) => m.sorte === "plat")?.sur ?? 0).toBeLessThan(SEUIL);
});

it("demande quand la précision ne va pas avec le plat", () => {
  const [l] = entendre("benn yaasa bu amul suukar");
  expect(l.precisions).toHaveLength(1);
  expect(l.precisions).not.toContain("-suukar");
  expect(l.doutes).toHaveLength(1);
});

it("lit aussi les lettres brutes", () => {
  expect(lire(lettres("benn maafe"))).toBe("benn maafe");
});

it("regroupe deux fois le même plat, mais pas avec une autre précision", () => {
  const a = entendre("benn yaasa");
  expect(ecrire(ajouter(a, entendre("ñaari yaasa")))).toBe("3 yaasa");
  expect(ecrire(ajouter(a, entendre("benn yaasa bu amul soble")))).toBe("1 yaasa + 1 yaasa -soble");
});
