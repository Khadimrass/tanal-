import { useCallback, useEffect, useRef, useState } from "react";
import type { IdPlat, IdPrecision } from "./carte";
import { ajouter, type Doute, type Ligne, lignes } from "./commande";
import { charger, type Entendu, ecouter, suivre } from "./oreille";
import { ouvrirExemple, ouvrirMicro, type Prise, type Source } from "./sources";

export type Phase = "repos" | "ecoute" | "reflexion";
export type Souci = "refus" | "micro" | "modele" | "rien" | "court" | null;

/** Pendant qu'on parle, Tanal relit ce qui est déjà dit à ce rythme, en millisecondes */
const RYTHME = 350;
const PLUS_COURT = 0.35 * 16_000;

/** Toute la vie d'une commande : écouter, comprendre au fur et à mesure, remplir le ticket, confirmer. */
export function useTanal() {
  const [phase, passer] = useState<Phase>("repos");
  const [souci, signaler] = useState<Souci>(null);
  const [modele, avancer] = useState<number | null>(null);
  const [entendu, entendre] = useState<Entendu | null>(null);
  const [ticket, noter] = useState<Ligne[]>([]);
  const [efface, garder] = useState<Ligne[] | null>(null);
  const [valide, valider] = useState(false);
  const [prefixe, prefixer] = useState("");
  const source = useRef<Source | null>(null);
  const tour = useRef(0);
  /** La dernière lecture faite en direct, et ce qu'elle couvrait */
  const lecture = useRef<{ fin: number; suite: number; entendu: Promise<Entendu> } | null>(null);

  /** Lit le son, sauf si rien de nouveau n'a été dit depuis la dernière lecture : la réponse est alors immédiate. */
  const lire = useCallback(({ son, fin, suite }: Prise) => {
    const avant = lecture.current;
    if (avant && avant.suite >= Math.min(suite, 0.2) && fin - avant.fin < 0.06) return avant.entendu;
    const entendu = ecouter(son);
    lecture.current = { fin, suite, entendu };
    return entendu;
  }, []);

  useEffect(() => suivre(avancer), []);

  const finir = useCallback(async () => {
    const s = source.current;
    if (!s) return;
    source.current = null;
    const ici = tour.current;
    passer("reflexion");
    try {
      const prise = await s.prendre();
      s.arreter();
      if (prise.son.length < PLUS_COURT) {
        entendre(null);
        return signaler("court");
      }
      const e = await lire(prise);
      if (ici !== tour.current) return;
      const nouvelles = lignes(e.morceaux, `${ici}-`);
      entendre(e);
      if (nouvelles.length) noter((x) => ajouter(x, nouvelles));
      else signaler("rien");
    } catch {
      s.arreter();
      if (ici === tour.current) signaler("modele");
    } finally {
      if (ici === tour.current) passer("repos");
    }
  }, [lire]);

  const ouvrir = useCallback(
    async (f: (fin: () => void) => Promise<Source>) => {
      source.current?.arreter();
      source.current = null;
      lecture.current = null;
      const ici = ++tour.current;
      prefixer(`${ici}-`);
      signaler(null);
      entendre(null);
      valider((v) => {
        if (v) noter([]);
        return false;
      });
      garder(null);
      // Le modèle se charge pendant qu'on parle : on n'attend pas pour commencer
      avancer((m) => m ?? 0);
      charger().catch(() => {});
      let s: Source;
      try {
        s = await f(() => void finir());
      } catch (e) {
        if (ici !== tour.current) return;
        signaler((e as Error).name === "NotAllowedError" ? "refus" : "micro");
        return passer("repos");
      }
      if (ici !== tour.current) return s.arreter();
      source.current = s;
      passer("ecoute");
      // La compréhension en direct : une lecture à la fois, jamais deux
      while (source.current === s) {
        await new Promise((r) => setTimeout(r, RYTHME));
        if (source.current !== s) return;
        const prise = await s.prendre();
        if (prise.son.length < PLUS_COURT) continue;
        const e = await lire(prise).catch(() => null);
        if (!e) return;
        if (source.current === s) entendre(e);
      }
    },
    [finir, lire],
  );

  useEffect(() => () => source.current?.arreter(), []);

  const changer = (cle: string, f: (l: Ligne) => Ligne | null) => noter((x) => x.flatMap((l) => (l.cle === cle ? (f(l) ?? []) : [l])));
  const vider = () => {
    noter([]);
    entendre(null);
    signaler(null);
  };
  const sansDoute = (l: Ligne, d: Doute) => l.doutes.filter((x) => x !== d);

  return {
    phase,
    souci,
    modele,
    entendu,
    ticket,
    efface,
    valide,
    /** Ce qu'on est en train de dire, pas encore sur le ticket */
    direct: phase === "repos" || !entendu ? [] : lignes(entendu.morceaux, prefixe),
    niveau: () => source.current?.niveau() ?? 0,
    parler: () => ouvrir(ouvrirMicro),
    essayer: (url: string) => ouvrir((fin) => ouvrirExemple(url, fin)),
    finir,
    toucher: (plat: IdPlat) => {
      if (valide) valider(false);
      garder(null);
      noter((x) => ajouter(valide ? [] : x, [{ cle: `carte-${plat}-${Date.now()}`, plat, nombre: 1, precisions: [], doutes: [] }]));
    },
    compter: (cle: string, n: number) => changer(cle, (l) => (n < 1 ? null : { ...l, nombre: n })),
    confirmer: (cle: string, d: Doute) => changer(cle, (l) => ({ ...l, doutes: sansDoute(l, d) })),
    corriger: (cle: string, d: Doute, v: Doute["valeur"]) =>
      changer(cle, (l) => {
        const doutes = sansDoute(l, d);
        if (d.sujet === "nombre") return { ...l, doutes, nombre: v as number };
        if (d.sujet === "plat") return v === null ? null : { ...l, doutes: [], plat: v as IdPlat, precisions: [] };
        return { ...l, doutes, precisions: l.precisions.flatMap((p) => (p === d.valeur ? (v === null ? [] : [v as IdPrecision]) : [p])) };
      }),
    effacer: () => {
      garder(ticket);
      vider();
    },
    remettre: () => {
      noter(efface ?? []);
      garder(null);
    },
    valider: () => valider(true),
    recommencer: () => {
      valider(false);
      vider();
    },
  };
}
export type Tanal = ReturnType<typeof useTanal>;
