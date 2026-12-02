---
outline: 2
description: "API reference of @chojs/prompt: every export of the entry point, each with a usage example."
---

# @chojs/prompt

Ask for a text, a yes or no, or one choice of a list on the terminal of the process. Check `isInteractive()` first where there may be no terminal, and bind the questions to a terminal of your own with `createPrompts`. [Ask and validate terminal questions](/command/prompts) · [Browse all packages](/api/)

## ChoPromptChoice {#symbol-ChoPromptChoice}

A choice of `select`.

```ts
export type ChoPromptChoice<T> = {
    value: T;
    label?: string;
    hint?: string;
};
```

**`value`** What the question resolves to when this choice is taken.

**`label`** The text of the choice. Default: the value, as a string.

**`hint`** A few words after the label, dimmed. Default: none.

### Usage {#ChoPromptChoice-usage}

```ts
const choices: ChoPromptChoice<"web" | "cli">[] = [
  { value: "web", label: "A web application", hint: "HTTP routes" },
  { value: "cli", label: "A command-line tool" },
];
const kind = await select({ message: "What are you building?", choices });
```

## ChoPromptErrorCode {#symbol-ChoPromptErrorCode}

The codes of the errors of `@chojs/prompt`. Each is described in
`specs.md`, section 7.

An option that does not exist has a code of the core:
`CHO_CORE_UNKNOWN_OPTION` (`ChoCoreErrorCode` of `@chojs/core`).

```ts
export type ChoPromptErrorCode = "CHO_PROMPT_BUSY" | "CHO_PROMPT_CANCELLED" | "CHO_PROMPT_INVALID_OPTION" | "CHO_PROMPT_NO_TERMINAL";
```

### Usage {#ChoPromptErrorCode-usage}

```ts
import { isChoError } from "@chojs/command";
import { type ChoPromptErrorCode, text } from "@chojs/prompt";

const cancelled: ChoPromptErrorCode = "CHO_PROMPT_CANCELLED";
try {
  await text({ message: "Project name" });
} catch (error) {
  if (!isChoError(error, cancelled)) throw error;
  console.error("Cancelled."); // Ctrl+C
}
```

## ChoPromptKey {#symbol-ChoPromptKey}

A key that was pressed.

```ts
export type ChoPromptKey = {
    readonly name: string;
    readonly text: string;
    readonly ctrl: boolean;
};
```

**`name`** The name of the key, as `node:readline` names it: `"return"`, `"up"`,
`"backspace"`, `"a"`. `""` for a key that has none.

**`text`** What the key types: `"a"`, `" "`. `""` for a key that types nothing.

**`ctrl`** Whether Ctrl was held.

### Usage {#ChoPromptKey-usage}

```ts
const down: ChoPromptKey = { name: "down", text: "", ctrl: false }; // the down arrow
const letter: ChoPromptKey = { name: "a", text: "a", ctrl: false }; // the letter a
const cancel: ChoPromptKey = { name: "c", text: "", ctrl: true }; // Ctrl+C
const accent: ChoPromptKey = { name: "", text: "é", ctrl: false }; // a character with no name
```

## ChoPromptMistake {#symbol-ChoPromptMistake}

The result of `validate`: the text of the mistake, or nothing.

```ts
export type ChoPromptMistake = string | undefined | void;
```

### Usage {#ChoPromptMistake-usage}

```ts
const required = (value: string): ChoPromptMistake =>
  value.trim() === "" ? "A name is required" : undefined;
const name = await text({ message: "Project name", validate: required });
```

## ChoPromptTerminal {#symbol-ChoPromptTerminal}

What a question is asked on. The default one is the terminal of the
process; `scriptedTerminal` of `@chojs/prompt/testing` is one for tests.

```ts
export type ChoPromptTerminal = {
    readonly interactive: boolean;
    readonly columns: number;
    readonly colors: boolean;
    write(text: string): void;
    open(listener: (key: ChoPromptKey) => unknown): () => void;
};
```

**`interactive`** Whether somebody can answer: the input and the output are a terminal. A
question on a terminal that is not interactive is an error.

**`columns`** The width of the terminal, in characters.

**`colors`** Whether the terminal shows colours.

**`write`** Write to the terminal.

**`open`** Start reading the keys, one at a time, with no echo.

### Usage {#ChoPromptTerminal-usage}

```ts
// a terminal nobody answers on
const silent: ChoPromptTerminal = {
  interactive: false,
  columns: 80,
  colors: false,
  write() {},
  open: () => () => {},
};
const { confirm } = createPrompts(silent);
await confirm({ message: "Continue?" }); // rejects: CHO_PROMPT_NO_TERMINAL
```

## ChoPrompts {#symbol-ChoPrompts}

The questions, bound to a terminal: what `createPrompts` gives. An
application provides it behind a token, and its tests give another one.

```ts
export type ChoPrompts = {
    text(options: TextOptions): Promise<string>;
    confirm(options: ConfirmOptions): Promise<boolean>;
    select<const T>(options: SelectOptions<T>): Promise<T>;
};
```

**`text`** Ask for a text.

**`confirm`** Ask for a yes or a no.

**`select`** Ask for one choice of a list.

### Usage {#ChoPrompts-usage}

```ts
async function newProject(ask: ChoPrompts) {
  const name = await ask.text({ message: "Project name" });
  const git = await ask.confirm({ message: "Initialize a git repository?", default: true });
  return { name, git };
}
await newProject(createPrompts());
```

## ConfirmOptions {#symbol-ConfirmOptions}

The options of `confirm`.

```ts
export type ConfirmOptions = {
    message: string;
    default?: boolean;
};
```

**`message`** The question.

**`default`** The answer the question starts on. Default: none, and Enter does not
answer before `y` or `n` was pressed.

### Usage {#ConfirmOptions-usage}

```ts
const options: ConfirmOptions = { message: "Overwrite the file?", default: false };
const overwrite = await confirm(options);
```

## SelectOptions {#symbol-SelectOptions}

The options of `select`.

```ts
export type SelectOptions<T> = {
    message: string;
    choices: readonly ChoPromptChoice<T>[];
    default?: NoInfer<T>;
};
```

**`message`** The question.

**`choices`** The choices, in the order they are listed: one at least.

**`default`** The value of the choice the question starts on. Default: the first
choice.

### Usage {#SelectOptions-usage}

```ts
const options: SelectOptions<"npm" | "pnpm" | "bun"> = {
  message: "Package manager",
  choices: [{ value: "npm" }, { value: "pnpm" }, { value: "bun" }],
  default: "pnpm",
};
const manager = await select(options); // "npm" | "pnpm" | "bun"
```

## TextOptions {#symbol-TextOptions}

The options of `text`.

```ts
export type TextOptions = {
    message: string;
    default?: string;
    placeholder?: string;
    validate?: (value: string) => ChoPromptMistake | Promise<ChoPromptMistake>;
};
```

**`message`** The question.

**`default`** The answer of an empty line. It is shown between brackets while nothing
is typed. Default: none, and an empty line answers `""`.

**`placeholder`** An example of an answer, shown dimmed while nothing is typed, when the
question has no `default`. It is never the answer. Only its colour tells
it from a typed text: a terminal with no colour does not show it.
Default: none.

**`validate`** Checks the answer. It returns the text of a mistake, which is shown
under the question, and the question stays open; or nothing, and the
answer is taken. It may be asynchronous. Default: every answer is taken.

### Usage {#TextOptions-usage}

```ts
const options: TextOptions = {
  message: "Port",
  default: "3000",
  validate: (value) => /^\d+$/.test(value) ? undefined : "Digits only",
};
const port = Number(await text(options));
```

## confirm {#symbol-confirm}

Ask for a yes or a no, on the terminal of the process.

```
? Initialize a git repository? › ● Yes / ○ No
```

`y` and `n` take an answer, and Enter gives it.

```ts
export function confirm(options: ConfirmOptions): Promise<boolean>;
```

### Usage {#confirm-usage}

```ts
const git = await confirm({ message: "Initialize a git repository?", default: true });
```

## createPrompts {#symbol-createPrompts}

The three questions, bound to a terminal.

An application that asks questions provides the result behind a token, and
its commands ask through it. Its tests give another terminal, such as
`scriptedTerminal` of `@chojs/prompt/testing`, and answer with keys.

```ts
export function createPrompts(terminal?: ChoPromptTerminal): ChoPrompts;
```

### Usage {#createPrompts-usage}

```ts
import { createPrompts, type ChoPrompts } from "@chojs/prompt";
import { provider, token } from "@chojs/command";

export const ASK = token<ChoPrompts>("ASK");
export const ask = provider({ provide: ASK, factory: () => createPrompts() });
```

## isInteractive {#symbol-isInteractive}

Whether a question can be asked: the input and the output of the process
are a terminal. It is `false` in CI, when the input or the output is a pipe
or a file, and where there is no terminal at all.

A question asked when it is `false` is an error. Check it first, and take
the answers from flags and defaults instead.

```ts
export function isInteractive(): boolean;
```

### Usage {#isInteractive-usage}

```ts
const name = ctx.args.name ?? (isInteractive()
  ? await text({ message: "Project name" })
  : undefined);
```

## select {#symbol-select}

Ask for one choice of a list, on the terminal of the process.

```
? What are you building?
❯ A web application
  A command-line tool
```

The arrows move the pointer, and Enter answers.

```ts
export function select<const T>(options: SelectOptions<T>): Promise<T>;
```

### Usage {#select-usage}

```ts
const kind = await select({
  message: "What are you building?",
  choices: [
    { value: "web", label: "A web application" },
    { value: "cli", label: "A command-line tool" },
  ],
}); // "web" | "cli"
```

## text {#symbol-text}

Ask for a text, on the terminal of the process.

```
? Project name › my-app
```

Typing edits the line, and Enter answers. An empty line answers `default`,
or `""` when there is none.

```ts
export function text(options: TextOptions): Promise<string>;
```

### Usage {#text-usage}

```ts
const name = await text({
  message: "Project name",
  validate: (value) =>
    /^[a-z][a-z0-9_-]*$/.test(value) ? undefined : "Lower case letters, digits, - and _",
});
```
