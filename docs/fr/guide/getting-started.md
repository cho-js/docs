---
description: "Mettre en place un projet chō à la main sur Deno, Node.js ou Bun, de la version du runtime au premier tutoriel."
---

# Mettre en place un projet chō

Cette page met en place un projet à la main, dans un répertoire vide ou dans un projet que vous avez déjà. Pour que les fichiers soient écrits à votre place, utilisez plutôt [Créer un espace de travail avec la CLI chō](/fr/guide/create-workspace) : cette commande génère une application web, un outil en ligne de commande ou un consommateur Kafka qui fonctionne tel quel.

## 1. Vérifier le runtime {#_1-check-the-runtime}

| Runtime | Version |
| --- | --- |
| Deno | 2 ou ultérieure |
| Node.js | 24 ou ultérieure |
| Bun | 1.3.4 ou ultérieure |

chō est testé sur ces versions. Le routeur HTTP intégré a besoin de l'API globale `URLPattern`, qu'elles fournissent.

:::: details Vérifier un runtime que vous n'avez pas installé vous-même

Exécutez la ligne qui correspond à votre runtime. Le résultat `function` signifie que le routeur intégré est disponible. Sur un runtime sans `URLPattern`, utilisez l'[adaptateur Hono](/fr/adapters/hono). Les applications en ligne de commande et la livraison de messages en mémoire n'utilisent pas le routeur HTTP.

::: code-group

```sh [Deno]
deno eval 'console.log(typeof URLPattern)'
```

```sh [Node.js]
node -p 'typeof URLPattern'
```

```sh [Bun]
bun -e 'console.log(typeof URLPattern)'
```

:::

::::

## 2. Créer un répertoire {#_2-create-a-directory}

```sh
mkdir library
cd library
```

## 3. Initialiser le projet {#_3-initialize-the-project}

::: code-group

```sh [Deno]
deno init
```

```sh [Node.js]
npm init -y
npm pkg set type=module
npm install --save-dev tsx typescript @types/node
```

```sh [Bun]
bun init -y
```

:::

Sur Node.js, la deuxième ligne écrit `"type": "module"` dans `package.json`. Les points d'entrée de ce site utilisent `await` au niveau racine, et sans cette ligne `tsx` s'arrête avec `Top-level await is currently not supported with the "cjs" output format`. `tsx` exécute les fichiers TypeScript : Node.js n'exécute pas lui-même les décorateurs TypeScript. `typescript` et `@types/node` servent à l'éditeur et à une [vérification des types](/fr/guide/runtimes#node-js).

## 4. Installer le paquet de votre application {#_4-install-the-package-of-your-application}

Chaque type d'application a un seul paquet, qui apporte tout ce que l'application importe. Exécutez la ligne qui correspond à ce que vous construisez. Pour donner plus tard une deuxième interface à l'application, ajoutez son paquet à ce moment-là.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web        # an HTTP API, or a Cloudflare Worker
deno add jsr:@chojs/command    # a command-line tool
deno add jsr:@chojs/message    # a message consumer
```

```sh [Node.js]
npx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
npx jsr add @chojs/command    # a command-line tool
npx jsr add @chojs/message    # a message consumer
```

```sh [Bun]
bunx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
bunx jsr add @chojs/command    # a command-line tool
bunx jsr add @chojs/message    # a message consumer
```

:::

## 5. Supprimer les fichiers de départ {#_5-remove-the-starter-files}

Les tutoriels nomment chaque fichier qu'ils utilisent, le plus souvent `app.ts` et `main.ts`. Retirez ce que le runtime a généré pour que cela ne gêne pas.

| Runtime | Généré | Que faire |
| --- | --- | --- |
| Deno | `main.ts` et `main_test.ts` | Supprimez `main_test.ts` : il teste le `main.ts` généré et ne compile plus dès qu'un tutoriel remplace ce fichier. Remplacez `main.ts` quand un tutoriel le demande. Gardez `deno.json`. |
| Node.js | `package.json` | Rien à supprimer. |
| Bun | `index.ts`, entre autres | Supprimez `index.ts` : les tutoriels ne l'utilisent pas. Gardez `package.json` et `tsconfig.json`. |

Sur Deno, exécutez les tutoriels avec les commandes qu'ils donnent et non avec la tâche `dev` que `deno init` a écrite dans `deno.json`. Les commandes de ce site passent `--allow-env` : chō lit ses deux variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`, à la création d'une application, et sans ce flag Deno s'arrête dans le terminal pour demander la permission.

## 6. Exécuter votre première application {#_6-run-your-first-application}

Ouvrez le tutoriel du paquet que vous avez installé. Chacun contient une application complète, la commande qui l'exécute sur chaque runtime et le résultat attendu.

| Vous construisez | Paquet | Premier tutoriel |
| --- | --- | --- |
| API HTTP | `@chojs/web` | [Servir un livre en JSON](/fr/web/quick-start) |
| Cloudflare Worker | `@chojs/web` | [Servir une application HTTP sur Cloudflare Workers](/fr/guide/cloudflare-workers) |
| Outil en ligne de commande | `@chojs/command` | [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) |
| Consommateur de messages | `@chojs/message` | [Recevoir un message d'inventaire](/fr/message/quick-start) |

Le tutoriel HTTP montre aussi comment envoyer une requête à l'application avant qu'elle n'ouvre un port.
