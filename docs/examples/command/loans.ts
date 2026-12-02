import {
  Action, ChoCommand, type ChoCommandContext, Controller, env, Help, Injectable,
  Module, provider, token,
} from "@chojs/command";

class Ledger {
  readonly loans = new Set<string>();

  static async open(path: string) {
    console.error("open " + path);
    return new Ledger();
  }

  async [Symbol.asyncDispose]() {
    console.error("close ledger");
  }
}

const LEDGER = token<Ledger>("ledger");

@Injectable([LEDGER])
class Desk {
  constructor(readonly ledger: Ledger) {
    console.error("open desk");
  }

  [Symbol.dispose]() {
    console.error("close desk");
  }
}

@Controller({ dependencies: [Desk] })
class Loans {
  constructor(readonly desk: Desk) {}

  @Help("Lend a book")
  @Action("lend")
  lend({ args }: ChoCommandContext) {
    this.desk.ledger.loans.add(String(args._[0]));
  }

  @Help("List the books on loan")
  @Action("list")
  list() {
    console.log([...this.desk.ledger.loans].join(", "));
  }
}

@Module({
  providers: [
    provider({
      provide: LEDGER,
      factory: () => Ledger.open(env("LIBRARY_LEDGER") ?? "ledger.json"),
    }),
    Desk,
  ],
  controllers: [Loans],
})
class Library {}

export const createApp = () => ChoCommand.create(Library, { name: "library" });
