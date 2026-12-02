---
description: "Valider et convertir les entrées HTTP et de messages avec un validateur Standard Schema comme Zod ; chō distingue une entrée invalide d'une panne."
---

# Utiliser un seul schéma à la frontière de l'application

Web et Message acceptent les validateurs Standard Schema V1, dont les versions compatibles de Zod, Valibot et ArkType. Un schéma peut valider, transformer, ou faire les deux. chō accepte aussi les objets existants dotés d'une méthode `parse(value)` synchrone ou asynchrone. Quand un validateur fournit les deux interfaces, chō choisit `~standard.validate`.

## Convertir une query string avant l'exécution du gestionnaire {#convert-a-query-string-before-the-handler-runs}

Cet exemple utilise Zod 4. chō ne dépend d'aucune bibliothèque de schémas : installez-la donc à côté de `@chojs/web` :

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

Le client envoie des chiffres dans une query string et le gestionnaire reçoit un nombre. Enregistrez ce code sous le nom `books.ts` :

```ts
import { z } from "zod";
import {
  Args, type ChoInput, type ChoOutput, ChoWeb, Controller, Get, Middlewares, Module, Query, validate,
} from "@chojs/web";

const Page = z.string().regex(/^[1-9]\d*$/).transform(Number);
type PageText = ChoInput<typeof Page>;    // string
type PageNumber = ChoOutput<typeof Page>; // number

@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Get("")
  @Args(Query("page", Page))
  list(page: PageNumber) { return { page }; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const page of ["2", "zero"] satisfies PageText[]) {
    const response = await app.handler(new Request("http://library/books?page=" + page));
    console.log(response.status, await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env books.ts
```

```sh [Node.js]
npx tsx books.ts
```

```sh [Bun]
bun run books.ts
```

:::

```text
200 {"page":2}
400 {"error":"Invalid request","source":"query","key":"page","issues":[{"message":"Invalid string: must match pattern /^[1-9]\\d*$/"}]}
```

Avec `?page=2`, le gestionnaire reçoit le nombre `2`. Avec `?page=zero`, le lecteur signale un problème sur la query et la politique de validation par défaut renvoie HTTP 400. Le texte du problème est celui de Zod. Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande la permission.

Placez `validate()` sur la méthode, sur le contrôleur ou sur le module qui déclare le contrôleur. Sans lui, le lecteur fournit sa valeur brute. La même règle s'applique aux lecteurs d'arguments de messages. [Valider et transformer les entrées](/fr/web/validation) · [Lire et valider les arguments d'un message](/fr/message/arguments)

## Distinguer une entrée invalide d'une panne du validateur {#separate-invalid-input-from-a-validator-failure}

| Ce que fait le validateur | Ce que fait chō |
| --- | --- |
| Standard Schema renvoie `{ value }` | Transmet la valeur transformée en aval |
| Standard Schema renvoie `{ issues }` | Normalise chaque problème en un message et un chemin facultatif, puis invoque la politique d'entrée invalide |
| Standard Schema lève une exception ou sa promesse est rejetée | Propage l'exception par la gestion d'erreurs ordinaire. Une indisponibilité d'une dépendance à l'intérieur d'un validateur peut donc être traitée comme une panne de service |
| Une ancienne méthode `parse` lève une exception | Traite l'entrée comme invalide, normalise les problèmes et rend l'exception d'origine disponible dans `invalid.error` |

Dans `onInvalid`, lisez `issues` quel que soit le validateur. Les chemins utilisent des noms de champs sous forme de chaînes et des index de tableau numériques, par exemple `["items", 0, "isbn"]`. Un problème à la racine peut omettre le chemin. Utilisez le champ facultatif `error` pour le diagnostic quand l'analyse a réellement levé une exception. Gardez les exceptions brutes hors des réponses publiques.

## Nommer les types d'un validateur {#name-the-types-of-a-validator}

Typez vos propres fonctions utilitaires avec `ChoValidator<T>`, exporté par `@chojs/web` et `@chojs/message`. Utilisez `ChoParseValidator<T>` quand votre code a spécifiquement besoin d'invoquer `parse`. Les objets fondés sur `parse` n'ont pas besoin d'enveloppe. Les types du protocole placent l'entrée en premier (`StandardSchemaV1<Input, Output>`), tandis que le type de commodité place la sortie en premier (`ChoValidator<Output, Input>`). [Notes de mise à niveau](/fr/guide/upgrade-notes) liste les noms de types que ceux-ci ont remplacés.

Pour les contrats, le client envoie l'entrée du schéma de requête et reçoit la sortie du schéma de réplique. Activez la validation sur l'abonné pour livrer à sa méthode des requêtes transformées. Pour OpenAPI, un validateur peut aussi implémenter la conversion Standard JSON Schema, ou bien l'application peut fournir un convertisseur. La validation à l'exécution et la génération de documents utilisent des hooks distincts. [Exemple de contrat](/fr/message/contracts#use-different-types-on-the-wire-and-in-the-handler) · [Publier un document OpenAPI](/fr/web/openapi) · [Types de validateur partagés](/api/core#symbol-ChoValidator)
