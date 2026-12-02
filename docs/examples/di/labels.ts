import { ChoWeb, Controller, Get, Module, provider, token } from "@chojs/web";

// #region value
const BRANCH = token<string>("library branch");
const branchProvider = provider({ provide: BRANCH, factory: () => "Central" });
// #endregion value

// #region class
interface LabelPrinter {
  print(title: string): string;
}

class ShelfPrinter implements LabelPrinter {
  constructor(readonly branch: string) {}

  print(title: string) {
    return `${this.branch} | ${title}`;
  }
}

const PRINTER = token<LabelPrinter>("label printer");
const printerProvider = provider({
  provide: PRINTER,
  deps: [BRANCH],
  factory: (branch) => new ShelfPrinter(branch),
});
// #endregion class

// #region alias
const RETURNS_PRINTER = token<LabelPrinter>("returns desk printer");
const returnsPrinterProvider = provider({
  provide: RETURNS_PRINTER,
  deps: [PRINTER],
  factory: (printer) => printer,
});
// #endregion alias

// #region factory
const PRINT_BATCH = token<(titles: readonly string[]) => string[]>("print batch");
const batchProvider = provider({
  provide: PRINT_BATCH,
  deps: [PRINTER],
  factory: (printer) => (titles) => titles.map((title) => printer.print(title)),
});
// #endregion factory

// #region consumer
@Controller({
  route: "returns",
  dependencies: [PRINT_BATCH, PRINTER, RETURNS_PRINTER],
})
class ReturnsDesk {
  constructor(
    readonly labelsFor: (titles: readonly string[]) => string[],
    readonly printer: LabelPrinter,
    readonly returnsPrinter: LabelPrinter,
  ) {}

  @Get("label")
  label() {
    return {
      label: this.labelsFor(["The Odyssey"])[0],
      samePrinter: this.printer === this.returnsPrinter,
    };
  }
}

@Module({
  providers: [branchProvider, printerProvider, returnsPrinterProvider, batchProvider],
  controllers: [ReturnsDesk],
})
class Library {}

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/returns/label"));
  const { label, samePrinter } = await response.json();
  console.log(label);
  console.log(samePrinter);
} finally {
  await app.close();
}
// #endregion consumer
