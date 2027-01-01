# Tanal

[Version française](README.md) | [Live site](https://tanal.onrender.com)

**Order food in Wolof, with your voice.** Say "ñaari ceebu jën ak benn yaasa, bu amul kaani" and the ticket writes itself: 2 ceebu jën, 1 yaasa with no chili. Everything runs in the browser: your voice never leaves the device.

![The counter: the menu, the talk button and the ticket](docs/captures/comptoir.webp)

## The problem

Wolof is mostly a spoken language, and very few tools understand it. Open models still make many mistakes: on our 48 test orders, the chosen model writes only 7 sentences perfectly.

But in a restaurant you can only order what is on the menu. So Tanal does not ask the model "what was said?", but "out of every possible order, which one best explains this sound?".

## Results

| Measure | Result |
|---|---|
| Correct orders, guided by the menu | 48 of 48 |
| Sentences the model wrote perfectly on its own | 7 of 48 |
| Real voices talking about something else, where Tanal thinks it hears a dish | 2 of 457 |

Read with care. The 48 orders are read by two synthetic voices, and were used to tune the decoder's two parameters. The 457 real voices come from public datasets, and were also looked at when choosing the settings. **The real test is still missing: orders spoken by several people, with background noise.**

## How it works

1. **Sound.** An AudioWorklet receives the microphone. Tanal trims the silence around the voice and resamples to 16 kHz.
2. **Letters.** A HuBERT model trained on Wolof gives every letter a probability, every 20 ms. It weighs 90 MB instead of 378: its large multiplications were cut to 4 bits. ONNX Runtime runs it in WebAssembly, in a separate thread.
3. **The order.** A decoder written for the project ([`decodeur.ts`](site/src/lib/decodeur.ts)) finds the best path through a graph of possible orders: a number, a dish, details. It is the Viterbi algorithm on a CTC output. It forgives neighbouring letters (b and p), long vowels and misplaced spaces, and an "off the menu" word absorbs the rest. It takes about 4 ms.
4. **Doubt.** Every word is compared with the other possible words and with what was really heard. Below the threshold it turns orange and must be confirmed.

While you speak, the sentence is read again and again, so the order appears live. If nothing new was said since the last reading, the final answer is immediate.

The menu lives in one file, [`carte.ts`](site/src/lib/carte.ts): adding a dish means adding one line, with no retraining.

### Privacy

No server does any computing. The `Content-Security-Policy` header contains `connect-src 'self'`: the browser itself refuses to send anything to another address. The end-to-end test checks it.

## Run it

```bash
cd site
npm ci
npm run build && npx vite preview   # with the security headers, as in production
npm test
```

Rebuild the model and the measurements, with Python:

```bash
pip install -r modele/requirements.txt
python modele/convertir.py
python modele/voix.py mesures/voix
python modele/preparer_mesures.py mesures/voix mesures/lettres
cd site && npx tsx outils/mesurer.ts ../mesures/lettres
```

CI goes all the way: it opens Chrome, feeds a voice through a fake microphone and reads the ticket.

## Limits

- No real order has been used as a test yet.
- Six dishes, numbers from 1 to 10, five details. "No, rather" or "remove" are not understood.
- A detail always goes to the last dish named.
- The first load is heavy (84 MB compressed). After that, the browser keeps the model.
- No order is sent to a restaurant: this is a demo.

## Sources and licences

- Model: [wolof-hubert-base-ctc-v2](https://huggingface.co/abdouaziz/wolof-hubert-base-ctc-v2) by abdouaziz, AGPL 3.0, built on [Wolof-HuBERT-Base](https://huggingface.co/soynade-research/Wolof-HuBERT-Base) ([Sy et al., 2025](https://arxiv.org/abs/2509.15362)). Changes: ONNX conversion and 4-bit weights.
- Example voices: [speecht5_tts-wolof-v0.2](https://huggingface.co/bilalfaye/speecht5_tts-wolof-v0.2) by Bilal Faye, MIT.
- Test voices, not redistributed here: [Urban Bus Wolof](https://huggingface.co/datasets/vonewman/urban-bus-wolof), [FLEURS](https://huggingface.co/datasets/google/fleurs) (CC BY 4.0), [Wolof Speech Demo](https://huggingface.co/datasets/westafricandata/wolof-speech-demo) (CC BY-NC 4.0).
- Dish photos: AI-generated.

The code is under the [AGPL 3.0](LICENSE) licence, like the model.
