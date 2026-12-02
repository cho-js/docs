---
outline: 2
description: "API reference of @chojs/prompt/testing: every export of the entry point, each with a usage example."
---

# @chojs/prompt/testing

In a test, give `createPrompts` a scripted terminal: it answers each question with the keys of the script, and keeps what was drawn. [Script key presses and inspect the screen](/command/prompts#script-a-terminal) · [Browse all packages](/api/)

## ScriptedKey {#symbol-ScriptedKey}

A key of a script:

- the name of a key: `"return"`, `"enter"`, `"up"`, `"down"`, `"left"`,
  `"right"`, `"backspace"`, `"delete"`, `"home"`, `"end"`, `"tab"`,
  `"escape"`, `"space"`;
- a letter with Ctrl: `"ctrl+c"`;
- any other text is typed, a key for each character: `"my-app"`;
- a key, as it is.

To type a word that is the name of a key, give its characters:
`[..."home"]`.

```ts
export type ScriptedKey = string | ChoPromptKey;
```

### Usage {#ScriptedKey-usage}

```ts
const keys: ScriptedKey[] = [
  "my-app", // typed: a key for each character
  "return", // the Enter key
  ..."home", // the word, and not the Home key
  { name: "f1", text: "", ctrl: false }, // a key, as it is
  "ctrl+c",
];
const terminal = scriptedTerminal(keys);
```

## ScriptedTerminal {#symbol-ScriptedTerminal}

A terminal that answers with a script, and keeps what was drawn.

```ts
export type ScriptedTerminal = ChoPromptTerminal & {
    screen(): string[];
    readonly screens: string[][];
    readonly written: string[];
    readonly cursor: {
        row: number;
        column: number;
        hidden: boolean;
    };
    readonly left: number;
    readonly reading: boolean;
};
```

**`screen`** What the screen shows now: its lines, from the top, with no colour and
no space at their end.

**`screens`** The screen when a question was opened, and after each key that left it
open: one item for each, in order.

**`written`** Everything that was written, with its escape codes, in order.

**`cursor`** Where the cursor is, and whether it is hidden.

**`left`** The number of keys that were not pressed yet.

**`reading`** Whether a question is reading the keys: `false` once it ended.

### Usage {#ScriptedTerminal-usage}

```ts
const terminal: ScriptedTerminal = scriptedTerminal(["my-app", "return"]);
const { text } = createPrompts(terminal);

await text({ message: "Project name" }); // "my-app"
terminal.screen(); // ["✔ Project name · my-app"]
terminal.screens[0]; // ["? Project name ›"]: the question, when it opened
terminal.left; // 0: every key was pressed
```

## ScriptedTerminalOptions {#symbol-ScriptedTerminalOptions}

The options of `scriptedTerminal`. Every option is optional.

```ts
export type ScriptedTerminalOptions = {
    columns?: number;
    colors?: boolean;
    interactive?: boolean;
};
```

**`columns`** The width of the screen, in characters. Default: `80`.

**`colors`** Whether the terminal shows colours. Default: `false`.

**`interactive`** Whether somebody can answer. `false` is a terminal with no keyboard: a
question on it is an error. Default: `true`.

### Usage {#ScriptedTerminalOptions-usage}

```ts
const options: ScriptedTerminalOptions = { columns: 40, interactive: false };
const { confirm } = createPrompts(scriptedTerminal([], options));
await confirm({ message: "Continue?" }); // rejects: CHO_PROMPT_NO_TERMINAL
```

## keys_of {#symbol-keys_of}

The keys of one item of a script.

The name is in `snake_case`: in chō that marks an internal function, which carries no compatibility promise.

```ts
export function keys_of(item: ScriptedKey): ChoPromptKey[];
```

### Usage {#keys_of-usage}

```ts
keys_of("return"); // [{ name: "return", text: "", ctrl: false }]
keys_of("ctrl+c"); // [{ name: "c", text: "", ctrl: true }]
keys_of("ok"); // [{ name: "o", text: "o", ctrl: false }, { name: "k", text: "k", ctrl: false }]
```

## scriptedTerminal {#symbol-scriptedTerminal}

A terminal that answers with a script.

Each question takes the keys it needs, in order, and leaves the others to
the next one. When the keys end and a question is still open, it is
cancelled, as with Ctrl+C: a test never waits for a key that does not
come.

```ts
export function scriptedTerminal(keys?: readonly ScriptedKey[], options?: ScriptedTerminalOptions): ScriptedTerminal;
```

### Usage {#scriptedTerminal-usage}

```ts
const terminal = scriptedTerminal(["n", "return"]);
const { confirm } = createPrompts(terminal);
await confirm({ message: "Install dependencies now?" }); // false
terminal.screen(); // ["✔ Install dependencies now? · No"]
```
