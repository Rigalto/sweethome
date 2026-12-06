# Perceptron

Classe `Perceptron` · groupe `simu-components` · source [`components/simu-components/simu-brain.mjs`](../../components/simu-components/simu-brain.mjs)

Un perceptron multicouche : des couches de neurones à sigmoïde, entièrement reliées, entraînées par rétropropagation
du gradient avec moment (comme le `NeuralNetwork` de brain.js, qu'il remplace).

```javascript
const net = new Perceptron([35, 5, 10], new Random(1))
net.train(samples, 1000, {errorThresh: 0.005})
net.likely(pixels) // l'indice du neurone de sortie le plus actif
```

## Méthodes

### run(input)

Les sorties du réseau pour une entrée.

| Paramètre | Type | Description |
| --- | --- | --- |
| `input` | number[] | Les valeurs de la couche d'entrée. |

**Renvoie** `number[]` Les valeurs de la couche de sortie, de 0 à 1.

### likely(input)

Le neurone de sortie le plus actif.

| Paramètre | Type | Description |
| --- | --- | --- |
| `input` | number[] | Les valeurs de la couche d'entrée. |

**Renvoie** `number` Son indice.

### train(samples, count, {learningRate = 0.3, momentum = 0.1, errorThresh = 0.005} = {})

Entraîne le réseau : au plus `count` passages sur tous les exemples, arrêtés dès que l'erreur (moyenne des
erreurs quadratiques des exemples, pendant le passage) est sous le seuil.

| Paramètre | Type | Description |
| --- | --- | --- |
| `samples` | {input: number[], output: number[]}[] | Les exemples. |
| `count` | number | Le nombre maximum de passages. |
| `options` | {learningRate: number, momentum: number, errorThresh: number} | Le taux d'apprentissage (0,3), le moment (0,1), le seuil d'erreur (0,005). |

**Renvoie** `{iterations: number, error: number}` Les passages faits et l'erreur du dernier.
