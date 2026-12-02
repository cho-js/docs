---
description: A one-screen summary of the @chojs/command API, with a link to the guide page and the API entry of each part.
---

# Command API reference

A one-screen summary of `@chojs/command`. Each row names what exists and links to the page that explains it. The package has one entry point, and everything below is imported from it. Signatures, options and types are on the [`@chojs/command`](/api/command) API page.

## Application

| API | What it does | Read more |
| --- | --- | --- |
| [`ChoCommand.create(Root, options?)`](/api/command#symbol-ChoCommand) | Validates the module graph and returns the application. It is synchronous. [Options](/api/command#symbol-ChoCommandOptions): `name` (default `"chojs"`), `version`, `parseOptions`, `overrides`, `onError` | [Embed or launch a command application](/command/application) |
| `await app.run(argv)` | Runs one command line and resolves to the exit code. Give it the words after the executable and the script. It never exits the process | [Choose a command layout](/command/commands) |
| `await app.close()`, `app[Symbol.asyncDispose]()` | Disposes what the commands created | [Embed or launch a command application](/command/application) |

The application answers `--help` and `--version` itself.

## Declarations

| API | Declares | Read more |
| --- | --- | --- |
| [`@Main(flags?)`](/api/command#symbol-Main) | The one implicit command of an application | [Choose a command layout](/command/commands) |
| [`@Action(name, flags?)`](/api/command#symbol-Action) | A named command. A name is unique, has no whitespace and does not start with `-` | [Choose a command layout](/command/commands) |
| [`@Help(text)`](/api/command#symbol-Help) | The help of a controller or a method. The first line is its summary | [Write help that matches the CLI](/command/help) |
| [`@Middlewares(...items)`](/api/command#symbol-Middlewares) | Middleware of a module, a controller or a method | [Wrap a command invocation](/command/middlewares) |
| [`@Catch(handler)`](/api/command#symbol-Catch) | The error handler of a module, a controller or a method | [Report failures and exit codes](/command/errors) |
| [`@Module`](/api/command#symbol-Module), [`@Controller`](/api/command#symbol-Controller), [`@Injectable`](/api/core#symbol-Injectable), [`token`](/api/core#symbol-token), [`provider`](/api/core#symbol-provider), [`configure`](/api/core#symbol-configure) | Modules, controllers, providers and configured modules | [Inject a service into a controller](/di/overview) · [Configure a library module for an application](/di/configured-modules) |

## Flags and context

| API | What it holds | Read more |
| --- | --- | --- |
| [`CommandFlags`](/api/command#symbol-CommandFlags) | The flags of one command: `boolean`, `string`, `collect`, `negatable`, `alias`, `default` and [`describe`](/api/command#symbol-CommandFlags), the help text of each flag | [Parse flags and positional arguments](/command/flags) |
| [`ParserOptions`](/api/command#symbol-ParserOptions) | The flags of the whole application, given as `parseOptions`, with parser settings such as `stopEarly` and `"--"` | [Parse flags and positional arguments](/command/flags) |
| [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) | `args` (a [`ChoArgs`](/api/command#symbol-ChoArgs): `_` for positional words, and a field for each flag), `argv`, `command` (`"main"` or the action name), `state` (a `Map` for one run) | [Choose a command layout](/command/commands) |
| [`ChoCommandMiddlewareFn`](/api/command#symbol-ChoCommandMiddlewareFn), [`ChoCommandMiddleware`](/api/command#symbol-ChoCommandMiddleware), [`ChoCommandNext`](/api/command#symbol-ChoCommandNext) | A middleware function, a function or a class with `handle`, and the downstream call | [Wrap a command invocation](/command/middlewares) |
| [`ChoCommandErrorHandlerFn`](/api/command#symbol-ChoCommandErrorHandlerFn), [`ChoCommandErrorHandler`](/api/command#symbol-ChoCommandErrorHandler) | An error handler function, and a function or a class with `handle` | [Report failures and exit codes](/command/errors) |

## Errors and environment

| API | What it is | Read more |
| --- | --- | --- |
| [`ChoError`](/api/core#symbol-ChoError), [`isChoError`](/api/core#symbol-isChoError) | The error of the framework, and the guard that matches its code | [Error codes](/reference/error-codes#match-a-code) |
| [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode), [`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode) | The codes of this package and of the core | [Error codes](/reference/error-codes#chojs-command) |
| [`env`](/api/command#symbol-env), [`envNum`](/api/command#symbol-envNum), [`envBool`](/api/command#symbol-envBool), [`setEnv`](/api/command#symbol-setEnv), [`engine`](/api/command#symbol-engine) | Environment variables and the name of the runtime, the same on every runtime | [Read configuration across runtimes](/guide/environment) |

## Exit codes

`run` resolves to `0` for a command that succeeds, to `1` for a command that fails and for an unknown action, and to `2` when the error handler fails too. A command, a middleware or an error handler chooses another code by returning a non-negative integer, capped at `255`. The full table is in [Report failures and exit codes](/command/errors).

For questions on a terminal, see [Ask questions in a terminal](/command/prompts) and `@chojs/prompt`.
