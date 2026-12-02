---
description: Ask text, select and confirm questions with @chojs/prompt, handle a cancel, and test a command on a scripted terminal.
---

# Ask questions in a terminal

Use `@chojs/prompt` when a command needs a decision from the person running it. Terminal input works on Deno, Node.js and Bun. A Worker can import the package, but has no interactive terminal. For commands that also run in automation, accept flags and use `isInteractive()` before asking for missing input.

Add the prompt package to the command project.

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

The same package includes the scripted terminal used below.

## Collect and validate answers

Save as `ask.ts`.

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

Run it in a terminal. Type `poetry` and Enter, press Up and Enter, then `y` and Enter. Each answered question takes one line, and the next output starts under it:

```text
✔ Catalog name · poetry
✔ Export format · JSON
✔ Continue with export? · Yes
poetry json
```

While they are open, the three questions look like this:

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

When the input or the output is a pipe or a file, `isInteractive()` is `false` and the script prints `Not a terminal: nobody can answer.` Try `deno run ask.ts < /dev/null`. This file creates no chō application, so Deno needs no `--allow-env` here, and reading the keyboard needs no permission.

Await one question before opening the next.

## The three questions

### `text`

`text(options: TextOptions)` resolves to the entered string, as it was typed: spaces are kept.

| Option | What it is |
| --- | --- |
| `message` | The question. Required |
| `default` | The answer of an empty line, shown between brackets: `? Catalog name › (central)` |
| `placeholder` | An example of an answer, dimmed. It is never the answer, and a terminal with no colour does not show it |
| `validate` | Checks the answer: returns the text of a mistake, or nothing. It may be asynchronous |

A mistake is shown under the question, which stays open until the text changes. The result type of a validator is `ChoPromptMistake`. Pressing Enter on an empty line in `ask.ts` shows the mistake under the question, where `central` is the dimmed placeholder:

```text
? Catalog name › central
✖ Enter a catalog name
```

| Key | What it does |
| --- | --- |
| A character | Typed where the cursor is |
| Backspace | Erases the character before the cursor |
| Delete, Ctrl+D | Erases the character under the cursor |
| Left, Right | Move the cursor |
| Home, Ctrl+A; End, Ctrl+E | To the start, and to the end |
| Ctrl+U | Erases what is before the cursor |
| Enter | Answers |
| Ctrl+D, on an empty line | Cancels |

### `select`

`select(options: SelectOptions<T>)` resolves to the `value` of the chosen choice. The type of the answer is the values of the choices: `"json" | "csv"` in `ask.ts`.

| Option | What it is |
| --- | --- |
| `message` | The question. Required |
| `choices` | The choices, one at least. Each `ChoPromptChoice<T>` is `{ value, label?, hint? }` |
| `default` | The value of the choice to start on. The first one, by default |

A choice with no `label` shows its value. `hint` is written after it, between brackets. Two choices cannot have one value.

| Key | What it does |
| --- | --- |
| Up, `k` | To the choice above. From the first, to the last |
| Down, `j` | To the choice below. From the last, to the first |
| Enter | Answers with the choice the pointer is on |

### `confirm`

`confirm(options: ConfirmOptions)` resolves to a boolean.

| Option | What it is |
| --- | --- |
| `message` | The question. Required |
| `default` | The answer the question starts on |

| Key | What it does |
| --- | --- |
| `y`, Left | Takes yes |
| `n`, Right | Takes no |
| Enter | Answers, once yes or no is taken |

With no `default`, neither is taken at first: `○ Yes / ○ No`. Enter then does not answer, and the question says `✖ Press y for yes, or n for no`.

## Cancel, and no terminal

Ctrl+C cancels a question, and so does Ctrl+D on an empty text. The terminal is put back as it was, the question leaves one line, `✖ Catalog name`, and it rejects with `CHO_PROMPT_CANCELLED`. The process is not ended: the application decides what a cancel means. `ask.ts` does not catch the rejection, so Ctrl+C there ends the script with the uncaught error `text(): "Catalog name" was cancelled`. The command of the next section catches it.

Every error of the package is a `ChoError` with a code: one of `ChoPromptErrorCode`, or the core's `CHO_CORE_UNKNOWN_OPTION`. `@chojs/prompt` does not export `isChoError`: import it from `@chojs/command`.

| Code | When | How |
| --- | --- | --- |
| `CHO_PROMPT_CANCELLED` | The question was cancelled: Ctrl+C, or Ctrl+D on an empty text | Rejected |
| `CHO_PROMPT_NO_TERMINAL` | A question was asked where nobody can answer. No default is taken silently | Rejected |
| `CHO_PROMPT_BUSY` | A question was asked while another one is open | Rejected |
| `CHO_PROMPT_INVALID_OPTION` | An option is not what it must be: an empty `message`, an empty `choices` | Thrown |
| `CHO_CORE_UNKNOWN_OPTION` | An option does not exist | Thrown |

A mistake in the options is thrown when the question is asked, before anything is drawn. The others are rejections of the promise.

## Ask inside a command

`createPrompts(terminal?)` gives the three questions as one object, a `ChoPrompts`, bound to the supplied `ChoPromptTerminal` or to the terminal of the process by default. Provide it behind a token, and let the commands ask through it. A test can then replace the token.

Save as `export.ts`, in a project with `@chojs/command` and `@chojs/prompt` installed.

<<< @/examples/command/export.ts

1. `ASK` is a token for a `ChoPrompts`. Its provider calls `createPrompts()`, the terminal of the process.
2. The command takes each answer from its flag when the flag is given, and asks otherwise. `export --name poetry --format csv` asks nothing.
3. `@Catch` on the method decides the exit code. A cancel is `130`, the status of a command that was interrupted. A question with no terminal is `2`, with a message that names the flags.

Launch it with the `cli.ts` of [Build a shelf-label CLI](/command/quick-start#_2-connect-the-process), with its import changed to `./export.ts`.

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

On Deno, `--allow-env` lets chō read its two debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`, without Deno stopping to ask. Answer the two questions, or press Ctrl+C at the first:

```console
$ deno run --allow-env cli.ts export
✖ Catalog name
Cancelled: nothing was exported.
$ echo $?
130
```

Without a terminal, the command does not wait for an answer:

```console
$ deno run --allow-env cli.ts export < /dev/null
Not a terminal: pass --name and --format.
$ echo $?
2
$ deno run --allow-env cli.ts export --name poetry --format csv < /dev/null
Exported poetry.csv
```

## Script a terminal

`scriptedTerminal(keys?, options?)`, of `@chojs/prompt/testing`, returns a `ScriptedTerminal`: a terminal that presses the keys of a script. The questions run as on a real terminal, with the same keys and the same escape codes, and the terminal keeps what was drawn. Override `ASK` with prompts bound to it.

Save as `export_test.ts` beside `export.ts`.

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

Four tests pass. The first answers both questions and compares the final screen. The second leaves a question open with a mistake under it. When the keys of a script end and a question is still open, it is cancelled, so a test never waits for a key that does not come. The third presses Ctrl+C, and the fourth uses a terminal nobody can answer on.

Each `ScriptedKey` of a script is one of:

| A key of a script | What it presses |
| --- | --- |
| `"return"`, `"enter"`, `"up"`, `"down"`, `"left"`, `"right"`, `"backspace"`, `"delete"`, `"home"`, `"end"`, `"tab"`, `"escape"`, `"space"` | The key of that name |
| `"ctrl+c"` | A letter with Ctrl |
| Any other text: `"poetry"` | Its characters, one key for each |
| `{ name, text, ctrl }` | That key, a `ChoPromptKey` |

To type a word that is the name of a key, give its characters: `[..."home"]`.

| Of the terminal | What it is |
| --- | --- |
| `screen()` | What the screen shows now: its lines, with no colour |
| `screens` | The screen when a question opened, and after each key that left it open |
| `written` | Everything that was written, with its escape codes |
| `cursor` | Where the cursor is, and whether it is hidden |
| `left` | The number of keys that were not pressed yet |
| `reading` | Whether a question is open |

`ScriptedTerminalOptions` has three options: `columns` (default `80`), `colors` (default `false`) and `interactive` (default `true`; `false` is a terminal nobody can answer on).

## Colours and limits

A terminal with colours gets them. Nothing depends on them: the marks `?`, `✔`, `✖`, `❯` and `●` say the same with none. No colour is written when the output is not a terminal, or when [`NO_COLOR`](https://no-color.org) is set.

The package is tested on Deno, Node.js and Bun. It is not tested on Windows. This version has three questions. It has no choice of several items of a list, no secret input, no number question and no search in a long list. A list longer than the screen does not scroll.

## Try it: answer with the default

In `export_test.ts`, add a test that presses Enter alone at the first question:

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

Run the file again: five tests pass. The empty line took `default: "central"`, which `validate` then accepted, and the second Enter chose the first choice.
