import { Link } from "react-router-dom";
import mesures from "../donnees/mesures.json";
import { SEUIL } from "../lib/commande";
import type { Morceau } from "../lib/decodeur";
import { t } from "../lib/langue";
import { bouts } from "../lib/textes";
import type { Tanal } from "../lib/useTanal";

interface Cas {
  seul: string;
  morceaux: Morceau[];
}

/** Ce que le modèle écrit seul, et ce que la carte permet d'en tirer, l'un sous l'autre. */
function Face({ seul, morceaux }: Cas) {
  return (
    <div className="face">
      <p>
        <small>{t("Ce que le modèle écrit tout seul", "What the model writes on its own")}</small>
        <span lang="wo">{seul || "…"}</span>
      </p>
      <p>
        <small>{t("Ce que Tanal comprend avec la carte", "What Tanal understands with the menu")}</small>
        <span lang="wo" className="mots">
          {bouts(morceaux, SEUIL).map((m, i) => (
            <span key={i} className={m.genre}>
              {m.texte}{" "}
            </span>
          ))}
        </span>
      </p>
    </div>
  );
}

const exemples: Cas[] = mesures.exemples.map(({ seul, morceaux }) => ({ seul, morceaux: morceaux.map((m) => ({ ...m, debut: 0, fin: 0, sur: 1, autres: [] }) as Morceau) }));

export function Comment({ tanal: { entendu } }: { tanal: Tanal }) {
  return (
    <main id="contenu" className="comment">
      <h1>{t("Comment Tanal vous comprend", "How Tanal understands you")}</h1>
      <p className="chapeau">
        {t(
          "Très peu d’outils comprennent le wolof, et ils se trompent souvent de lettres. Tanal s’appuie sur une idée simple : au restaurant, on ne peut commander que ce qui est sur la carte.",
          "Very few tools understand Wolof, and they often get letters wrong. Tanal relies on a simple idea: in a restaurant, you can only order what is on the menu.",
        )}
      </p>

      <section>
        <h2>{t("Il entend des lettres, puis cherche la commande", "It hears letters, then looks for the order")}</h2>
        <p>
          {t(
            "Un modèle entraîné sur des heures de wolof donne, cinquante fois par seconde, une chance à chaque lettre. Au lieu de prendre la plus probable à chaque instant, Tanal compare toutes les commandes possibles et garde celle qui explique le mieux l’ensemble.",
            "A model trained on hours of Wolof gives every letter a chance, fifty times per second. Instead of taking the likeliest one each time, Tanal compares every possible order and keeps the one that best explains the whole thing.",
          )}
        </p>
        {entendu && (
          <div className="vous">
            <h3>{t("Votre dernière phrase", "Your last sentence")}</h3>
            <Face seul={entendu.brut} morceaux={entendu.morceaux} />
            <p>{t(`Calculé sur votre appareil en ${Math.round(entendu.ms)} millisecondes.`, `Computed on your device in ${Math.round(entendu.ms)} milliseconds.`)}</p>
          </div>
        )}
        {exemples.map((e) => (
          <Face key={e.seul} {...e} />
        ))}
      </section>

      <section>
        <h2>{t("Quand il hésite, il demande", "When in doubt, it asks")}</h2>
        <p>
          {t(
            "Chaque mot reçoit une note : ressemble-t-il vraiment à ce qui a été dit, et un autre mot de la carte irait-il aussi bien ? Si la note est basse, le mot passe en orange et vous confirmez d’un toucher. Une commande n’est jamais validée avec un doute.",
            "Every word gets a score: does it really match what was said, and would another word from the menu fit as well? If the score is low, the word turns orange and you confirm with one tap. An order is never placed with a doubt left.",
          )}
        </p>
      </section>

      <section>
        <h2>{t("Votre voix ne part nulle part", "Your voice goes nowhere")}</h2>
        <p>
          {t(
            "Le modèle entier est téléchargé dans votre navigateur et calcule chez vous. Une règle de sécurité du site lui interdit même d’envoyer des données à une autre adresse. Coupez le réseau après le premier chargement : l’écoute marche encore tant que la page reste ouverte.",
            "The whole model is downloaded to your browser and runs on your side. A security rule on the site even forbids it from sending data to any other address. Turn off your network after the first load: listening still works as long as the page stays open.",
          )}
        </p>
      </section>

      <section>
        <h2>{t("Ce qui a été mesuré", "What was measured")}</h2>
        <dl className="mesures">
          <div>
            <dt>{t("Commandes justes, avec la carte", "Correct orders, with the menu")}</dt>
            <dd>{t(`${mesures.justes} sur ${mesures.commandes}`, `${mesures.justes} of ${mesures.commandes}`)}</dd>
          </div>
          <div>
            <dt>{t("Phrases écrites sans faute par le modèle seul", "Sentences the model wrote perfectly on its own")}</dt>
            <dd>{t(`${mesures.lettresJustes} sur ${mesures.commandes}`, `${mesures.lettresJustes} of ${mesures.commandes}`)}</dd>
          </div>
          <div>
            <dt>{t("Vraies voix qui parlent d’autre chose, et où Tanal croit entendre un plat", "Real voices talking about something else, where Tanal thinks it hears a dish")}</dt>
            <dd>{t(`${mesures.fausses} sur ${mesures.voix}`, `${mesures.fausses} of ${mesures.voix}`)}</dd>
          </div>
        </dl>
        <h3>{t("Ce que ces chiffres ne disent pas", "What these numbers don’t say")}</h3>
        <p>
          {t(
            "Les 48 commandes sont lues par deux voix de synthèse, plus nettes qu’une vraie voix, et elles ont servi à régler Tanal. Les vraies voix viennent d’enregistrements publics où l’on parle de bus, de la famille ou de l’actualité. Le test qui manque encore : de vraies commandes, dites par plusieurs personnes, dans le bruit.",
            "The 48 orders are read by two synthetic voices, cleaner than a real one, and they were used to tune Tanal. The real voices come from public recordings about buses, family or the news. The test still missing: real orders, spoken by several people, with background noise.",
          )}
        </p>
      </section>

      <section>
        <h2>{t("Ce qui a servi à le construire", "What it is built on")}</h2>
        <ul className="sources">
          <li>
            <a href="https://huggingface.co/abdouaziz/wolof-hubert-base-ctc-v2">wolof-hubert-base-ctc-v2</a>, {t("d’abdouaziz : le modèle qui entend les lettres (licence AGPL 3.0), réduit ici de 378 à 90 Mo", "by abdouaziz: the model that hears the letters (AGPL 3.0 licence), cut here from 378 to 90 MB")}
          </li>
          <li>
            <a href="https://huggingface.co/soynade-research/Wolof-HuBERT-Base">Wolof-HuBERT-Base</a>, {t("de soynade-research : la base de ce modèle", "by soynade-research: the base of that model")}
          </li>
          <li>
            <a href="https://huggingface.co/bilalfaye/speecht5_tts-wolof-v0.2">speecht5_tts-wolof</a>, {t("de Bilal Faye : la voix des exemples (licence MIT)", "by Bilal Faye: the voice in the examples (MIT licence)")}
          </li>
          <li>
            {t("Voix de test : ", "Test voices: ")}
            <a href="https://huggingface.co/datasets/vonewman/urban-bus-wolof">Urban Bus Wolof</a>, <a href="https://huggingface.co/datasets/google/fleurs">FLEURS</a> {t("et", "and")}{" "}
            <a href="https://huggingface.co/datasets/westafricandata/wolof-speech-demo">Wolof Speech Demo</a>
          </li>
          <li>{t("Les photos des plats sont générées par une IA.", "The dish photos are AI-generated.")}</li>
        </ul>
      </section>
      <p className="retour">
        <Link className="bouton" to="/">
          {t("Passer commande", "Place an order")}
        </Link>
      </p>
    </main>
  );
}
