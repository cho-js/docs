import { createApp } from "./loans.ts";

{
  await using app = createApp();
  await app.run(["lend", "The Odyssey"]);
} // the application is closed here
console.log("done");
