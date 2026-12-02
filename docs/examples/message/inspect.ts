import { endpoints, printEndpoints } from "@chojs/dev";
import { Library } from "./app.ts";

printEndpoints(Library, { types: ["message"] });
const shipment = endpoints(Library).find(
  (endpoint) => endpoint.type === "message" && endpoint.topic === "books.received",
);
console.log(shipment?.middlewares, shipment?.errorHandler);
