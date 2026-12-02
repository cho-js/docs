import process from "node:process";
import {
  Action, ChoCommand, type ChoCommandContext, type ChoCommandMiddlewareFn,
  type ChoCommandNext, Controller, Injectable, Middlewares, Module,
} from "@chojs/command";

/** Prints when the chain enters and leaves this middleware. */
const trace = (name: string): ChoCommandMiddlewareFn => async (_ctx, next) => {
  console.error("> " + name);
  const code = await next();
  console.error("< " + name + " " + code);
};

/** Reports the command, its exit code and how long it took. */
const report: ChoCommandMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const code = await next();
  console.error(ctx.command, code, Math.round(performance.now() - start) + "ms");
  return code;
};

/** Stops before the command when the title is missing. */
const requireTitle: ChoCommandMiddlewareFn = (ctx, next) => {
  if (ctx.args._.length === 0) {
    console.error(ctx.command + ": supply a title");
    return 2;
  }
  return next();
};

/** Replaces a successful exit code when the command left a warning. */
const strict: ChoCommandMiddlewareFn = async (ctx, next) => {
  const code = await next();
  return code === 0 && ctx.state.has("warning") ? 4 : code;
};

@Injectable()
class Shelves {
  of(title: string) {
    return title.startsWith("The ") ? "classics" : "general";
  }
}

/** A class middleware: the injector creates it, with its dependency. */
@Injectable([Shelves])
class FindShelf {
  constructor(readonly shelves: Shelves) {}

  async handle(ctx: ChoCommandContext, next: ChoCommandNext) {
    ctx.state.set("shelf", this.shelves.of(String(ctx.args._[0])));
    return await next();
  }
}

@Middlewares(trace("controller")) // every command of the controller
@Controller()
class Catalog {
  @Middlewares(trace("method"), strict, requireTitle, FindShelf) // this command
  @Action("label")
  label({ args, state }: ChoCommandContext) {
    const title = String(args._[0]);
    if (title.length > 20) {
      state.set("warning", "the title is longer than the label");
    }
    console.log("[" + state.get("shelf") + "] " + title);
  }

  @Middlewares(report)
  @Action("list")
  list() {
    console.log("The Odyssey");
  }
}

@Middlewares(trace("module")) // every command of the module's controllers
@Module({ providers: [Shelves, FindShelf], controllers: [Catalog] })
class Library {}

const app = ChoCommand.create(Library, { name: "library" });
const code = await app.run(process.argv.slice(2));
await app.close();
process.exit(code);
