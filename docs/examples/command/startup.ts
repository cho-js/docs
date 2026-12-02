import {
  Action, ChoCommand, Controller, isChoError, Module,
} from "@chojs/command";

@Controller()
class Catalog {
  @Action("label")
  label() {}
}

@Controller()
class Labels {
  @Action("label")
  print() {}
}

@Module({ controllers: [Catalog, Labels] })
class Library {}

try {
  ChoCommand.create(Library);
} catch (error) {
  if (!isChoError(error, "CHO_COMMAND_DUPLICATE_ACTION")) {
    throw error;
  }
  console.error(error.code + ": " + error.message);
}
