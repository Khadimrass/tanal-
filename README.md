# Tanal

[English version](README.en.md) | [Le site](https://tanal.onrender.com)

**Commander à manger en wolof, à la voix.** On dit « ñaari ceebu jën ak benn yaasa, bu amul kaani », et le ticket s'écrit tout seul : 2 ceebu jën, 1 yaasa sans piment. Tout se calcule dans le navigateur : la voix ne quitte pas l'appareil.

![Le comptoir : la carte, le bouton pour parler et le ticket](docs/captures/comptoir.webp)

## Le problème

Le wolof est surtout une langue parlée, et très peu d'outils le comprennent. Les modèles ouverts se trompent encore souvent : sur nos 48 commandes de test, le modèle retenu n'écrit que 7 phrases sans faute.

Mais au restaurant, on ne peut commander que ce qui est sur la carte. Tanal ne demande donc pas au modèle « qu'est-ce qui a été dit ? », mais « laquelle de toutes les commandes possibles explique le mieux ce son ? ».

## Résultats

| Mesure | Résultat |
|---|---|
| Commandes justes, guidées par la carte | 48 sur 48 |
| Phrases écrites sans faute par le modèle seul | 7 sur 48 |
| Vraies voix qui parlent d'autre chose, où Tanal croit entendre un plat | 2 sur 457 |

À lire avec prudence. Les 48 commandes sont lues par deux voix de synthèse, et elles ont servi à régler les deux paramètres du décodeur. Les 457 vraies voix viennent de jeux publics, et les réglages ont été choisis en les regardant aussi. **Il manque encore le vrai test : des commandes dites par plusieurs personnes, dans le bruit.**

## Comment ça marche

1. **Le son.** Un AudioWorklet reçoit le micro. Tanal enlève le silence autour de la voix et ramène le son à 16 kHz.
2. **Les lettres.** Un modèle HuBERT entraîné sur le wolof donne, toutes les 20 ms, une probabilité à chaque lettre. Il pèse 90 Mo au lieu de 378 : ses grandes multiplications sont passées à 4 bits. ONNX Runtime le fait tourner en WebAssembly, dans un fil à part.
3. **La commande.** Un décodeur écrit pour le projet ([`decodeur.ts`](site/src/lib/decodeur.ts)) cherche le meilleur chemin dans un graphe de commandes possibles : un nombre, un plat, des précisions. C'est l'algorithme de Viterbi sur une sortie CTC. Il pardonne les lettres voisines (b et p), les voyelles longues et les espaces mal placés, et un mot « hors de la carte » absorbe le reste. Il prend environ 4 ms.
4. **Le doute.** Chaque mot est comparé aux autres mots possibles et à ce qui a vraiment été entendu. Sous le seuil, il passe en orange et il faut confirmer.

Pendant qu'on parle, la phrase est relue sans arrêt : la commande s'écrit en direct. Si rien de nouveau n'a été dit depuis la dernière lecture, la réponse finale est immédiate.

La carte tient dans un seul fichier, [`carte.ts`](site/src/lib/carte.ts) : ajouter un plat, c'est ajouter une ligne, sans réentraîner quoi que ce soit.

### Vie privée

Il n'y a pas de serveur qui calcule. L'en-tête `Content-Security-Policy` contient `connect-src 'self'` : le navigateur refuse lui-même tout envoi vers une autre adresse. Le test de bout en bout le vérifie.

## Lancer le projet

```bash
cd site
npm ci
npm run build && npx vite preview   # avec les en-têtes de sécurité, comme en ligne
npm test
```

Refaire le modèle et les mesures, avec Python :

```bash
pip install -r modele/requirements.txt
python modele/convertir.py                                  # télécharge, convertit et réduit le modèle
python modele/voix.py mesures/voix                          # fabrique les commandes de test
python modele/preparer_mesures.py mesures/voix mesures/lettres
cd site && npx tsx outils/mesurer.ts ../mesures/lettres     # les erreurs, une par une
```

La CI va jusqu'au bout : elle ouvre Chrome, fait entrer une voix par un faux micro et lit le ticket.

## Limites

- Aucune vraie commande n'a encore servi de test.
- Six plats, des nombres de 1 à 10, cinq précisions. Une phrase avec « non, plutôt » ou « enlève » n'est pas comprise.
- Une précision va toujours au dernier plat cité.
- Le premier chargement est lourd (84 Mo compressés). Ensuite, le navigateur garde le modèle.
- Aucune commande ne part vers un restaurant : c'est une démonstration.

## Sources et licences

- Modèle : [wolof-hubert-base-ctc-v2](https://huggingface.co/abdouaziz/wolof-hubert-base-ctc-v2) d'abdouaziz, AGPL 3.0, construit sur [Wolof-HuBERT-Base](https://huggingface.co/soynade-research/Wolof-HuBERT-Base) ([Sy et al., 2025](https://arxiv.org/abs/2509.15362)). Changements : conversion ONNX et poids à 4 bits.
- Voix des exemples : [speecht5_tts-wolof-v0.2](https://huggingface.co/bilalfaye/speecht5_tts-wolof-v0.2) de Bilal Faye, MIT.
- Voix de test, non redistribuées ici : [Urban Bus Wolof](https://huggingface.co/datasets/vonewman/urban-bus-wolof), [FLEURS](https://huggingface.co/datasets/google/fleurs) (CC BY 4.0), [Wolof Speech Demo](https://huggingface.co/datasets/westafricandata/wolof-speech-demo) (CC BY-NC 4.0).
- Photos des plats : générées par une IA.

Le code est sous licence [AGPL 3.0](LICENSE), comme le modèle.
