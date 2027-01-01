import { Bouton } from "../composants/Bouton";
import { Carte } from "../composants/Carte";
import { Ticket } from "../composants/Ticket";
import type { IdPlat } from "../lib/carte";
import { SEUIL } from "../lib/commande";
import { t } from "../lib/langue";
import { bouts } from "../lib/textes";
import type { Souci, Tanal } from "../lib/useTanal";

const exemples = () => [
  { id: "ceebu-yaasa", dit: "ñaari ceebu jën ak benn yaasa, bu amul kaani", sens: t("deux ceebu jën et un yaasa, sans piment", "two ceebu jën and one yaasa, no chili") },
  { id: "kafe", dit: "benn kafe tuuba, bu amul suukar", sens: t("un café touba, sans sucre", "one café touba, no sugar") },
  { id: "domoda", dit: "benn domoda, bu bari kaani", sens: t("un domoda, bien pimenté", "one domoda, extra chili") },
];

const expliquer = (s: NonNullable<Souci>): string =>
  ({
    refus: t("Le micro est bloqué. Autorisez-le dans la barre d’adresse, ou touchez les plats de la carte.", "The microphone is blocked. Allow it in the address bar, or tap dishes on the menu."),
    micro: t("Aucun micro trouvé. Vous pouvez toucher les plats de la carte.", "No microphone found. You can tap dishes on the menu."),
    modele: t("Le module d’écoute n’a pas pu se charger. Vérifiez la connexion, puis réessayez.", "The listening module could not load. Check your connection, then try again."),
    rien: t("Je n’ai pas entendu de plat de la carte. Essayez avec un nombre, puis un plat.", "I didn’t hear a dish from the menu. Try a number, then a dish."),
    court: t("Je n’ai rien entendu. Parlez plus près du micro, puis laissez un court silence.", "I didn’t hear anything. Speak closer to the microphone, then leave a short silence."),
  })[s];

function Phrase({ tanal }: { tanal: Tanal }) {
  const { phase, entendu, souci } = tanal;
  const mots = entendu ? bouts(entendu.morceaux, SEUIL) : [];
  return (
    <div className="phrase">
      {mots.length ? (
        <p lang="wo" className={phase === "ecoute" ? "mots direct" : "mots"}>
          {mots.map((m, i) => (
            // Le texte fait partie de la clé : un bout qui change pendant qu'on parle apparaît à nouveau
            <span key={`${i}${m.texte}`} className={m.genre}>
              {m.texte}{" "}
            </span>
          ))}
        </p>
      ) : (
        !souci && <p className="invite">{phase === "repos" ? t("Dites votre commande en wolof", "Say your order in Wolof") : t("Un nombre, puis un plat", "A number, then a dish")}</p>
      )}
      <p className="souci" role="alert">
        {souci && expliquer(souci)}
      </p>
    </div>
  );
}

export function Accueil({ tanal }: { tanal: Tanal }) {
  const { phase, ticket, direct, modele, essayer } = tanal;
  const comptes: Partial<Record<IdPlat, number>> = {};
  for (const l of [...ticket, ...direct]) comptes[l.plat] = (comptes[l.plat] ?? 0) + l.nombre;
  return (
    <main id="contenu" className="comptoir">
      <Carte comptes={comptes} toucher={tanal.toucher} />
      <section className="voix" aria-label={t("Parler", "Speak")}>
        <div className="dock">
          <Bouton tanal={tanal} />
          <p className="prive">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4" y="4" width="16" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M2 20h20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>{t("Votre voix reste sur cet appareil.", "Your voice stays on this device.")}</span>
          </p>
        </div>
        <Phrase tanal={tanal} />
        <div className="exemples">
          <h2>{t("Pas de wolof ? Écoutez une commande", "No Wolof? Listen to an order")}</h2>
          <ul>
            {exemples().map(({ id, dit, sens }) => (
              <li key={id}>
                <button type="button" disabled={phase !== "repos"} onClick={() => void essayer(`/voix/${id}.wav`)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M6 3.5v13L16.5 10Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  </svg>
                  <span lang="wo">{dit}</span>
                  <small>{sens}</small>
                </button>
              </li>
            ))}
          </ul>
          <p>
            {t("Voix de synthèse.", "Synthetic voice.")}{" "}
            {modele !== 1 && t("La première écoute charge 84 Mo, ensuite c’est gardé.", "The first listen downloads 84 MB, then it is kept.")}
          </p>
        </div>
      </section>
      <Ticket tanal={tanal} />
    </main>
  );
}
