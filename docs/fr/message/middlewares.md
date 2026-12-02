---
description: "Envelopper les gestionnaires de messages avec des middlewares, ignorer une livraison volontairement, et voir pourquoi un middleware ne règle pas un échec."
---

# Envelopper le traitement des messages

Utilisez un middleware pour mesurer le temps de traitement, attacher des métadonnées de livraison ou filtrer les messages avant d'appeler le consommateur. Pour le message entrant, chō appelle les middlewares du module fonctionnel, du contrôleur et de la méthode, dans cet ordre, et pour chacun dans l'ordre de déclaration.

## Exécuter une fonction et une classe {#run-a-function-and-a-class}

Un middleware est une fonction `(ctx, next)`, ou une classe dotée d'une méthode `handle(ctx, next)`. Enregistrez ce fichier sous le nom `middlewares.ts` dans un projet qui a `@chojs/message`, comme celui du [démarrage rapide](/fr/message/quick-start). Il livre deux fois le même arrivage, puis un arrivage mal formé.

<<< @/examples/message/middlewares.ts

1. `audit` enveloppe le reste de la chaîne. `await next()` se résout quand le gestionnaire a terminé, et rejette avec son erreur.
2. `Once` est une classe. chō la crée par l'injecteur : elle est donc listée dans `providers` et nomme sa propre dépendance avec `@Injectable([Seen])`. Une seule instance sert toutes les livraisons, y compris les livraisons concurrentes. Gardez les données propres à une livraison dans `ctx.state`, une map nouvelle pour chaque livraison.
3. `@Middlewares(audit, Once)` applique les deux à chaque abonnement du contrôleur. Sur une méthode, le décorateur s'applique à ce seul abonnement.

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
received 9780140268867
handled books.received copy-17
handled books.received copy-17
failed books.received copy-18
rejected: Expected a string isbn
```

La deuxième livraison affiche `handled` et pas `received` : `Once` est revenu avant `next()`, donc le gestionnaire ne s'est pas exécuté et la livraison a tout de même été réglée comme traitée. Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission.

## Un middleware ne peut pas régler un échec {#a-middleware-cannot-settle-a-failure}

Les deux dernières lignes de la sortie illustrent la règle. `audit` a intercepté l'erreur du gestionnaire et est revenu normalement, et `app.handle` a rejeté malgré tout. Quand `next()` rejette, la livraison a échoué, même si un middleware intercepte l'erreur. Un middleware peut examiner l'erreur, la journaliser ou en lever une autre à sa place. Il ne peut pas faire de la livraison une livraison traitée.

Seul un gestionnaire d'erreurs règle une livraison en échec : [`@Catch`](/api/message#symbol-Catch) sur la méthode, le contrôleur ou le module fonctionnel, ou le `onError` de l'application, en renvoyant `true` ou une réplique. [Décider si une livraison en échec est réglée](/fr/message/error-handling) en donne les règles. Un bloc `finally` autour de `next()` s'exécute quand même pour une livraison en échec, ce qui en fait l'endroit où mesurer le temps et nettoyer.

## Filtrer délibérément {#filter-deliberately}

Un filtre revient avant `next()`. Déclarez-le à côté de `audit` et listez-le dans `@Middlewares(audit, currentEdition, Once)`.

```ts
const currentEdition: ChoMessageMiddlewareFn = async (ctx, next) => {
  if (ctx.headers.edition === "retired") return;
  await next();
};
```

Revenir avant `next()` saute le reste de la chaîne et **règle la livraison comme réussie**. Utilisez cela pour les enregistrements que vous voulez écarter : un adaptateur de broker les acquitte. Levez une erreur pour laisser une livraison en échec. Ce qu'un middleware renvoie est ignoré : renvoyer `false` ne demande donc pas de nouvelle tentative.

Appelez `next()` une fois au plus. Un second appel met la livraison en échec avec [`CHO_CORE_NEXT_CALLED_TWICE`](/fr/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE). Sa promesse se résout en `void` : un middleware ne voit pas la réplique de l'abonnement et ne peut pas la remplacer. Un middleware qui appelle `next()` laisse la réplique intacte. Ne pas l'appeler termine la livraison sans réplique.

## Partager des dépendances et un état {#share-dependencies-and-state}

Une classe de middleware est créée dans la portée du module fonctionnel qui l'utilise : elle doit donc y être un fournisseur visible. Une classe sans méthode `handle` arrête `ChoMessage.create` avec `CHO_CORE_INVALID_MIDDLEWARE`, et une classe dont une dépendance ne peut pas être résolue, avec `CHO_MESSAGE_CREATE_FAILED`.

Les lecteurs d'arguments et la validation s'exécutent après tous les middlewares, juste avant le gestionnaire. Un middleware qui saute le gestionnaire n'analyse donc jamais la valeur, et un `ctx.state` défini dans un middleware peut être lu par un [lecteur de votre cru](/fr/message/arguments#write-a-reader-of-your-own).
