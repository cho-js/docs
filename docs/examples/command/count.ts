import process from "node:process";
import {
  ChoCommand, type ChoCommandContext, Controller, Help, Main, Module,
} from "@chojs/command";

@Help("Count words")
@Controller()
class Count {
  @Help("Print the number of arguments\nQuote an argument to keep its spaces.")
  @Main({
    boolean: ["quiet"],
    alias: { q: "quiet" },
    describe: { quiet: "Print nothing" },
  })
  count({ args, command }: ChoCommandContext) {
    if (!args.quiet) {
      console.log(command + ": " + args._.length);
    }
  }
}

@Module({ controllers: [Count] })
class CountModule {}

const app = ChoCommand.create(CountModule, { name: "count" });
const code = await app.run(process.argv.slice(2));
await app.close();
process.exit(code);
