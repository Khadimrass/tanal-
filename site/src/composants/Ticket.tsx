import { useState } from "react";
import type { Doute, Ligne } from "../lib/commande";
import { t } from "../lib/langue";
import { dire, majuscule, NOMS, nommer, preciser } from "../lib/textes";
import type { Tanal } from "../lib/useTanal";

const Coche = () => (
  <svg className="coche" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.5 9.5 17 19 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Ce que Tanal n'a pas bien entendu : on confirme d'un toucher, ou on choisit autre chose. */
function Question({ ligne, doute, tanal }: { ligne: Ligne; doute: Doute; tanal: Tanal }) {
  const [ouvert, ouvrir] = useState(false);
  const nom = nommer(doute.sujet, doute.valeur);
  const autres = [...doute.autres.slice(0, doute.sujet === "nombre" ? 4 : 3), ...(doute.sujet === "nombre" ? [] : [null])];
  const choix = (v: Doute["valeur"]) =>
    v !== null ? majuscule(nommer(doute.sujet, v)) : doute.sujet === "plat" ? t("Retirer", "Remove") : t("Rien de spécial", "Nothing special");
  return (
    <div className="question">
      <p>
        {majuscule(nom)}
        {t(" ?", "?")}
      </p>
      {ouvert ? (
        <div className="choix">
          {autres.map((v) => (
            <button key={String(v)} type="button" onClick={() => tanal.corriger(ligne.cle, doute, v)}>
              {choix(v)}
            </button>
          ))}
        </div>
      ) : (
        <div className="choix">
          <button type="button" className="oui" onClick={() => tanal.confirmer(ligne.cle, doute)}>
            {t("Oui, ", "Yes, ")}
            {nom}
          </button>
          <button type="button" onClick={() => ouvrir(true)}>
            {t("Corriger", "Change")}
          </button>
        </div>
      )}
    </div>
  );
}

function UneLigne({ ligne, tanal, direct }: { ligne: Ligne; tanal: Tanal; direct?: boolean }) {
  const nom = NOMS[ligne.plat];
  // Le plat d'abord : en le corrigeant, ses précisions changent
  const questions = (...sujets: Doute["sujet"][]) => ligne.doutes.filter((d) => sujets.includes(d.sujet)).map((d) => <Question key={d.sujet + d.valeur} ligne={ligne} doute={d} tanal={tanal} />);
  const douteux = (p: string) => ligne.doutes.some((d) => d.sujet === "precision" && d.valeur === p);
  return (
    <li className={direct ? "ligne direct" : "ligne"}>
      <b key={ligne.nombre} className="nombre">
        {ligne.nombre}
      </b>
      <span className="nom" lang="wo">
        {nom}
      </span>
      {!direct && !tanal.valide && (
        <span className="pas">
          <button type="button" aria-label={ligne.nombre > 1 ? t(`Un ${nom} de moins`, `One less ${nom}`) : t(`Retirer ${nom}`, `Remove ${nom}`)} onClick={() => tanal.compter(ligne.cle, ligne.nombre - 1)}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 10h12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
          <button type="button" aria-label={t(`Un ${nom} de plus`, `One more ${nom}`)} onClick={() => tanal.compter(ligne.cle, ligne.nombre + 1)}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </span>
      )}
      {!direct && questions("plat")}
      {ligne.precisions
        .filter((p) => direct || !douteux(p))
        .map((p) => (
          <span key={p} className="precision">
            <Coche />
            {preciser(p)}
          </span>
        ))}
      {!direct && questions("nombre", "precision")}
    </li>
  );
}

export function Ticket({ tanal }: { tanal: Tanal }) {
  const { ticket, direct, valide, efface } = tanal;
  const restent = ticket.reduce((n, l) => n + l.doutes.length, 0);
  const plein = ticket.length > 0;
  return (
    <section className={valide ? "ticket valide" : "ticket"} aria-labelledby="le-ticket">
      <h1 id="le-ticket">{valide ? t("C’est noté", "All set") : t("Votre commande", "Your order")}</h1>
      {plein || direct.length ? (
        <ul>
          {ticket.map((l) => (
            <UneLigne key={l.cle} ligne={l} tanal={tanal} />
          ))}
          {direct.map((l) => (
            <UneLigne key={l.cle} ligne={l} tanal={tanal} direct />
          ))}
        </ul>
      ) : (
        <p className="vide">{t("Parlez, ou touchez un plat de la carte : tout s’écrit ici.", "Speak, or tap a dish on the menu: it all shows up here.")}</p>
      )}
      {valide ? (
        <div className="bas">
          <p>{t("C’est une démonstration : aucune commande ne part vers un restaurant.", "This is a demo: no order is sent to a restaurant.")}</p>
          <button type="button" className="fort" onClick={tanal.recommencer}>
            {t("Nouvelle commande", "New order")}
          </button>
        </div>
      ) : (
        <div className="bas">
          {efface?.length && !plein ? (
            <button type="button" onClick={tanal.remettre}>
              {t("Remettre", "Undo")}
            </button>
          ) : (
            <button type="button" onClick={tanal.effacer} disabled={!plein}>
              {t("Effacer", "Clear")}
            </button>
          )}
          <button type="button" className="fort" disabled={!plein || restent > 0} onClick={tanal.valider}>
            {restent ? t(restent > 1 ? `${restent} détails à confirmer` : "1 détail à confirmer", restent > 1 ? `${restent} details to check` : "1 detail to check") : t("Valider la commande", "Place order")}
          </button>
        </div>
      )}
      <p className="lu" role="status">
        {plein ? ticket.map(dire).join(" ; ") : ""}
      </p>
    </section>
  );
}
