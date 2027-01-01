import { IDS, type IdPlat } from "../lib/carte";
import { t } from "../lib/langue";
import { decrire, NOMS } from "../lib/textes";

/** La carte. Un plat entendu s'allume tout de suite ; un clic l'ajoute aussi. */
export function Carte({ comptes, toucher }: { comptes: Partial<Record<IdPlat, number>>; toucher: (id: IdPlat) => void }) {
  return (
    <section className="carte" aria-labelledby="la-carte">
      <h2 id="la-carte">{t("La carte", "The menu")}</h2>
      <ul>
        {IDS.map((id) => (
          <li key={id}>
            <button type="button" onClick={() => toucher(id)}>
              {/* La clé change avec le compte : l'image rebondit à chaque ajout */}
              <img key={comptes[id] ?? 0} className={comptes[id] ? "choisi" : undefined} src={`/plats/${id}.webp`} alt="" width="84" height="84" />
              <span className="lu">{t("Ajouter", "Add")} </span>
              <span className="nom" lang="wo">
                {NOMS[id]}
              </span>
              <span className="detail">{decrire(id)}</span>
              {comptes[id] ? (
                <b key={`n${comptes[id]}`} className="compte">
                  <span className="lu">{t(", déjà ", ", already ")}</span>
                  {comptes[id]}
                </b>
              ) : (
                <svg className="plus" viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
