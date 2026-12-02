import {
  Controller, Middlewares, Module, ReplyError, Subscribe, validate,
} from "@chojs/message";
import { LocateCopy } from "./contracts.ts";

@Middlewares(validate())
@Controller({ topic: "books" })
class Shelves {
  private readonly shelves = new Map([["copy-17", "B2"]]);

  @Subscribe(LocateCopy)
  locate(copy: string): string {
    const shelf = this.shelves.get(copy);
    if (shelf === undefined) throw new ReplyError(404, "Unknown copy");
    return shelf;
  }
}

@Module({ controllers: [Shelves] })
export class Shelving {}
