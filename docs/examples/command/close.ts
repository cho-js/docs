import {
  Action, ChoCommand, Controller, Injectable, Module,
} from "@chojs/command";

@Injectable()
class Printer {
  [Symbol.dispose]() {
    throw new Error("The printer is jammed");
  }
}

@Controller({ dependencies: [Printer] })
class Catalog {
  constructor(readonly printer: Printer) {}

  @Action("label")
  label() {}
}

@Module({ providers: [Printer], controllers: [Catalog] })
class Library {}

const app = ChoCommand.create(Library);
await app.run(["label"]);
try {
  await app.close();
} catch (error) {
  if (!(error instanceof AggregateError)) {
    throw error;
  }
  for (const failure of error.errors) {
    console.error(failure.message + ": " + failure.cause.message);
  }
}
