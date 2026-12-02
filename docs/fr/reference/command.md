---
description: "Un résumé en un écran de l'API de @chojs/command, avec un lien vers la page du guide et l'entrée d'API de chaque partie."
---

# Référence de l'API de commande

Un résumé en un écran de `@chojs/command`. Chaque ligne nomme ce qui existe et renvoie à la page qui l'explique. Le paquet a un seul point d'entrée, et tout ce qui suit s'importe depuis celui-ci. Les signatures, les options et les types sont sur la page d'API [`@chojs/command`](/api/command).

## Application {#application}

| API | Ce qu'elle fait | En savoir plus |
| --- | --- | --- |
| [`ChoCommand.create(Root, options?)`](/api/command#symbol-ChoCommand) | Valide le graphe de modules et renvoie l'application. Elle est synchrone. [Options](/api/command#symbol-ChoCommandOptions) : `name` (par défaut `"chojs"`), `version`, `parseOptions`, `overrides`, `onError` | [Embarquer ou lancer une application de commandes](/fr/command/application) |
| `await app.run(argv)` | Exécute une ligne de commande et se résout avec le code de sortie. Donnez-lui les mots qui suivent l'exécutable et le script. Elle ne termine jamais le processus | [Choisir une organisation des commandes](/fr/command/commands) |
| `await app.close()`, `app[Symbol.asyncDispose]()` | Libère ce que les commandes ont créé | [Embarquer ou lancer une application de commandes](/fr/command/application) |

L'application répond elle-même à `--help` et à `--version`.

## Déclarations {#declarations}

| API | Déclare | En savoir plus |
| --- | --- | --- |
| [`@Main(flags?)`](/api/command#symbol-Main) | L'unique commande implicite d'une application | [Choisir une organisation des commandes](/fr/command/commands) |
| [`@Action(name, flags?)`](/api/command#symbol-Action) | Une commande nommée. Un nom est unique, ne contient pas d'espace et ne commence pas par `-` | [Choisir une organisation des commandes](/fr/command/commands) |
| [`@Help(text)`](/api/command#symbol-Help) | L'aide d'un contrôleur ou d'une méthode. La première ligne en est le résumé | [Écrire une aide fidèle au CLI](/fr/command/help) |
| [`@Middlewares(...items)`](/api/command#symbol-Middlewares) | Les middlewares d'un module, d'un contrôleur ou d'une méthode | [Envelopper l'invocation d'une commande](/fr/command/middlewares) |
| [`@Catch(handler)`](/api/command#symbol-Catch) | Le gestionnaire d'erreurs d'un module, d'un contrôleur ou d'une méthode | [Signaler les échecs et les codes de sortie](/fr/command/errors) |
| [`@Module`](/api/command#symbol-Module), [`@Controller`](/api/command#symbol-Controller), [`@Injectable`](/api/core#symbol-Injectable), [`token`](/api/core#symbol-token), [`provider`](/api/core#symbol-provider), [`configure`](/api/core#symbol-configure) | Les modules, les contrôleurs, les fournisseurs et les modules configurés | [Injecter un service dans un contrôleur](/fr/di/overview) · [Configurer un module de bibliothèque pour une application](/fr/di/configured-modules) |

## Flags et contexte {#flags-and-context}

| API | Ce qu'elle contient | En savoir plus |
| --- | --- | --- |
| [`CommandFlags`](/api/command#symbol-CommandFlags) | Les flags d'une commande : `boolean`, `string`, `collect`, `negatable`, `alias`, `default` et [`describe`](/api/command#symbol-CommandFlags), le texte d'aide de chaque flag | [Analyser les flags et les arguments positionnels](/fr/command/flags) |
| [`ParserOptions`](/api/command#symbol-ParserOptions) | Les flags de toute l'application, donnés dans `parseOptions`, avec des réglages de l'analyseur tels que `stopEarly` et `"--"` | [Analyser les flags et les arguments positionnels](/fr/command/flags) |
| [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) | `args` (un [`ChoArgs`](/api/command#symbol-ChoArgs) : `_` pour les mots positionnels, et un champ pour chaque flag), `argv`, `command` (`"main"` ou le nom de l'action), `state` (une `Map` pour une exécution) | [Choisir une organisation des commandes](/fr/command/commands) |
| [`ChoCommandMiddlewareFn`](/api/command#symbol-ChoCommandMiddlewareFn), [`ChoCommandMiddleware`](/api/command#symbol-ChoCommandMiddleware), [`ChoCommandNext`](/api/command#symbol-ChoCommandNext) | Une fonction middleware, une fonction ou une classe avec `handle`, et l'appel vers l'aval | [Envelopper l'invocation d'une commande](/fr/command/middlewares) |
| [`ChoCommandErrorHandlerFn`](/api/command#symbol-ChoCommandErrorHandlerFn), [`ChoCommandErrorHandler`](/api/command#symbol-ChoCommandErrorHandler) | Une fonction gestionnaire d'erreurs, et une fonction ou une classe avec `handle` | [Signaler les échecs et les codes de sortie](/fr/command/errors) |

## Erreurs et environnement {#errors-and-environment}

| API | Ce que c'est | En savoir plus |
| --- | --- | --- |
| [`ChoError`](/api/core#symbol-ChoError), [`isChoError`](/api/core#symbol-isChoError) | L'erreur du framework, et la garde qui reconnaît son code | [Codes d'erreur](/fr/reference/error-codes#match-a-code) |
| [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode), [`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode) | Les codes de ce paquet et du cœur | [Codes d'erreur](/fr/reference/error-codes#chojs-command) |
| [`env`](/api/command#symbol-env), [`envNum`](/api/command#symbol-envNum), [`envBool`](/api/command#symbol-envBool), [`setEnv`](/api/command#symbol-setEnv), [`engine`](/api/command#symbol-engine) | Les variables d'environnement et le nom du runtime, identiques sur tous les runtimes | [Lire la configuration sur tous les runtimes](/fr/guide/environment) |

## Codes de sortie {#exit-codes}

`run` se résout avec `0` pour une commande qui réussit, avec `1` pour une commande qui échoue et pour une action inconnue, et avec `2` quand le gestionnaire d'erreurs échoue lui aussi. Une commande, un middleware ou un gestionnaire d'erreurs choisit un autre code en renvoyant un entier non négatif, plafonné à `255`. Le tableau complet se trouve dans [Signaler les échecs et les codes de sortie](/fr/command/errors).

Pour poser des questions dans un terminal, voir [Poser des questions dans un terminal](/fr/command/prompts) et `@chojs/prompt`.
