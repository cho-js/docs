---
description: "Posez des questions text, select et confirm avec @chojs/prompt, gérez une annulation, et testez une commande sur un terminal scripté."
---

# Poser des questions dans un terminal

Utilisez `@chojs/prompt` lorsqu'une commande a besoin d'une décision de la personne qui l'exécute. La saisie au terminal fonctionne sur Deno, Node.js et Bun. Un Worker peut importer le paquet, mais n'a pas de terminal interactif. Pour les commandes qui s'exécutent aussi en automatisation, acceptez des flags et utilisez `isInteractive()` avant de demander une entrée manquante.

Ajoutez le paquet de prompts au projet de la commande.

::: code-group

```sh [Deno]
deno add jsr:@chojs/prompt
```

```sh [Node.js]
npx jsr add @chojs/prompt
```

```sh [Bun]
bunx jsr add @chojs/prompt
```

:::

Le même paquet inclut le terminal scripté utilisé plus bas.

## Recueillir et valider les réponses {#collect-and-validate-answers}

Enregistrez ce fichier sous `ask.ts`.

<<< @/examples/command/ask.ts

::: code-group

```sh [Deno]
deno run ask.ts
```

```sh [Node.js]
npx tsx ask.ts
```

```sh [Bun]
bun run ask.ts
```

:::

Lancez-le dans un terminal. Tapez `poetry` puis Entrée, appuyez sur Haut puis Entrée, puis sur `y` et Entrée. Chaque question répondue occupe une ligne, et la sortie suivante commence en dessous :

```text
✔ Catalog name · poetry
✔ Export format · JSON
✔ Continue with export? · Yes
poetry json
```

Tant qu'elles sont ouvertes, les trois questions ressemblent à ceci :

```text
? Catalog name › poetry
```

```text
? Export format
  JSON (For another application)
❯ CSV (For a spreadsheet)
```

```text
? Continue with export? › ○ Yes / ● No
```

Lorsque l'entrée ou la sortie est un tube ou un fichier, `isInteractive()` vaut `false` et le script affiche `Not a terminal: nobody can answer.` Essayez `deno run ask.ts < /dev/null`. Ce fichier ne crée aucune application chō : Deno n'a donc pas besoin de `--allow-env` ici, et la lecture du clavier ne demande aucune permission.

Attendez la réponse à une question avant d'ouvrir la suivante.

## Les trois questions {#the-three-questions}

### `text` {#text}

`text(options: TextOptions)` se résout en la chaîne saisie, telle qu'elle a été tapée : les espaces sont conservées.

| Option | Ce que c'est |
| --- | --- |
| `message` | La question. Obligatoire |
| `default` | La réponse d'une ligne vide, affichée entre parenthèses : `? Catalog name › (central)` |
| `placeholder` | Un exemple de réponse, en grisé. Ce n'est jamais la réponse, et un terminal sans couleur ne l'affiche pas |
| `validate` | Vérifie la réponse : renvoie le texte d'une erreur, ou rien. Peut être asynchrone |

Une erreur est affichée sous la question, qui reste ouverte jusqu'à ce que le texte change. Le type du résultat d'un validateur est `ChoPromptMistake`. Appuyer sur Entrée sur une ligne vide dans `ask.ts` affiche l'erreur sous la question, où `central` est l'exemple en grisé :

```text
? Catalog name › central
✖ Enter a catalog name
```

| Touche | Ce qu'elle fait |
| --- | --- |
| Un caractère | Saisi à l'emplacement du curseur |
| Retour arrière | Efface le caractère avant le curseur |
| Suppr, Ctrl+D | Efface le caractère sous le curseur |
| Gauche, Droite | Déplacent le curseur |
| Début, Ctrl+A ; Fin, Ctrl+E | Au début, et à la fin |
| Ctrl+U | Efface ce qui précède le curseur |
| Entrée | Répond |
| Ctrl+D, sur une ligne vide | Annule |

### `select` {#select}

`select(options: SelectOptions<T>)` se résout en la `value` du choix retenu. Le type de la réponse est celui des valeurs des choix : `"json" | "csv"` dans `ask.ts`.

| Option | Ce que c'est |
| --- | --- |
| `message` | La question. Obligatoire |
| `choices` | Les choix, un au moins. Chaque `ChoPromptChoice<T>` est `{ value, label?, hint? }` |
| `default` | La valeur du choix de départ. Le premier, par défaut |

Un choix sans `label` affiche sa valeur. `hint` est écrit après, entre parenthèses. Deux choix ne peuvent pas avoir la même valeur.

| Touche | Ce qu'elle fait |
| --- | --- |
| Haut, `k` | Au choix du dessus. Du premier, au dernier |
| Bas, `j` | Au choix du dessous. Du dernier, au premier |
| Entrée | Répond avec le choix sur lequel se trouve le pointeur |

### `confirm` {#confirm}

`confirm(options: ConfirmOptions)` se résout en un booléen.

| Option | Ce que c'est |
| --- | --- |
| `message` | La question. Obligatoire |
| `default` | La réponse sur laquelle la question commence |

| Touche | Ce qu'elle fait |
| --- | --- |
| `y`, Gauche | Prend oui |
| `n`, Droite | Prend non |
| Entrée | Répond, une fois oui ou non pris |

Sans `default`, aucun des deux n'est pris au départ : `○ Yes / ○ No`. Entrée ne répond alors pas, et la question indique `✖ Press y for yes, or n for no`.

## Annulation, et absence de terminal {#cancel-and-no-terminal}

Ctrl+C annule une question, tout comme Ctrl+D sur un texte vide. Le terminal est remis dans son état d'origine, la question laisse une ligne, `✖ Catalog name`, et elle est rejetée avec `CHO_PROMPT_CANCELLED`. Le processus n'est pas terminé : c'est l'application qui décide de ce que signifie une annulation. `ask.ts` n'intercepte pas le rejet : Ctrl+C y termine donc le script avec l'erreur non interceptée `text(): "Catalog name" was cancelled`. La commande de la section suivante l'intercepte.

Chaque erreur du paquet est une `ChoError` avec un code : l'un des `ChoPromptErrorCode`, ou le `CHO_CORE_UNKNOWN_OPTION` du cœur. `@chojs/prompt` n'exporte pas `isChoError` : importez-le depuis `@chojs/command`.

| Code | Quand | Comment |
| --- | --- | --- |
| `CHO_PROMPT_CANCELLED` | La question a été annulée : Ctrl+C, ou Ctrl+D sur un texte vide | Rejetée |
| `CHO_PROMPT_NO_TERMINAL` | Une question a été posée là où personne ne peut répondre. Aucune valeur par défaut n'est prise en silence | Rejetée |
| `CHO_PROMPT_BUSY` | Une question a été posée alors qu'une autre est ouverte | Rejetée |
| `CHO_PROMPT_INVALID_OPTION` | Une option n'est pas ce qu'elle doit être : un `message` vide, des `choices` vides | Levée |
| `CHO_CORE_UNKNOWN_OPTION` | Une option n'existe pas | Levée |

Une erreur dans les options est levée au moment où la question est posée, avant que quoi que ce soit ne soit dessiné. Les autres sont des rejets de la promesse.

## Poser des questions dans une commande {#ask-inside-a-command}

`createPrompts(terminal?)` donne les trois questions sous la forme d'un seul objet, un `ChoPrompts`, lié au `ChoPromptTerminal` fourni ou, par défaut, au terminal du processus. Fournissez-le derrière un jeton, et laissez les commandes poser leurs questions à travers lui. Un test peut alors remplacer le jeton.

Enregistrez ce fichier sous `export.ts`, dans un projet où `@chojs/command` et `@chojs/prompt` sont installés.

<<< @/examples/command/export.ts

1. `ASK` est un jeton pour un `ChoPrompts`. Son fournisseur appelle `createPrompts()`, le terminal du processus.
2. La commande prend chaque réponse dans son flag lorsque le flag est donné, et pose la question sinon. `export --name poetry --format csv` ne demande rien.
3. `@Catch` sur la méthode décide du code de sortie. Une annulation donne `130`, le statut d'une commande qui a été interrompue. Une question sans terminal donne `2`, avec un message qui nomme les flags.

Lancez-la avec le `cli.ts` de [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start#_2-connect-the-process), en changeant son import en `./export.ts`.

::: code-group

```sh [Deno]
deno run --allow-env cli.ts export
```

```sh [Node.js]
npx tsx cli.ts export
```

```sh [Bun]
bun run cli.ts export
```

:::

Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`, sans que Deno s'arrête pour demander l'autorisation. Répondez aux deux questions, ou appuyez sur Ctrl+C à la première :

```console
$ deno run --allow-env cli.ts export
✖ Catalog name
Cancelled: nothing was exported.
$ echo $?
130
```

Sans terminal, la commande n'attend pas de réponse :

```console
$ deno run --allow-env cli.ts export < /dev/null
Not a terminal: pass --name and --format.
$ echo $?
2
$ deno run --allow-env cli.ts export --name poetry --format csv < /dev/null
Exported poetry.csv
```

## Scripter un terminal {#script-a-terminal}

`scriptedTerminal(keys?, options?)`, de `@chojs/prompt/testing`, renvoie un `ScriptedTerminal` : un terminal qui appuie sur les touches d'un script. Les questions se déroulent comme sur un vrai terminal, avec les mêmes touches et les mêmes codes d'échappement, et le terminal conserve ce qui a été dessiné. Remplacez `ASK` par des prompts liés à ce terminal.

Enregistrez ce fichier sous `export_test.ts` à côté de `export.ts`.

<<< @/examples/command/export_test.ts

::: code-group

```sh [Deno]
deno test export_test.ts
```

```sh [Node.js]
npx tsx --test export_test.ts
```

```sh [Bun]
bun test export_test.ts
```

:::

Quatre tests réussissent. Le premier répond aux deux questions et compare l'écran final. Le deuxième laisse une question ouverte avec une erreur en dessous. Lorsque les touches d'un script sont épuisées et qu'une question est encore ouverte, elle est annulée : un test n'attend donc jamais une touche qui ne vient pas. Le troisième appuie sur Ctrl+C, et le quatrième utilise un terminal sur lequel personne ne peut répondre.

Chaque `ScriptedKey` d'un script est l'une des valeurs suivantes :

| Une touche d'un script | Ce sur quoi elle appuie |
| --- | --- |
| `"return"`, `"enter"`, `"up"`, `"down"`, `"left"`, `"right"`, `"backspace"`, `"delete"`, `"home"`, `"end"`, `"tab"`, `"escape"`, `"space"` | La touche de ce nom |
| `"ctrl+c"` | Une lettre avec Ctrl |
| Tout autre texte : `"poetry"` | Ses caractères, une touche pour chacun |
| `{ name, text, ctrl }` | Cette touche, une `ChoPromptKey` |

Pour taper un mot qui est le nom d'une touche, donnez ses caractères : `[..."home"]`.

| Du terminal | Ce que c'est |
| --- | --- |
| `screen()` | Ce que l'écran montre maintenant : ses lignes, sans couleur |
| `screens` | L'écran à l'ouverture d'une question, et après chaque touche qui l'a laissée ouverte |
| `written` | Tout ce qui a été écrit, avec ses codes d'échappement |
| `cursor` | Où se trouve le curseur, et s'il est masqué |
| `left` | Le nombre de touches qui n'ont pas encore été pressées |
| `reading` | Si une question est ouverte |

`ScriptedTerminalOptions` a trois options : `columns` (par défaut `80`), `colors` (par défaut `false`) et `interactive` (par défaut `true` ; `false` est un terminal sur lequel personne ne peut répondre).

## Couleurs et limites {#colours-and-limits}

Un terminal qui gère les couleurs les reçoit. Rien n'en dépend : les marques `?`, `✔`, `✖`, `❯` et `●` disent la même chose sans elles. Aucune couleur n'est écrite lorsque la sortie n'est pas un terminal, ou lorsque [`NO_COLOR`](https://no-color.org) est défini.

Le paquet est testé sur Deno, Node.js et Bun. Il n'est pas testé sur Windows. Cette version a trois questions. Elle n'a ni choix de plusieurs éléments d'une liste, ni saisie secrète, ni question numérique, ni recherche dans une longue liste. Une liste plus longue que l'écran ne défile pas.

## Essayez : répondre avec la valeur par défaut {#try-it-answer-with-the-default}

Dans `export_test.ts`, ajoutez un test qui appuie sur Entrée seule à la première question :

```ts
test("an empty line answers the default", async () => {
  const { code, terminal } = await exportWith(["return", "return"]);
  assert.equal(code, 0);
  assert.deepEqual(terminal.screen(), [
    "✔ Catalog name · central",
    "✔ Export format · JSON",
  ]);
});
```

Relancez le fichier : cinq tests réussissent. La ligne vide a pris `default: "central"`, que `validate` a ensuite accepté, et la seconde Entrée a choisi le premier choix.
