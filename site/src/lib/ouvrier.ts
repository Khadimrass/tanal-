/// <reference lib="webworker" />
import * as ort from "onnxruntime-web/wasm";
import fil from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import moteur from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { decoder, lire } from "./decodeur";

/** Le modèle calcule dans un fil à part : la page continue de bouger pendant qu'il écoute. */
declare const self: DedicatedWorkerGlobalScope;
// Les fils de calcul ont leur propre fichier. Sans lui, chacun relancerait cet ouvrier en entier, et tout resterait bloqué
ort.env.wasm.wasmPaths = { mjs: new URL(fil, self.location.origin).href, wasm: moteur };
// Plusieurs cœurs, si le serveur envoie les en-têtes qui l'autorisent
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

const ADRESSE = "/modele/tanal.onnx?v=1";
const POIDS = 89_752_337;
const ARMOIRE = "tanal-modele-1";

/** Gardé dans le navigateur après la première fois. Sans cette armoire (navigation privée), on le reprend au serveur. */
async function telecharger(): Promise<Uint8Array> {
  const armoire = await self.caches?.open(ARMOIRE).catch(() => undefined);
  const garde = await armoire?.match(ADRESSE);
  if (garde) return new Uint8Array(await garde.arrayBuffer());
  const r = await fetch(ADRESSE);
  if (!r.ok || !r.body) throw new Error(`modèle : ${r.status}`);
  const tout = new Uint8Array(POIDS);
  let recu = 0;
  const lecteur = r.body.getReader();
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    if (recu + value.length > POIDS) throw new Error("modèle : taille inattendue");
    tout.set(value, recu);
    recu += value.length;
    self.postMessage({ genre: "avance", part: recu / POIDS });
  }
  if (recu !== POIDS) throw new Error("modèle : téléchargement incomplet");
  await armoire?.put(ADRESSE, new Response(tout)).catch(() => {});
  return tout;
}

let pret: Promise<ort.InferenceSession> | undefined;
const preparer = () =>
  (pret ??= (async () => {
    const session = await ort.InferenceSession.create(await telecharger(), { executionProviders: ["wasm"] });
    self.postMessage({ genre: "pret" });
    return session;
  })().catch((e) => {
    pret = undefined; // on pourra réessayer
    throw e;
  }));

/** Le modèle attend une voix centrée sur zéro, toujours à la même force. */
function normaliser(son: Float32Array): Float32Array {
  let m = 0;
  for (const v of son) m += v;
  m /= son.length;
  let e = 0;
  for (const v of son) e += (v - m) ** 2;
  e = Math.sqrt(e / son.length) + 1e-7;
  return son.map((v) => (v - m) / e);
}

self.onmessage = async ({ data }: MessageEvent<{ id: number; son?: Float32Array }>) => {
  try {
    const session = await preparer();
    if (!data.son) return self.postMessage({ genre: "reponse", id: data.id });
    const debut = performance.now();
    const { y } = await session.run({ x: new ort.Tensor("float32", normaliser(data.son), [1, data.son.length]) });
    const lettres = y.data as Float32Array;
    self.postMessage({ genre: "reponse", id: data.id, entendu: { morceaux: decoder(lettres), brut: lire(lettres), ms: performance.now() - debut } });
  } catch (e) {
    self.postMessage({ genre: "erreur", id: data.id, message: String(e) });
  }
};
