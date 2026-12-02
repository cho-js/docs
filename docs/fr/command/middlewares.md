---
description: "Appliquez @Middlewares à une commande, un contrôleur ou un module, suivez leur ordre d'exécution, et arrêtez ou modifiez une exécution avec un code de sortie."
---

# Envelopper l'invocation d'une commande

Utilisez un middleware de commande pour un comportement commun à plusieurs actions, comme la mesure du temps, la vérification d'un profil ou l'ouverture d'un contexte propre à l'opération. Chaque invocation reçoit une nouvelle table `state`, même lorsque l'application réutilise la même instance de contrôleur.

Un middleware est une fonction `(ctx, next)`. Il enveloppe le reste de la chaîne : les middlewares suivants, puis la commande.

```ts
import type { ChoCommandMiddlewareFn } from "@chojs/command";

const report: ChoCommandMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const code = await next();
  console.error(ctx.command, code, Math.round(performance.now() - start) + "ms");
  return code;
};
```

## L'appliquer {#apply-it}

Enregistrez ce fichier sous `middlewares.ts`, dans un projet où `@chojs/command` est installé ([Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) donne la commande d'installation). Le fichier applique `report` et quatre autres middlewares avec [`@Middlewares`](/api/command#symbol-Middlewares), sur un module, un contrôleur et deux méthodes.

<<< @/examples/command/middlewares.ts

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts label "The Odyssey"
```

```sh [Node.js]
npx tsx middlewares.ts label "The Odyssey"
```

```sh [Bun]
bun run middlewares.ts label "The Odyssey"
```

:::

```text
> module
> controller
> method
[classics] The Odyssey
< method 0
< controller 0
< module 0
```

Les lignes avec `>` et `<` sont sur stderr, et l'étiquette sur stdout. Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`, sans que Deno s'arrête pour demander l'autorisation.

## Choisir où il s'exécute {#choose-where-it-runs}

Attachez `@Middlewares(...)` à une commande pour une seule opération, à un contrôleur pour ses actions, ou au module déclarant pour ses contrôleurs. L'ordre à l'entrée est module, contrôleur, méthode, commande, et plusieurs middlewares dans un même décorateur s'exécutent dans l'ordre où ils sont écrits. Après `await next()`, les middlewares reprennent dans l'ordre inverse, comme le montre la trace ci-dessus.

Les middlewares appartiennent à leurs commandes. `list` est dans le même contrôleur et a son propre middleware de méthode, `report` :

```console
$ deno run --allow-env middlewares.ts list
> module
> controller
The Odyssey
list 0 0ms
< controller 0
< module 0
```

Le temps varie d'une exécution à l'autre. Les middlewares de `label` ne se sont pas exécutés. Aucun middleware ne s'exécute non plus pour `--help`, `--version` ou une action inconnue : l'application y répond elle-même, avant le pipeline.

## Terminer une exécution, ou changer son code de sortie {#end-a-run-or-change-its-exit-code}

Ce qu'un middleware renvoie décide de l'exécution :

| Le middleware | Effet |
| --- | --- |
| Renvoie un entier non négatif sans appeler `next()` | La commande ne s'exécute pas. L'entier est le code de sortie |
| Appelle `next()` et ne renvoie rien | Le code de sortie du reste de la chaîne est transmis. `await next();` seul suffit |
| Appelle `next()` et renvoie un entier non négatif | L'entier remplace le code de sortie |

`requireTitle` est le premier cas. Il affiche un diagnostic et renvoie `2` avant que la commande ne s'exécute. Les middlewares externes reprennent tout de même, avec ce code :

```console
$ deno run --allow-env middlewares.ts label
> module
> controller
> method
label: supply a title
< method 2
< controller 2
< module 2
$ echo $?
2
```

`strict` est le troisième cas. `label` réussit et laisse un avertissement dans `ctx.state` pour un titre de plus de 20 caractères, et `strict` transforme ce succès en `4` :

```console
$ deno run --allow-env middlewares.ts label "The Left Hand of Darkness"
> module
> controller
> method
[classics] The Left Hand of Darkness
< method 4
< controller 4
< module 4
```

Tout autre usage de `next()` ou de la valeur de retour fait échouer l'exécution. L'erreur va au gestionnaire d'erreurs de la commande, ou est affichée sous la forme `Error: <message>` avec le statut `1` :

| Le middleware | Code | Message |
| --- | --- | --- |
| Appelle `next()` deux fois | `CHO_CORE_NEXT_CALLED_TWICE` | `middleware <name>: next() called more than once` |
| Ne renvoie rien sans appeler `next()` | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` | `middleware <name> returned no exit code: return an exit code or call next()` |
| Renvoie quelque chose qui n'est pas un code de sortie | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` | `middleware <name> must return an exit code or nothing, got <typeof>` |

## Injecter une dépendance {#inject-a-dependency}

Utilisez une classe injectable dotée d'une méthode `handle(ctx, next)` lorsque la vérification a besoin d'une configuration ou d'un service. `FindShelf` ci-dessus dépend de `Shelves`. Enregistrez la classe comme fournisseur visible dans le module qui déclare le contrôleur, et passez la classe à `@Middlewares`. Le pipeline la crée la première fois qu'une commande à laquelle elle s'applique s'exécute, et la conserve. L'affichage de l'aide et de la version contourne entièrement le pipeline : il ne crée donc rien.

Une classe que le module ne peut pas injecter est une erreur de câblage, signalée par `ChoCommand.create` et non par la première exécution : `CHO_COMMAND_NOT_VISIBLE` lorsqu'aucun fournisseur ni import ne la fournit, `CHO_COMMAND_AMBIGUOUS_CLASS` lorsque deux imports l'exportent, et `CHO_CORE_INVALID_MIDDLEWARE` pour une classe sans méthode `handle`.

Pour les exceptions dans un middleware, voir [Signaler les échecs et les codes de sortie](/fr/command/errors). Une erreur levée par un middleware va au même `@Catch` ou `onError` qu'une erreur de sa commande.

## Essayez : garder l'état d'une exécution local {#try-it-keep-one-run-s-state-local}

`ctx.state` appartient à une exécution, et un contrôleur à l'application. Le test ci-dessous exécute une commande deux fois dans une même application. Le middleware compte ses passages dans l'état, et le contrôleur compte ses exécutions dans un champ. Enregistrez ce fichier sous `state_test.ts` :

<<< @/examples/command/state_test.ts

::: code-group

```sh [Deno]
deno test state_test.ts
```

```sh [Node.js]
npx tsx --test state_test.ts
```

```sh [Bun]
bun test state_test.ts
```

:::

Le test réussit : la deuxième exécution renvoie `21`, et non `22`. Le contrôleur s'est souvenu de la première exécution, pas l'état. Mettez ce qui appartient à une exécution dans `ctx.state`, et ce qui appartient à l'application dans un fournisseur.
