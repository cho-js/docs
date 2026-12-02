---
description: "Activez les contextes de débogage de chō avec CHO_DEBUGLOG pour tracer le routage, l'injection de dépendances, les commandes et la livraison des messages."
---

# Tracer le routage, l'injection et la livraison

Sélectionnez un contexte de débogage avant de créer l'application. chō écrit ses diagnostics sur stderr, ce qui laisse le stdout d'une commande libre pour sa propre sortie.

| Contexte | Utilisez-le pour inspecter |
| --- | --- |
| `cho:di` | Les portées des modules, les résolutions, la création des fournisseurs et les échecs |
| `cho:web` | Les paires méthode/chemin enregistrées, les erreurs de démarrage et les exceptions des routes |
| `cho:openapi` | Les validateurs que le document OpenAPI décrit sans schéma, et l'erreur d'un convertisseur qui a échoué |
| `cho:asyncapi` | Les validateurs que le document AsyncAPI décrit sans schéma, et l'erreur d'un convertisseur qui a échoué |
| `cho:command` | Les actions découvertes, les arguments de chaque exécution, la commande sélectionnée, sa durée et son statut de sortie |
| `cho:message` | Les topics complets, la création du graphe, les validateurs sur des routes sans `validate()` et les échecs de livraison |
| `cho:kafka` | L'abonnement, les nouvelles tentatives, le traitement des dead letters, les échecs de commit et l'arrêt |
| `cho:nats` | Les abonnements core, les consommateurs durables de flux, les nouvelles tentatives, la livraison en dead letter et l'arrêt |

`CHO_DEBUGLOG` prend un nom ou plusieurs, séparés par des virgules. Un nom qui se termine par `*` sélectionne tous les contextes qui commencent par lui ; `CHO_DEBUGLOG='cho:*'` les sélectionne donc tous. `CHO_DEBUG=1` active aussi tous les contextes.

## Tracer une application HTTP {#trace-an-http-application}

Dans le dossier du démarrage rapide HTTP, [Servir un livre en JSON](/fr/web/quick-start), exécutez son `main.ts` avec deux contextes. Les commandes sont écrites pour un shell POSIX.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web,cho:di deno run --allow-env --allow-net main.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web,cho:di npx tsx main.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web,cho:di bun run main.ts
```

:::

La trace montre le graphe de modules, les instances qui ont été créées, et la route avec son gestionnaire. La dernière ligne est le stdout de `main.ts`. Les heures diffèrent à chaque exécution.

```text
15:58:56.238 cho:di module Library: 2 declarations
15:58:56.239 cho:di graph of Library built: 1 modules +1ms
15:58:56.239 cho:di created Books in module Library +0ms
15:58:56.239 cho:di created Library in module Library +0ms
15:58:56.240 cho:di module Library initialized +0ms
15:58:56.240 cho:di resolve Books in module Library
15:58:56.240 cho:web GET /api/books/:id -> Books.find
15:58:56.241 cho:web application Library created +3ms
Library listening on http://127.0.0.1:3000
```

Sur Deno, chō a besoin de la permission de lire `CHO_DEBUG` et `CHO_DEBUGLOG`. Il lit les deux à la création d'une application, que vous les ayez définies ou non. `--allow-env` autorise toutes les variables. Le flag le plus restreint qui ne s'arrête pas sur une demande de permission est `--allow-env=CHO_DEBUG,CHO_DEBUGLOG` : avec `CHO_DEBUGLOG` seul, Deno demande encore `CHO_DEBUG`.

Sur un hébergeur qui fournit directement des bindings d'environnement, appelez [`setEnv(bindings)`](/fr/guide/environment) depuis le paquet de votre application avant de créer l'application. La source d'environnement vaut pour tout le processus, et un logger lit le réglage au moment où il est construit.

## Tracer une commande {#trace-a-command}

Dans le dossier du démarrage rapide des commandes, [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start), exécutez son `cli.ts` avec `cho:command`.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:command deno run --allow-env cli.ts label "The Odyssey" -s classics
```

```sh [Node.js]
CHO_DEBUGLOG=cho:command npx tsx cli.ts label "The Odyssey" -s classics
```

```sh [Bun]
CHO_DEBUGLOG=cho:command bun run cli.ts label "The Odyssey" -s classics
```

:::

```text
15:59:08.461 cho:command actions mode: label (Catalog.label)
15:59:08.462 cho:command run [ "label", "The Odyssey", "-s", "classics" ]
[classics] The Odyssey
15:59:08.462 cho:command label (Catalog.label) exited 0 +0ms
```

La première ligne liste les actions que l'application a trouvées. La deuxième montre les mots que `run` a reçus, et la dernière nomme la méthode sélectionnée et son statut de sortie. Seul `[classics] The Odyssey` est sur stdout : ajoutez `2>/dev/null` à la commande pour voir la sortie seule. Exécutez `label` sans titre, et la dernière ligne se termine par `exited 2`.

## Utiliser la trace pour isoler un échec {#use-the-trace-to-isolate-a-failure}

1. **Une méthode HTTP ne s'exécute jamais.** Trouvez sa méthode et son chemin complets dans `cho:web`. Comparez le verbe, le préfixe de l'application et l'ordre des routes littérales et des routes à paramètres. Pour un chemin sans correspondance, l'adaptateur répond avant les middlewares de route.
2. **Une dépendance ne peut pas être créée.** Trouvez le premier échec dans `cho:di`. Le module nommé est celui où la dépendance doit être visible. Inspectez la `cause` de l'erreur d'origine si une fabrique a échoué.
3. **Un message Kafka apparaît deux fois.** Inspectez `cho:message` pour les échecs de gestionnaire et `cho:kafka` pour les nouvelles tentatives ou les erreurs de commit. Un gestionnaire qui réussit peut encore précéder un commit d'offset qui échoue.
4. **Une CLI renvoie un statut surprenant.** Vérifiez quelle action `cho:command` a sélectionnée. Comparez ensuite les valeurs renvoyées par la commande, les middlewares et le gestionnaire d'erreurs avec le tableau des codes de sortie dans [Signaler les échecs et les codes de sortie](/fr/command/errors).

Pour les échecs regroupés par code et par symptôme, voir [Diagnostiquer l'échec d'une application](/fr/reference/errors).
