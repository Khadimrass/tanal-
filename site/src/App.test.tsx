import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "./App";
import { decoder, lire } from "./lib/decodeur";
import { changerLangue } from "./lib/langue";
import { lettres } from "./test/lettres";

const { bouche } = vi.hoisted(() => ({ bouche: { dit: "", modele: true, micro: null as Error | null, finir: () => {} } }));

vi.mock("./lib/oreille", () => ({
  suivre: () => () => {},
  charger: async () => {},
  ecouter: async () => {
    if (!bouche.modele) throw new Error("réseau");
    return { morceaux: decoder(lettres(bouche.dit)), brut: lire(lettres(bouche.dit)), ms: 120 };
  },
}));
vi.mock("./lib/sources", () => {
  const ouvrir = async (finir: () => void) => {
    if (bouche.micro) throw bouche.micro;
    bouche.finir = finir;
    return { niveau: () => 0.5, arreter: () => {}, prendre: async () => ({ son: new Float32Array(16_000), fin: 1, suite: 0.4 }) };
  };
  return { ouvrirMicro: ouvrir, ouvrirExemple: (_: string, finir: () => void) => ouvrir(finir) };
});

const ouvrir = (chemin = "/") =>
  render(
    <MemoryRouter initialEntries={[chemin]}>
      <App />
    </MemoryRouter>,
  );
const ticket = () => screen.getByRole("region", { name: /Votre commande|C’est noté/ });
const dire = async (x: string) => {
  bouche.dit = x;
  await userEvent.click(screen.getAllByRole("button", { name: /un café touba, sans sucre/ })[0]);
  await screen.findByRole("button", { name: /Appuyer pour finir/ });
  act(() => bouche.finir());
  await screen.findByRole("button", { name: "Appuyer pour parler" });
};

beforeEach(() => {
  Object.assign(bouche, { dit: "", modele: true, micro: null });
});

it("écrit sur le ticket ce qu'on dit, et l'allume sur la carte", async () => {
  ouvrir();
  await dire("ñaari ceebu jën ak benn yaasa bu amul kaani");
  expect(within(ticket()).getByRole("status")).toHaveTextContent("2 ceebu jën ; 1 yaasa, sans piment");
  expect(within(screen.getByRole("region", { name: "La carte" })).getByText("2")).toBeInTheDocument();
  await dire("benn bisaap");
  expect(within(ticket()).getByRole("status")).toHaveTextContent("2 ceebu jën ; 1 yaasa, sans piment ; 1 bissap");
});

it("montre la commande pendant qu'on parle encore", async () => {
  ouvrir();
  bouche.dit = "ñetti maafe";
  await userEvent.click(screen.getAllByRole("button", { name: /un café touba, sans sucre/ })[0]);
  await waitFor(() => expect(ticket().querySelector(".direct")).toHaveTextContent("3maafe"));
  expect(screen.getByRole("button", { name: /Appuyer pour finir/ })).toHaveAttribute("aria-pressed", "true");
  expect(within(ticket()).getByRole("button", { name: "Valider la commande" })).toBeDisabled();
});

it("demande confirmation quand elle doute, et bloque la validation jusque-là", async () => {
  ouvrir();
  await dire("benn yaasa bu amul suukar");
  const t = within(ticket());
  expect(t.getByRole("button", { name: "1 détail à confirmer" })).toBeDisabled();
  await userEvent.click(t.getByRole("button", { name: /^Oui, / }));
  expect(t.getByRole("button", { name: "Valider la commande" })).toBeEnabled();
});

it("laisse corriger un détail", async () => {
  ouvrir();
  await dire("benn yaasa bu amul suukar");
  const t = within(ticket());
  await userEvent.click(t.getByRole("button", { name: "Corriger" }));
  await userEvent.click(t.getByRole("button", { name: "Rien de spécial" }));
  expect(t.getByRole("status")).toHaveTextContent(/^1 yaasa$/);
});

it("marche aussi sans parler", async () => {
  ouvrir();
  const u = userEvent.setup();
  await u.click(screen.getByRole("button", { name: /^Ajouter ?maafe/ }));
  await u.click(screen.getByRole("button", { name: /^Ajouter ?maafe/ }));
  await u.click(screen.getByRole("button", { name: /^Ajouter ?bissap/ }));
  const t = within(ticket());
  expect(t.getByRole("status")).toHaveTextContent("2 maafe ; 1 bissap");
  await u.click(t.getByRole("button", { name: "Retirer bissap" }));
  await u.click(t.getByRole("button", { name: "Un maafe de moins" }));
  expect(t.getByRole("status")).toHaveTextContent(/^1 maafe$/);
  await u.click(t.getByRole("button", { name: "Effacer" }));
  expect(t.getByRole("status")).toBeEmptyDOMElement();
  await u.click(t.getByRole("button", { name: "Remettre" }));
  await u.click(t.getByRole("button", { name: "Valider la commande" }));
  expect(screen.getByRole("heading", { name: "C’est noté" })).toBeInTheDocument();
  expect(screen.getByText(/aucune commande ne part/)).toBeInTheDocument();
  await u.click(screen.getByRole("button", { name: "Nouvelle commande" }));
  expect(t.getByText(/tout s’écrit ici/)).toBeInTheDocument();
});

it("explique quand le micro est bloqué, quand rien n'est reconnu et quand le modèle manque", async () => {
  ouvrir();
  bouche.micro = Object.assign(new Error(), { name: "NotAllowedError" });
  await userEvent.keyboard(" ");
  expect(await screen.findByText(/Le micro est bloqué/)).toBeInTheDocument();
  bouche.micro = null;
  await dire("nanga def");
  expect(screen.getByText(/pas entendu de plat/)).toBeInTheDocument();
  bouche.modele = false;
  await dire("benn maafe");
  expect(screen.getByText(/n’a pas pu se charger/)).toBeInTheDocument();
});

it("garde la commande quand on va lire l'explication, et montre la dernière phrase", async () => {
  ouvrir();
  await dire("benn domuda");
  await userEvent.click(screen.getByRole("link", { name: "Comment ça marche" }));
  expect(screen.getByRole("heading", { level: 1, name: "Comment Tanal vous comprend" })).toBeInTheDocument();
  expect(screen.getByText("benn domuda")).toBeInTheDocument();
  expect(screen.getByText(/120 millisecondes/)).toBeInTheDocument();
  expect(screen.getByText("48 sur 48")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Passer commande" }));
  expect(within(ticket()).getByRole("status")).toHaveTextContent("1 domoda");
});

it.each(["/", "/comment"])("existe en anglais, sans français oublié : %s", (chemin) => {
  changerLangue("en");
  const { container } = ouvrir(chemin);
  const attributs = [...container.querySelectorAll("[aria-label]")].filter((x) => x.getAttribute("lang") !== "fr").map((x) => x.getAttribute("aria-label"));
  const sans = container.cloneNode(true) as HTMLElement;
  for (const x of sans.querySelectorAll('[lang="wo"], [lang="fr"]')) x.remove();
  expect(`${sans.textContent} ${attributs.join(" ")}`).not.toMatch(/\b(le|la|les|une|des|votre|vous|est|pour|avec|sans|dans|voix|carte|commande)\b/i);
});
