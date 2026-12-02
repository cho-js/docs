# How a command runs

A shell passes an ordered list of strings to an executable. The launcher gives chō the arguments after the executable and script name. chō parses those strings, runs the selected operation and returns a number. Printed output and exit status are independent. A person can read a shelf label on stdout while a script uses the status to decide whether to continue.

![The argument parser can return immediately for help, version or an unknown action. For a selected command it resolves dependencies, then feature, controller and method middleware wrap the action.](/diagrams/command.svg)

## Choose a command layout

Use one `@Main` when the executable itself names the operation, as in a file audit. Use named `@Action` methods when the user chooses a verb, as in `library label`. A single application uses one layout. In named-action mode an empty invocation also prints global help and returns zero. Each method declares the flags its parser accepts. Those declarations also feed generated help. [Command layouts](/command/commands) · [Flags](/command/flags) · [Help](/command/help)

## Follow one invocation

For `library label "The Odyssey" --shelf classics`, the shell keeps the quoted title in one argument. The parser consumes `label` to select the action. Inside that action, `ctx.args._[0]` is the title and `ctx.args.shelf` is the string `classics`. Middleware can measure the run or terminate it with an exit code. After the action finishes, middleware awaiting `next()` resumes from method to controller to feature. A successful action that finishes without a value yields status zero. A thrown error goes to the closest configured `@Catch` or the application’s `onError`. The launcher decides how the process reports that status. [Build the shelf-label CLI](/command/quick-start)

`ChoCommand.create` checks the wiring synchronously. Running an action resolves its controller and dependencies on demand. Help and version can therefore finish without opening a database connection. The application reuses initialized dependencies across runs and releases them when closed. [Run and close a command](/command/application) · [Failure and exit codes](/command/errors) · [Build an interactive prompt](/command/prompts)
