import { type CSSProperties, useEffect, useRef } from "react";
import { t } from "../lib/langue";
import type { Tanal } from "../lib/useTanal";

const Micro = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="8.6" y="2" width="6.8" height="12" rx="3.4" fill="currentColor" />
    <path d="M5 11.2a7 7 0 0 0 14 0m-7 7V22m-3.6 0h7.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/** Plus court que ça, c'est un appui simple : l'écoute continue jusqu'au silence ou jusqu'au prochain appui */
const APPUI = 400;

/** Le gros bouton. On appuie une fois, ou on le maintient pendant qu'on parle ; la barre d'espace marche aussi. Il bouge avec la voix. */
export function Bouton({ tanal }: { tanal: Tanal }) {
  const { phase, modele, niveau, parler, finir } = tanal;
  const bouton = useRef<HTMLButtonElement>(null);
  const depuis = useRef(0);
  const ecoute = phase === "ecoute";
  const etat = useRef({ phase, parler, finir });
  useEffect(() => void (etat.current = { phase, parler, finir }));

  const presser = () => {
    const e = etat.current;
    if (e.phase === "ecoute") {
      depuis.current = 0;
      return void e.finir();
    }
    if (e.phase === "reflexion") return;
    depuis.current = performance.now();
    void e.parler();
  };
  const lacher = () => {
    // Si la fenêtre d'autorisation du micro a pris la place, l'écoute n'a pas commencé : elle continuera comme après un appui simple
    if (depuis.current && performance.now() - depuis.current > APPUI && etat.current.phase === "ecoute") void etat.current.finir();
    depuis.current = 0;
  };

  useEffect(() => {
    const libre = (e: KeyboardEvent) => e.code === "Space" && !(e.target as HTMLElement).closest?.("button, a, input, select, dialog");
    const bas = (e: KeyboardEvent) => {
      if (!libre(e)) return;
      e.preventDefault();
      if (!e.repeat) presser();
    };
    const haut = (e: KeyboardEvent) => libre(e) && lacher();
    addEventListener("keydown", bas);
    addEventListener("keyup", haut);
    return () => {
      removeEventListener("keydown", bas);
      removeEventListener("keyup", haut);
    };
  }, []);

  // Le niveau change soixante fois par seconde : on écrit dans le style, sans redessiner la page
  useEffect(() => {
    const b = bouton.current!;
    if (!ecoute) return void b.style.removeProperty("--niveau");
    let image = 0;
    const suivre = () => {
      b.style.setProperty("--niveau", niveau().toFixed(3));
      image = requestAnimationFrame(suivre);
    };
    suivre();
    return () => cancelAnimationFrame(image);
  }, [ecoute, niveau]);

  const charge = modele !== null && modele < 1;
  const texte = ecoute
    ? t("Je vous écoute…", "Listening…")
    : phase === "reflexion"
      ? charge
        ? t(`Je me prépare, ${Math.round(100 * modele)} %`, `Getting ready, ${Math.round(100 * modele)}%`)
        : t("Je réfléchis…", "Thinking…")
      : t("Appuyer pour parler", "Tap to talk");
  return (
    <button
      ref={bouton}
      type="button"
      className={`parler ${phase}`}
      aria-pressed={ecoute}
      aria-label={ecoute ? `${texte} ${t("Appuyer pour finir", "Tap to finish")}` : texte}
      style={{ "--charge": modele ?? 1 } as CSSProperties}
      onPointerDown={(e) => e.button === 0 && presser()}
      onPointerUp={lacher}
      onPointerCancel={lacher}
      onPointerLeave={lacher}
      onContextMenu={(e) => e.preventDefault()}
      // Au clavier et avec un lecteur d'écran, un clic sans souris commence puis termine
      onClick={(e) => {
        if (e.detail) return;
        presser();
        depuis.current = 0;
      }}
    >
      <span className="dessus">
        {charge && phase !== "repos" && <i className="jauge" aria-hidden="true" />}
        {ecoute ? (
          <span className="ondes" aria-hidden="true">
            {[0.5, 0.8, 1, 0.8, 0.5].map((x, i) => (
              <i key={i} style={{ "--x": x } as CSSProperties} />
            ))}
          </span>
        ) : (
          <Micro />
        )}
        <span className="texte">{texte}</span>
      </span>
    </button>
  );
}
