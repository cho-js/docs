import { Controller, Injector, Module } from "@chojs/core/di";
import { JOB, Job } from "./job.ts";

@Controller()
class CatalogJobs {
  @Job("refresh")
  refresh() { console.log("Catalog refreshed"); }

  @Job("reindex")
  reindex() { console.log("Catalog reindexed"); }
}

@Module({ controllers: [CatalogJobs] })
class Library {}

const injector = new Injector(Library);
try {
  const jobs = new Map<string, () => Promise<void>>();
  for (const node of injector.controllers()) {
    for (const method of node.meta.methods) {
      const job = method.meta[JOB];
      if (typeof job !== "string") continue;
      if (jobs.has(job)) throw new Error("Duplicate job: " + job);
      jobs.set(job, async () => {
        const instance = await injector.resolve(node.token, node.owner);
        await instance[method.name]();
      });
    }
  }

  console.log("Jobs: " + [...jobs.keys()].join(", "));
  const refresh = jobs.get("refresh");
  if (!refresh) throw new Error("Missing refresh job");
  await refresh();
} finally {
  await injector.dispose();
}
