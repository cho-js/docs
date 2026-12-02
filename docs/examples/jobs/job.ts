import {
  add_to_metadata_object, type ChoMethodDecorator, decorated_method,
} from "@chojs/core/di";

export const JOB = Symbol.for("library.jobs.name");

export function Job(name: string): ChoMethodDecorator {
  if (!name.trim()) throw new Error("A job needs a name");
  return (target, context, descriptor) => {
    const method = decorated_method("@Job()", target, context, descriptor);
    if (method.static || method.private || typeof method.name !== "string") {
      throw new Error("@Job() requires a public instance method");
    }
    add_to_metadata_object(method.meta, { [JOB]: name });
  };
}
