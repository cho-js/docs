---
description: "Générez le squelette d'un contrôleur, d'un service ou d'un module avec cho generate, lisez ce que la commande affiche et enregistrez vous-même la classe."
---

# Générer un contrôleur, un service ou un module

Dans un [espace de travail créé par `cho new`](/fr/guide/create-workspace), utilisez `cho generate` pour générer le squelette d'un élément d'une application web, CLI ou de messages. Le type du projet détermine les décorateurs et les imports. La commande écrit de nouveaux fichiers et n'en modifie aucun : elle affiche ce qu'il faut ajouter à un module, et vous décidez à quel module appartient la nouvelle classe.

## Ajouter un point de terminaison HTTP au modèle de départ {#add-an-http-endpoint-to-the-starter}

Depuis un espace de travail contenant une application web nommée `api`, prévisualisez un contrôleur puis créez-le :

```console
$ cho generate controller books --project api --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  apps/api/books.ts
  create  apps/api/books_test.ts

$ cho generate controller books --project api --yes
Created apps/api/books.ts, apps/api/books_test.ts

Nothing uses it yet. Add it to a module, as the one of apps/api/app.ts:

  import { Books } from "./books.ts";

  @Module({ controllers: [Books] })

Its test runs with the tests of the project, in apps/api:

  deno test --allow-env
```

Le texte qui suit `Created` est la consigne. Il nomme le fichier de module du projet, l'import à y ajouter et l'option qui reçoit la classe. La dernière ligne est la commande de test pour le runtime de l'espace de travail : `npx tsx --test` sur Node.js, `bun test` sur Bun. Dans `apps/api/app.ts`, ajoutez l'import et ajoutez la classe à la fin de la liste de contrôleurs existante :

```ts
import { Books } from "./books.ts";

// Keep the starter's HelloController declaration here.
@Module({ controllers: [HelloController, Books] })
export class AppModule {}
```

Démarrez l'application avec `cho serve api`. Le contrôleur d'origine traite toujours `GET /`, et `curl http://localhost:3000/books` renvoie maintenant `{"message":"Hello from books"}`. Dans un projet CLI, le même générateur crée une action `books`. Dans un projet de messages, il crée un abonnement à `books.hello`.

## Choisir l'élément et son propriétaire {#choose-the-part-and-its-owner}

| Élément | Ce que la CLI écrit | Ce qu'elle vous dit d'ajouter |
| --- | --- | --- |
| `controller` | `<name>.ts` avec un contrôleur et un point de terminaison, et `<name>_test.ts` | `controllers: [Name]` dans un module |
| `service` | `<name>.ts` avec une classe injectable et une méthode, et `<name>_test.ts` | `providers: [Name]` dans un module, et `dependencies: [Name]` sur chaque classe qui l'utilise |
| `module` | `<name>.ts` avec une classe décorée par `@Module({})` | `imports: [Name]` dans le module qui l'utilise |

Par exemple, regroupez un service et son module dans le même répertoire de fonctionnalité :

```sh
cho generate service bookStore --project api --path apps/api/catalog --yes
cho generate module catalogModule --project api --path apps/api/catalog --yes
```

La première commande écrit la classe `BookStore` dans `apps/api/catalog/book-store.ts`, avec son test. La seconde écrit `CatalogModule` dans `apps/api/catalog/catalog-module.ts`. Enregistrez `BookStore` dans les `providers` de `CatalogModule`. Si d'autres modules doivent l'injecter, incluez-le aussi dans `exports`, puis importez `CatalogModule` dans ces modules, comme la commande le suggère pour `apps/api/app.ts` :

```text
  import { CatalogModule } from "./catalog/catalog-module.ts";

  @Module({ imports: [CatalogModule] })
```

[Partager des fournisseurs entre modules](/fr/di/modules)

## Noms, dossiers et utilisation sans surveillance {#names-folders-and-unattended-use}

Exécutez `cho generate` pour répondre aux questions de façon interactive, ou `cho help generate` pour la syntaxe de la commande. Avec `--yes` (ou `-y`), fournissez à la fois l'élément et son nom. Un espace de travail qui n'a qu'une application la sélectionne automatiquement. Avec plusieurs applications, exécutez la commande dans l'application voulue ou passez `--project`. Les bibliothèques ne sont pas des cibles de génération.

Les noms commencent par une lettre et peuvent contenir des lettres, des chiffres et des mots séparés par des traits d'union, jusqu'à 64 caractères. Par exemple, `userProfile`, `UserProfile` et `user-profile` produisent la classe `UserProfile` dans `user-profile.ts`. Aucun suffixe de contrôleur ou de service n'est ajouté automatiquement. La destination par défaut est la racine de l'application. Donnez `--path` relativement à la racine de l'espace de travail, à l'intérieur de l'application sélectionnée. La CLI crée les répertoires manquants et refuse d'écraser un fichier existant.

## Ce que la commande refuse {#what-the-command-refuses}

Chaque refus affiche une ligne commençant par `Error:`, n'écrit rien et quitte avec le statut 1.

| Vous avez saisi | Pourquoi c'est refusé |
| --- | --- |
| `cho generate module module` | La classe s'appellerait `Module`, un nom que le fichier généré importe depuis le framework. Il en va de même pour `Action`, `Controller`, `Get`, `Help`, `Injectable` et `Subscribe`. Choisissez un nom plus long, tel que `catalogModule`. |
| `cho generate service books` après `cho generate controller books`, dans un même dossier | Les deux éléments seraient `books.ts`. Un contrôleur et un service d'une même fonctionnalité ont besoin de deux noms, ou de deux dossiers. |
| `cho generate controller 9lives` | Un nom commence par une lettre. |
| `--path libs` pour un élément de `api` | Le dossier doit être celui du projet ou un dossier situé en dessous. |
| `--project shared`, où `shared` est une bibliothèque | Une bibliothèque n'a pas de paquet chō : il n'y a donc aucun décorateur à importer. |
| Une commande avec une question ouverte et sans terminal | Donnez chaque réponse sur la ligne de commande, ou `--yes` pour les valeurs par défaut. L'élément et le nom n'ont pas de valeur par défaut. |

Par exemple :

```console
$ cho generate module module --yes
Error: The name "module": The class would be Module, a name its file imports from the framework: another name, such as usersModule

$ cho generate service books --project api --yes
Error: apps/api/books.ts exists already. Nothing was written.
```
