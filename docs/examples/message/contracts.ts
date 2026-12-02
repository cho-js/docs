import { contract } from "@chojs/message";

const nonemptyText = {
  parse(value: unknown): string {
    if (typeof value !== "string" || !value.trim()) throw new Error("Expected text");
    return value.trim();
  },
};

export const LocateCopy = contract({
  topic: "books.locate",
  request: nonemptyText,
  reply: nonemptyText,
});
