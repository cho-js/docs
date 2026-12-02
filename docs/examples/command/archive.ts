import process from "node:process";
import {
  Action, ChoCommand, type ChoCommandContext, Controller, Help, Module,
} from "@chojs/command";

class Listing {
  @Help("List the books of a shelf")
  @Action("list")
  list({ args }: ChoCommandContext) {
    console.log("Books on shelf " + (args._[0] ?? "general"));
  }
}

@Controller()
class Archive extends Listing {
  override list(ctx: ChoCommandContext) {
    console.log("Archive");
    super.list(ctx);
  }

  @Action("count")
  count() {
    console.log("3 books");
  }
}

@Module({ controllers: [Archive] })
class Library {}

const app = ChoCommand.create(Library, { name: "library" });
const code = await app.run(process.argv.slice(2));
await app.close();
process.exit(code);
