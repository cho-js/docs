import { confirm, isInteractive, select, text } from "@chojs/prompt";

if (isInteractive()) {
  const name = await text({
    message: "Catalog name",
    placeholder: "central",
    validate: (value) => value.trim() ? undefined : "Enter a catalog name",
  });
  const format = await select({
    message: "Export format",
    choices: [
      { value: "json", label: "JSON", hint: "For another application" },
      { value: "csv", label: "CSV", hint: "For a spreadsheet" },
    ],
    default: "csv",
  });
  if (await confirm({ message: "Continue with export?", default: false })) {
    console.log(name, format);
  }
} else {
  console.error("Not a terminal: nobody can answer.");
}
