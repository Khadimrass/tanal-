/** Ce qui a été dit jusqu'ici, sans le silence autour, à 16 000 mesures par seconde. */
export interface Prise {
  son: Float32Array<ArrayBuffer>;
  /** La fin de la voix, en secondes depuis le début */
  fin: number;
  /** Le silence gardé après, en secondes */
  suite: number;
}

/** D'où vient le son : le micro, ou une commande d'exemple. Les deux s'utilisent de la même façon. */
export interface Source {
  /** La force de la voix à cet instant, de 0 à 1 */
  niveau: () => number;
  prendre: () => Promise<Prise>;
  arreter: () => void;
}

const CADENCE = 16_000;

/** Le modèle a appris avec un son à 16 kHz ; les micros donnent presque toujours 48 kHz. */
async function ramener(son: Float32Array<ArrayBuffer>, cadence: number): Promise<Float32Array<ArrayBuffer>> {
  if (cadence === CADENCE || !son.length) return son;
  const c = new OfflineAudioContext(1, Math.ceil((son.length * CADENCE) / cadence), CADENCE);
  const b = c.createBuffer(1, son.length, cadence);
  b.copyToChannel(son, 0);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start();
  return (await c.startRendering()).getChannelData(0);
}

const force = (m: Float32Array) => {
  let x = 0;
  for (const v of m) x += v * v;
  return Math.sqrt(x / (m.length || 1));
};

/** Ce qu'on garde de silence autour de la voix, en secondes. Le reste ne servirait qu'à faire attendre. */
const MARGE = 0.4;
/** Quand on n'appuie pas en continu, l'écoute s'arrête seule après ce silence, en secondes */
const SILENCE = 1.2;
const MAXIMUM = 15;

export async function ouvrirMicro(finir: () => void): Promise<Source> {
  const flux = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const ctx = new AudioContext();
  const couper = () => {
    for (const p of flux.getTracks()) p.stop();
    void ctx.close().catch(() => {});
  };
  try {
    await ctx.audioWorklet.addModule("/prise.js");
  } catch (e) {
    couper();
    throw e;
  }
  const prise = new AudioWorkletNode(ctx, "prise", { numberOfOutputs: 0 });
  const morceaux: Float32Array[] = [];
  let total = 0;
  let niveau = 0;
  let fond = 0.01;
  let parle = 0;
  let calme = 0;
  let premiere = -1;
  let derniere = 0;
  let fini = false;
  prise.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
    if (fini) return;
    morceaux.push(data);
    total += data.length;
    const f = force(data);
    const duree = data.length / ctx.sampleRate;
    niveau = Math.max(f, niveau * 0.94);
    // Le bruit de la pièce sert de repère : il descend vite et remonte lentement
    fond = f < fond ? 0.9 * fond + 0.1 * f : fond * (1 + 0.15 * duree);
    if (f > Math.max(0.012, 3 * fond)) {
      parle += duree;
      calme = 0;
      if (premiere < 0) premiere = total - data.length;
      derniere = total;
    } else calme += duree;
    if ((parle > 0.25 && calme > SILENCE) || total / ctx.sampleRate > MAXIMUM) finir();
  };
  ctx.createMediaStreamSource(flux).connect(prise);
  return {
    niveau: () => Math.min(1, niveau * 7),
    prendre: async () => {
      const tout = new Float32Array(total);
      let i = 0;
      for (const m of morceaux) {
        tout.set(m, i);
        i += m.length;
      }
      const marge = MARGE * ctx.sampleRate;
      const fin = derniere;
      const suite = Math.min(marge, total - fin);
      const son = premiere < 0 ? new Float32Array() : tout.slice(Math.max(0, premiere - marge), fin + suite);
      return { son: await ramener(son, ctx.sampleRate), fin: fin / ctx.sampleRate, suite: suite / ctx.sampleRate };
    },
    arreter: () => {
      fini = true;
      couper();
    },
  };
}

/** Joue une commande d'exemple, et la donne au modèle au fur et à mesure, comme si quelqu'un parlait. */
export async function ouvrirExemple(url: string, finir: () => void): Promise<Source> {
  const ctx = new AudioContext();
  const b = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
  const voix = await ramener(b.getChannelData(0), b.sampleRate);
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.connect(ctx.destination);
  s.onended = finir;
  const debut = ctx.currentTime;
  s.start();
  const ici = () => Math.floor(Math.max(0, ctx.currentTime - debut) * CADENCE);
  return {
    niveau: () => Math.min(1, force(voix.subarray(Math.max(0, ici() - 800), ici())) * 6),
    prendre: async () => {
      const n = Math.min(ici(), voix.length);
      return { son: voix.slice(0, n), fin: n / CADENCE, suite: n === voix.length ? MARGE : 0 };
    },
    arreter: () => {
      s.onended = null;
      try {
        s.stop();
      } catch {
        // déjà fini
      }
      void ctx.close().catch(() => {});
    },
  };
}
