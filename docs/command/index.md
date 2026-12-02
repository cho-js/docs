---
description: How @chojs/command turns an argument list into a parsed command, a pipeline of middleware and an exit code.
---

# How a command runs

A shell passes an ordered list of strings to an executable. The launcher gives chō the arguments after the executable and script name. chō parses those strings, runs the selected operation and returns a number. Printed output and exit status are independent. A person can read a shelf label on stdout while a script uses the status to decide whether to continue.

![The argument parser can return immediately for help, version or an unknown action. For a selected command it resolves dependencies, then module, controller and method middleware wrap the action.](/diagrams/command.svg)

A command is a method of a controller, and a controller is listed in the `controllers` of a module: a class decorated with `@Module` that groups controllers and the providers they depend on. `ChoCommand.create` takes the root module. Everything a command-line application needs is exported by `@chojs/command`, the dependency injection decorators included. The [glossary](/guide/introduction#glossary) has the terms shared with the other application types.

## Choose a command layout

Use one `@Main` when the executable itself names the operation, as in a file audit. Use named `@Action` methods when the user chooses a verb, as in `library label`. A single application uses one layout. In named-action mode an empty invocation also prints global help and returns zero. Each method declares the flags its parser accepts. Those declarations also feed generated help. [Choose a command layout](/command/commands) · [Parse flags and positional arguments](/command/flags) · [Write help that matches the CLI](/command/help)

## Follow one invocation

For `library label "The Odyssey" --shelf classics`, the shell keeps the quoted title in one argument. The parser consumes `label` to select the action. Inside that action, `ctx.args._[0]` is the title and `ctx.args.shelf` is the string `classics`. Middleware can measure the run or terminate it with an exit code. After the action finishes, middleware awaiting `next()` resumes from method to controller to module. A successful action that finishes without a value yields status zero. A thrown error goes to the closest configured `@Catch` or the application’s `onError`. The launcher decides how the process reports that status. [Build a shelf-label CLI](/command/quick-start)

`ChoCommand.create` checks the wiring synchronously. Running an action resolves its controller and dependencies on demand. Help and version can therefore finish without opening a database connection. The application reuses initialized dependencies across runs and releases them when closed. [Embed or launch a command application](/command/application) · [Report failures and exit codes](/command/errors) · [Wrap a command invocation](/command/middlewares)

## Pages of this section

| Page | What it covers |
| --- | --- |
| [Build a shelf-label CLI](/command/quick-start) | The first command: install, declare, launch, run |
| [Choose a command layout](/command/commands) | `@Main` or `@Action`, names, groups, inheritance |
| [Parse flags and positional arguments](/command/flags) | Flag declarations, how each word is read, finding the command |
| [Write help that matches the CLI](/command/help) | `@Help`, and the text `--help` prints |
| [Report failures and exit codes](/command/errors) | Exit codes, what a failure prints, `@Catch` and `onError` |
| [Wrap a command invocation](/command/middlewares) | `@Middlewares`, order, class middleware, per-run state |
| [Embed or launch a command application](/command/application) | Options, setup before a command, the environment, disposal |
| [Test the CLI contract](/command/testing) | `run` in a test, captured output, overrides |
| [Build a catalog audit command](/command/file-audit) | A complete `@Main` project with an injected file reader |
| [Ask questions in a terminal](/command/prompts) | `@chojs/prompt`: text, select, confirm, and a scripted terminal |
| [Ship a CLI](/command/shipping) | A compiled executable, or a `bin` entry with a shebang |
