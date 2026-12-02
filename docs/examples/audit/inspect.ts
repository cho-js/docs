import { printEndpoints } from "@chojs/dev";
import { AuditModule } from "./app.ts";

printEndpoints(AuditModule, { types: ["command"] });
