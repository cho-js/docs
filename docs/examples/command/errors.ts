import process from "node:process";
import {
  Action, ChoCommand, type ChoCommandContext, Controller, Module, provider,
  token,
} from "@chojs/command";

class MissingTitle extends Error {}

const LOANS = token<string[]>("loans");

@Controller()
class Catalog {
  @Action("label")
  label({ args }: ChoCommandContext) {
    const [title] = args._;
    if (title === undefined) {
      throw new MissingTitle("label needs a title");
    }
    console.log("[general] " + title);
  }
}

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

const app = ChoCommand.create(Library, { name: "library" });
const code = await app.run(process.argv.slice(2));
await app.close();
process.exit(code);
