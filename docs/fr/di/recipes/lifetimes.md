---
description: "Recettes pour un service partagé, un nouvel objet à chaque appel et un objet par requête HTTP, avec une vérification qui s'exécute sur trois runtimes."
---

# Partager une instance ou en créer une par opération

Chaque injecteur met en cache une valeur par déclaration de fournisseur. Pour partager un objet, enregistrez sa classe ou une fabrique qui renvoie l'objet. Pour créer un objet par opération, enregistrez une fabrique qui renvoie une fonction de création.

| Durée de vie souhaitée | Ce qu'il faut enregistrer | Où l'objet est créé |
| --- | --- | --- |
| Service partagé (singleton) | La classe du service ou une fabrique qui renvoie son instance | Une fois, lorsque chō résout la déclaration |
| Nouveau à la demande (transient) | Une fonction qui construit l'objet | Chaque fois que le consommateur appelle la fonction injectée |
| Partagé au sein d'une requête HTTP | Le même créateur, plus un middleware de route | Une fois, dans le middleware, pour la requête correspondante |

## Partager un service entre plusieurs fonctionnalités {#share-one-service-across-features}

Enregistrez le service dans un seul module propriétaire, exportez son jeton et importez ce module partout où il est nécessaire. Les consommateurs partagent l'instance mise en cache de la déclaration propriétaire. Déclarer de nouveau la classe dans un second module crée une autre instance. [Partager des fournisseurs entre modules](/fr/di/modules) montre l'enregistrement complet.

## Créer un nouvel objet à la demande {#create-a-fresh-object-on-demand}

Le jeton `NEW_SLIP` identifie une fonction qui crée un bordereau de prêt. Un consommateur reçoit la fonction une fois et l'appelle au début de chaque transaction.

<<< @/examples/di/slips.ts#creator

La fonction externe s'exécute une fois pour la déclaration du fournisseur. La fonction interne s'exécute chaque fois qu'un consommateur appelle `newSlip()`. Deux appels produisent deux bordereaux différents, même dans la même requête. Pour les objets qui détiennent des ressources, l'appelant doit aussi prévoir le nettoyage. chō suit le résultat du fournisseur, qui est ici la fonction de création.

## Partager l'objet pendant une requête HTTP {#share-the-object-for-one-http-request}

Appelez le créateur dans un middleware et stockez le bordereau dans `ctx.state`. Le contrôleur lit ce même bordereau. Le corps et l'en-tête `X-Slip-Id` concordent, y compris lorsque des requêtes se chevauchent.

<<< @/examples/di/slips.ts#request

Enregistrez `slipProvider` et `OpenSlip` sous `providers`, et `Checkout` sous `controllers`. Le `Symbol` identifie l'entrée dans la table d'état de la requête. `NEW_SLIP` est le jeton d'injection du créateur partagé. Pour un consommateur de messages, appliquez le même modèle au contexte de livraison afin de partager une valeur pendant une livraison. [Lire et traiter une livraison](/fr/message/handlers)

::: details app.ts complet
<<< @/examples/di/slips.ts
:::

Pour l'essayer, enregistrez l'exemple complet sous le nom `app.ts` dans un [projet où `@chojs/web` est installé](/fr/guide/getting-started). Enregistrez le fichier suivant à côté, sous le nom `check.ts`.

```ts
import assert from "node:assert/strict";
import { createApp } from "./app.ts";

const app = await createApp();
try {
  async function readSlip() {
    const response = await app.handler(new Request("http://library.test/slip"));
    assert.equal(response.status, 200);
    const { id } = await response.json();
    assert.equal(id, response.headers.get("X-Slip-Id"));
    return id;
  }
  const [first, second] = await Promise.all([readSlip(), readSlip()]);
  assert.notEqual(first, second);
  console.log("two requests, two slips");
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

Il affiche `two requests, two slips`. Les assertions n'affichent rien lorsqu'elles réussissent. Si l'une échoue, l'exécution se termine par une `AssertionError` avant cette ligne. Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande la permission.

Les deux requêtes se chevauchent, et chaque réponse porte l'identifiant de son propre bordereau à la fois dans le corps et dans l'en-tête. Le middleware a créé un bordereau par requête, et le contrôleur a lu ce même bordereau dans l'état de la requête.
