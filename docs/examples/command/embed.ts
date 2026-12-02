import { createApp } from "./loans.ts";

const app = createApp();
try {
  console.log(await app.run(["--help"]) + " after help");
  console.log(await app.run(["lend", "The Odyssey"]) + " after lend");
  console.log(await app.run(["lend", "The Iliad"]) + " after lend");
  console.log(await app.run(["list"]) + " after list");
} finally {
  await app.close();
}
console.log(await app.run(["list"]) + " after close");
