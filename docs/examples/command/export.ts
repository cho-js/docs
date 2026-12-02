import {
  Action, Catch, ChoCommand, type ChoCommandContext, Controller, Help,
  isChoError, Module, provider, token,
} from "@chojs/command";
import { type ChoPrompts, createPrompts } from "@chojs/prompt";

export const ASK = token<ChoPrompts>("ask");

@Controller({ dependencies: [ASK] })
class Exports {
  constructor(readonly ask: ChoPrompts) {}

  @Help("Export a catalog to a file")
  @Catch((error) => {
    if (isChoError(error, "CHO_PROMPT_CANCELLED")) {
      console.error("Cancelled: nothing was exported.");
      return 130; // the exit code of a command that was interrupted
    }
    if (isChoError(error, "CHO_PROMPT_NO_TERMINAL")) {
      console.error("Not a terminal: pass --name and --format.");
      return 2;
    }
    console.error(error);
    return 1;
  })
  @Action("export", {
    string: ["name", "format"],
    describe: { name: "Catalog name", format: "json or csv" },
  })
  async export({ args }: ChoCommandContext) {
    const name = args.name ?? await this.ask.text({
      message: "Catalog name",
      default: "central",
      validate: (value) =>
        /^[a-z]+$/.test(value) ? undefined : "Lower case letters only",
    });
    const format = args.format ?? await this.ask.select({
      message: "Export format",
      choices: [
        { value: "json", label: "JSON", hint: "For another application" },
        { value: "csv", label: "CSV", hint: "For a spreadsheet" },
      ],
    });
    console.log("Exported " + name + "." + format);
  }
}

@Module({
  providers: [provider({ provide: ASK, factory: () => createPrompts() })],
  controllers: [Exports],
})
export class ExportModule {}

export const createApp = () =>
  ChoCommand.create(ExportModule, { name: "library" });
