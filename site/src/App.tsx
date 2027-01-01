import { useEffect } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { changerLangue, type Langue, t, titrer, useLangue } from "./lib/langue";
import { useTanal } from "./lib/useTanal";
import { Accueil } from "./pages/Accueil";
import { Comment } from "./pages/Comment";

const LANGUES: [Langue, string][] = [
  ["fr", "Français"],
  ["en", "English"],
];

export function App() {
  const langue = useLangue();
  const { pathname } = useLocation();
  // La commande en cours vit ici : elle reste quand on va lire l'explication
  const tanal = useTanal();
  // Entre accolades : scrollTo renvoie une promesse dans les navigateurs récents, et React la prendrait pour un nettoyage
  useEffect(() => {
    scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    titrer(
      pathname === "/comment" ? t("Comment ça marche | Tanal", "How it works | Tanal") : t("Tanal : commander en wolof, à la voix", "Tanal: order in Wolof, with your voice"),
      t("Parlez wolof, votre commande s’écrit toute seule. Votre voix ne quitte pas votre appareil.", "Speak Wolof and your order writes itself. Your voice never leaves your device."),
    );
  }, [pathname, langue]);
  return (
    <>
      <a className="passer" href="#contenu">
        {t("Aller au contenu", "Skip to content")}
      </a>
      <header className="entete">
        <Link to="/" className="marque">
          Tanal
        </Link>
        <nav aria-label={t("Pages", "Pages")}>
          <Link to="/comment" aria-current={pathname === "/comment" ? "page" : undefined}>
            {t("Comment ça marche", "How it works")}
          </Link>
          <a href="https://github.com/Khadimrass/tanal-">{t("Le code", "Code")}</a>
        </nav>
        <div className="langues" role="group" aria-label={t("Langue", "Language")}>
          {LANGUES.map(([l, nom]) => (
            <button key={l} type="button" lang={l} aria-label={`${l.toUpperCase()}, ${nom}`} aria-pressed={l === langue} onClick={() => changerLangue(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>
      <Routes>
        <Route path="/" element={<Accueil tanal={tanal} />} />
        <Route path="/comment" element={<Comment tanal={tanal} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
