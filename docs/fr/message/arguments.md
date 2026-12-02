---
description: "Déclarez ce qu'un gestionnaire de messages reçoit avec @Args, validez-le avec un schéma et décidez de l'effet d'un message invalide."
---

# Lire et valider les arguments d'un message

Utilisez [`@Args`](/api/message#symbol-Args) quand un gestionnaire a besoin de champs précis de la livraison. Pour un avis d'envoi, le corps peut contenir l'ISBN, la clé peut identifier l'exemplaire et un en-tête peut nommer la succursale. L'abonné suivant supprime les espaces autour de l'ISBN et rejette un envoi invalide avant que la méthode d'inventaire s'exécute.

Enregistrez le fichier sous `arguments.ts` dans un projet avec `@chojs/message`, comme celui du [démarrage rapide](/fr/message/quick-start). Il est complet : il déclare l'abonné et lui livre deux envois.

<<< @/examples/message/arguments.ts

1. `Value("isbn", isbn)` sélectionne une propriété JSON. Le premier `isbn` est le nom du champ, et le second est l'analyseur qui supprime les espaces autour d'une chaîne valide.
2. `Key()` et `Header("branch")` remplissent les deuxième et troisième paramètres. L'un comme l'autre peut donner `undefined` si le producteur l'a omis.
3. `@Middlewares(validate())` active l'analyseur sur ce contrôleur. L'ISBN numérique du deuxième appel échoue avant l'exécution de `receive`.
4. `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` vérifie la raison de ce rejet. Les autres échecs se propagent à l'appelant.

::: code-group

```sh [Deno]
deno run --allow-env arguments.ts
```

```sh [Node.js]
npx tsx arguments.ts
```

```sh [Bun]
bun run arguments.ts
```

:::

La livraison valide affiche la première ligne, et la deuxième livraison affiche le code de son rejet. Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission.

```text
9780140268867 copy-17 central
CHO_MESSAGE_INVALID_MESSAGE
```

| Lecteur de `@chojs/message` | Valeur passée à la méthode |
| --- | --- |
| `Value()` ou `Value("isbn")` | Le corps JSON décodé ou une de ses propriétés. Un corps vide donne `undefined` |
| `Key()` | La clé sous forme de chaîne, ou `undefined` |
| `Header()` ou `Header("branch")` | Tous les en-têtes ou l'en-tête portant exactement ce nom. Un en-tête nommé absent donne `undefined` |
| Un lecteur personnalisé tel que `ctx => ctx.text()` | La valeur renvoyée, attendue si elle est asynchrone. Utilisez `ctx.value` pour les données binaires |

Listez les lecteurs dans l'ordre des paramètres. La méthode peut aussi prendre [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) en dernier paramètre. Un abonnement à un topic donné sous forme de chaîne, sans `@Args`, ne reçoit que le contexte. Les lecteurs s'exécutent après les middlewares, juste avant la méthode. Le compilateur vérifie chaque paramètre par rapport à son lecteur : une méthode qui attend un autre type ou un autre ordre ne compile pas.

## Écrire son propre lecteur {#write-a-reader-of-your-own}

Un lecteur est n'importe quelle fonction du contexte. Dans `arguments.ts`, importez le type `ChoMessageContext` depuis `@chojs/message`, déclarez `Branch` au-dessus du contrôleur et utilisez-le à la place de `Header("branch")`. Le troisième paramètre devient un simple `string`.

```ts
const Branch = (ctx: ChoMessageContext) => ctx.headers.branch ?? "central";

// in Inventory:
@Args(Value("isbn", isbn), Key(), Branch)
receive(isbn: string, copy: string | undefined, branch: string) {
  console.log(isbn, copy, branch);
}
```

La sortie de l'exécution reste la même, et une livraison sans en-tête `branch` affiche maintenant `central` là où elle affichait `undefined`. Un lecteur personnalisé ne prend pas de validateur et n'est pas décrit dans un [document AsyncAPI](/fr/message/asyncapi). C'est le moyen de passer ce qu'un middleware a stocké dans `ctx.state`.

## Décider de l'effet d'une entrée invalide {#decide-what-invalid-input-does}

Utilisez un [validateur Standard Schema ou fondé sur parse](/fr/guide/standard-schema). Le hook d'entrée invalide reçoit des problèmes normalisés. Une exception levée par une fonction de validation Standard Schema suit la politique normale d'erreurs de livraison.

Passez un validateur en dernier argument d'un lecteur intégré. Il peut analyser, transformer ou vérifier la valeur de façon asynchrone. [`validate()`](/api/message#symbol-validate) active les validateurs sur la méthode, le contrôleur ou le module fonctionnel qui les déclare. Quand plusieurs s'appliquent, le plus proche fournit la politique.

Avec `validate()` sur la route, un champ invalide ou un JSON mal formé lu par [`Value`](/api/message#symbol-Value) fait échouer la livraison avec [`CHO_MESSAGE_INVALID_MESSAGE`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE). Le [`@Catch`](/api/message#symbol-Catch) sélectionné peut traiter l'erreur. Si l'échec persiste, Kafka et JetStream sautent les nouvelles tentatives ordinaires et appliquent leur politique de dead letter. Une requête Core NATS reçoit par défaut une réplique de service `400 Bad Request`.

Sans `validate()` sur la route, rien de cela ne s'applique. Les validateurs ne sont pas exécutés et le gestionnaire reçoit les résultats bruts des lecteurs. Un JSON mal formé est alors la simple `SyntaxError` de `JSON.parse`, qu'un broker retente comme tout autre échec. Le journal de débogage `cho:message` nomme, à la création de l'application, chaque gestionnaire qui a un validateur sans `validate()`.

Pour ignorer délibérément un événement mal formé, fournissez une fonction `onInvalid` au middleware de validation. Dans `arguments.ts`, elle remplace `validate()` dans `@Middlewares(...)`.

```ts
validate({
  onInvalid: ({ source, key, issues }, ctx) => {
    console.warn(ctx.topic, source, key, issues);
    return true;
  },
});
```

Renvoyer `true` règle la livraison sans réplique. Renvoyer `false` ou `undefined` conserve l'échec. Toute autre valeur encodable fournit une réplique de repli. [Décider si une livraison en échec est réglée](/fr/message/error-handling) présente les trois mêmes issues pour `@Catch`.

## Essayez : supprimer la validation {#try-it-remove-the-validation}

Supprimez la ligne `@Middlewares(validate())` de `arguments.ts` et relancez-le. Les deux livraisons atteignent maintenant `receive` avec ce que le producteur a envoyé : l'ISBN garde ses espaces, le nombre `17` arrive là où la méthode déclare un `string`, et aucune livraison n'est rejetée.

```text
 9780140268867  copy-17 central
17 undefined undefined
```

Les types des paramètres viennent toujours des validateurs ; ils ne sont donc vrais que pour un gestionnaire couvert par `validate()`.
