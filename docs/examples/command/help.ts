import process from "node:process";
import {
  Action, ChoCommand, type ChoCommandContext, Controller, Help, Module,
} from "@chojs/command";

@Help("Catalog")
@Controller()
class Catalog {
  @Help("Print a shelf label\nPass the book title as one quoted argument.")
  @Action("label", {
    string: ["shelf"],
    alias: { s: "shelf" },
    default: { shelf: "general" },
    describe: { shelf: "Shelf printed on the label" },
  })
  label({ args }: ChoCommandContext) {
    console.log("[" + args.shelf + "] " + args._[0]);
  }

  @Help("Import books from a file")
  @Action("import", {
    boolean: ["preview"],
    collect: ["tag"],
    negatable: ["color"],
    alias: { p: "preview" },
    describe: { preview: "Read the file and change nothing", tag: "Attach a tag" },
  })
  load({ args }: ChoCommandContext) {
    console.log(JSON.stringify(args));
  }
}

@Controller()
class Reports {
  @Action("overdue")
  overdue() {
    console.log("No overdue books");
  }
}

@Module({ controllers: [Catalog, Reports] })
class Library {}

const app = ChoCommand.create(Library, { name: "library", version: "1.0.0" });
const code = await app.run(process.argv.slice(2));
await app.close();
process.exit(code);
