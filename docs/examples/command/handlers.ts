import process from "node:process";
import {
  Action, Catch, ChoCommand, type ChoCommandContext, Controller, Injectable,
  Module, provider, token,
} from "@chojs/command";

class MissingTitle extends Error {}

const LOANS = token<string[]>("loans");

@Injectable()
class Journal {
  write(line: string) {
    console.error("journal: " + line);
  }
}

@Injectable([Journal])
class ReportError {
  constructor(readonly journal: Journal) {}

  handle(error: unknown, ctx: ChoCommandContext) {
    const text = error instanceof Error ? error.message : String(error);
    this.journal.write(ctx.command + " failed: " + text);
    return 3;
  }
}

@Controller()
class Catalog {
  @Catch((error, ctx) => {
    if (error instanceof MissingTitle) {
      console.error(ctx.command + ": supply a title");
      return 2;
    }
    throw error; // not ours: the handler fails
  })
  @Action("label")
  label({ args }: ChoCommandContext) {
    const [title] = args._;
    if (title === undefined) {
      throw new MissingTitle("label needs a title");
    }
    if (String(title).length > 40) {
      throw new Error("The title does not fit on a label");
    }
    console.log("[general] " + title);
  }

  @Action("shelve")
  shelve() {
    throw new Error("Shelf C is full");
  }
}

@Catch(ReportError) // every command of this controller
@Controller({ dependencies: [LOANS] })
class Reports {
  constructor(readonly loans: string[]) {}

  @Action("overdue")
  overdue() {
    console.log(this.loans.length + " overdue");
  }
}

@Module({
  providers: [
    Journal,
    ReportError,
    provider({
      provide: LOANS,
      factory: (): string[] => {
        throw new Error("loans.json is missing");
      },
    }),
  ],
  controllers: [Catalog, Reports],
})
class Library {}

const app = ChoCommand.create(Library, {
  name: "library",
  onError(error, ctx) {
    console.error(ctx.command + ": " + error);
    return 70;
  },
});
const code = await app.run(process.argv.slice(2));
await app.close();
process.exit(code);
