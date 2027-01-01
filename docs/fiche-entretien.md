# Fiche d'entretien : Tanal

## L'idée en trois phrases

Tanal prend une commande de restaurant en wolof, à la voix, directement dans le navigateur. Les modèles de wolof se trompent souvent de lettres, alors je ne leur demande pas d'écrire : je cherche, parmi toutes les commandes possibles sur la carte, celle qui explique le mieux le son. Résultat sur 48 commandes de synthèse : 48 justes, contre 7 phrases sans faute pour le modèle seul.

## Les choix techniques

| Choix | Raison |
|---|---|
| Un modèle CTC (HuBERT) plutôt que Whisper | Il donne une probabilité par lettre à chaque instant. C'est ce qu'il faut pour comparer des commandes. Whisper écrit un texte d'un coup, et la version légère que j'ai essayée était moins bonne sur des phrases courtes. |
| Un décodeur guidé par la carte | Le problème est fermé : six plats, dix nombres, cinq précisions. Autant le dire à la machine. |
| Un mot « hors de la carte » | Sans lui, le décodeur verrait un plat dans n'importe quelle phrase. |
| Tout dans le navigateur | La voix est une donnée personnelle. Et un site statique est gratuit et ne s'endort pas. |
| Poids à 4 bits | 378 Mo, c'est trop pour une page web. À 90 Mo, je n'ai pas vu de perte sur la reconnaissance en liste fermée (199 sur 200 avant et après). |
| Demander au lieu de deviner | Une erreur acceptée en silence coûte plus cher qu'une question. |

## Cinq questions probables

**Comment marche ton décodeur ?**
Le modèle donne une grille : une ligne par instant de 20 ms, une colonne par lettre. Je construis un graphe de toutes les commandes : nombre, puis plat, puis précisions. L'algorithme de Viterbi avance instant par instant et garde, pour chaque position du graphe, le meilleur chemin pour y arriver. À la fin, je remonte le meilleur chemin. Entre les lettres, il y a un symbole vide : c'est le principe du CTC.

**48 sur 48, ce n'est pas trop beau ?**
Si, et je le dis sur le site. Ce sont deux voix de synthèse, nettes, et elles ont servi à régler deux paramètres. Ce chiffre montre que la méthode marche, pas qu'elle est prête. Il faut de vraies commandes, avec plusieurs voix et du bruit.

**Comment sais-tu qu'un mot est douteux ?**
Je prends le bout de son où il a été reconnu et je calcule deux écarts : avec le deuxième meilleur mot de la même famille, et avec ce que le modèle aurait écrit librement. Si l'un des deux est mauvais, je demande.

**Comment garantis-tu que la voix ne part pas ?**
Il n'y a pas de serveur de calcul. Et l'en-tête Content-Security-Policy interdit à la page de contacter une autre adresse. Un test automatique essaie d'envoyer une requête ailleurs et vérifie qu'elle est bloquée.

**Comment as-tu rendu l'appli rapide ?**
Trois choses. Le calcul est dans un fil à part, donc la page ne gèle jamais. Je relis la phrase pendant qu'on parle. Et quand la dernière lecture couvrait déjà toute la voix, je la réutilise : la réponse tombe dès la fin de la phrase.

## La ligne pour le CV

Tanal : commande vocale en wolof, 100 % dans le navigateur. Modèle HuBERT réduit de 378 à 90 Mo (4 bits, ONNX, WebAssembly), décodeur CTC guidé par la carte écrit en TypeScript (48 commandes de synthèse sur 48, contre 7 pour le modèle seul), test de bout en bout avec faux micro.
