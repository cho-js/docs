import process from "node:process";
import { createApp } from "./app.ts";

const app = createApp();
let code: number;
try {
  code = await app.run(process.argv.slice(2));
} finally {
  await app.close();
}
process.exit(code);
