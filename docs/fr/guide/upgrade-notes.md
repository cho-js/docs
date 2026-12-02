---
description: "Ce qui a changé entre chō 3.4 et 3.9 et qu'un projet figé sur une version 3.x antérieure doit savoir avant de suivre ce site."
---

# Notes de mise à niveau

Ce site décrit chō 3.9. Les paquets du framework partagent un même numéro de version, et `cho --version` affiche la version de la CLI. Un projet figé sur une version 3.x antérieure diffère des pages aux endroits ci-dessous. Chaque ligne nomme la version qui a introduit ce que les pages utilisent.

| Depuis | Ce que les pages utilisent | Dans un projet antérieur |
| --- | --- | --- |
| 3.9.0 | Les [documents AsyncAPI](/fr/message/asyncapi) de `@chojs/asyncapi` | Non disponible. |
| 3.8.0 | `env`, `envBool`, `envNum`, `setEnv` et `engine` exportés par `@chojs/web`, `@chojs/command` et `@chojs/message` ([Lire la configuration sur tous les runtimes](/fr/guide/environment)) | En 3.7.1, importez `engine`, `env`, `env_bool`, `env_num` et `set_env` depuis `@chojs/core/utils`. |
| 3.8.0 | `cho add`, `cho serve` et `cho generate` | La CLI 3.7 n'a que `cho new`. |
| 3.6.0 | Les [validateurs Standard Schema](/fr/guide/standard-schema), la [configuration de module](/fr/di/configured-modules) et les [WebSockets](/fr/web/websockets) | Non disponible. |
| 3.5.0 | [`HttpError`](/fr/web/error-handling) et les codes d'erreur de [`ChoError`](/fr/reference/errors) | Non disponible en 3.4.0. |

## Types de validateur antérieurs à 3.6.0 {#validator-types-from-before-3-6-0}

Remplacez les imports de `ChoWebValidator<T>` et de `ChoMessageValidator<T>` par `ChoValidator<T>` depuis `@chojs/web` ou `@chojs/message`. Utilisez `ChoParseValidator<T>` quand votre propre code a spécifiquement besoin d'invoquer `parse`. Les objets existants fondés sur `parse` n'ont pas besoin d'enveloppe : un objet doté d'une méthode `parse(value)` reste un validateur.

## Espaces de travail créés par la CLI 3.7 {#workspaces-created-by-the-3-7-cli}

- **Un espace de travail Deno** créé par `cho new` 3.7 a un `deno.json` à la racine et pas de `package.json`. `cho serve` exécute toujours ses applications. `cho add` le refuse avec un message qui le dit : l'espace de travail actuel est décrit par un `package.json` nommé, à la racine, avec `workspaces`, que Deno, Node.js et Bun lisent tous. Ajoutez ce fichier avant d'utiliser `cho add`.
- **Un espace de travail Node.js ou Bun** créé par la 3.7 fonctionne tel quel. Sa liste `workspaces` ne contient que `apps/*`, et `cho add` ajoute `libs/*` la première fois qu'une bibliothèque est ajoutée.
- **Une entrée de projet sans `type`** dans `cho.json` est une application. Rien n'a besoin de changer.
