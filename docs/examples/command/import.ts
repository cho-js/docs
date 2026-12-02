import process from "node:process";
import {
  Action, ChoCommand, type ChoCommandContext, Controller, Module,
} from "@chojs/command";

@Controller()
class Imports {
  @Action("import", {
    string: ["branch", "tag"],
    collect: ["tag"],
    boolean: ["preview", "color"],
    negatable: ["color"],
    alias: { p: "preview" },
    default: { branch: "001", color: true },
    describe: { branch: "Branch identifier", tag: "Attach a tag" },
  })
  load({ args, command }: ChoCommandContext) {
    console.log(command, JSON.stringify(args));
  }

  @Action("list")
  list({ args, command }: ChoCommandContext) {
    console.log(command, JSON.stringify(args));
  }
}

@Module({ controllers: [Imports] })
class Library {}

const app = ChoCommand.create(Library, { name: "library" });
const code = await app.run(process.argv.slice(2));
await app.close();
process.exit(code);
