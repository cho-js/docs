---
description: "同一个 catalog 服务分别由 HTTP 路由、命令行动作和消息订阅调用，每个示例都在 Deno、Node.js 或 Bun 的内存中运行。"
---

# 通过 HTTP、CLI 和消息公开同一个 catalog

本例中的 HTTP、命令和消息控制器都调用 `Catalog.shelf(id)`。每个控制器从自己的输入格式中读取 ID，并把结果转换为 HTTP 响应、CLI 退出状态或消息回复。三个示例都在内存中运行。

## 为 catalog 建一个模块 {#give-the-catalog-a-module}

从一个项目目录开始：[搭建 chō 项目](/zh/guide/getting-started) 为每个运行时创建一个。本页使用三个应用包。

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
deno add jsr:@chojs/command
deno add jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web
npx jsr add @chojs/command
npx jsr add @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web
bunx jsr add @chojs/command
bunx jsr add @chojs/message
```

:::

把这段共享代码保存为 `catalog.ts`。

```ts
import { Injectable, Module } from "@chojs/web";

@Injectable()
export class Catalog {
  private readonly shelves = new Map([["42", "B2"]]);

  shelf(id: string) {
    return this.shelves.get(id);
  }
}

@Module({ providers: [Catalog], exports: [Catalog] })
export class CatalogModule {}
```

`@Injectable()` 声明了一个没有构造函数依赖的 catalog。用同一个类令牌注册并导出它，每个导入它的模块就可以在自己的控制器中请求一个 catalog。查找返回一个书架或 `undefined`，因此每个控制器可以用其调用方的语言来表达找不到书的情况。

每个应用包都导出 `Injectable` 和 `Module`，用其中一个包声明的模块可以被另一种应用导入。这个文件从 `@chojs/web` 导入它们；换成 `@chojs/command` 或 `@chojs/message` 也一样。应用不需要安装 `@chojs/core`，那是它们所基于的内部包。

下面的每个根模块都导入该模块，并声明自己的控制器。你可以独立部署它们。用这种方式创建的每个应用都拥有自己的实例。要跨进程共享可变状态，请使用外部存储。对于同一进程内的两个入口，见 [在 HTTP 和消息之间共享存储](/zh/message/with-web)。

## 把资源返回给浏览器 {#return-a-resource-to-a-browser}

保存为 `http.ts`。在这里，ID 不存在是 HTTP 层面的问题。catalog 不需要构造 HTTP 错误。

```ts
import { Args, ChoWeb, Controller, Get, HttpError, Module, Param } from "@chojs/web";
import { Catalog, CatalogModule } from "./catalog.ts";

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (shelf === undefined) throw new HttpError(404, "Unknown book");
    return { id, shelf };
  }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
class HttpRoot {}

const web = await ChoWeb.create(HttpRoot);
try {
  for (const id of ["42", "99"]) {
    const response = await web.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
} finally {
  await web.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env http.ts
```

```sh [Node.js]
npx tsx http.ts
```

```sh [Bun]
bun run http.ts
```

:::

```text
200 {"id":"42","shelf":"B2"}
404 {"error":"Unknown book"}
```

在 Deno 上，`--allow-env` 让 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。没有这个标志时，Deno 会停下来请求该权限。

`@Args(Param("id"))` 从 URL 中提取 ID。`catalog.shelf(id)` 执行共享的查找。抛出 `HttpError` 为找不到的结果指定 HTTP 状态，而成功返回的对象会成为 JSON 响应。

要通过套接字或 Fetch 事件公开同一个处理函数，请继续阅读 [在你的平台上运行 chō](/zh/guide/runtimes)。

## 向 shell 报告结果 {#report-a-result-to-the-shell}

保存为 `cli.ts`。调用方需要一行文本和一个退出状态。使用具名的字符串标志，可以原样保留 `0042` 这样的标识符。

```ts
import { Action, ChoCommand, type ChoCommandContext, Controller, Module } from "@chojs/command";
import { Catalog, CatalogModule } from "./catalog.ts";

@Controller({ dependencies: [Catalog] })
class Desk {
  constructor(readonly catalog: Catalog) {}

  @Action("locate", { string: ["id"], describe: { id: "Book identifier" } })
  locate({ args }: ChoCommandContext) {
    const shelf = typeof args.id === "string" ? this.catalog.shelf(args.id) : undefined;
    if (shelf === undefined) {
      console.error("Unknown book");
      return 1;
    }
    console.log(shelf);
    return 0;
  }
}

@Module({ imports: [CatalogModule], controllers: [Desk] })
class CommandRoot {}

const cli = ChoCommand.create(CommandRoot, { name: "library" });
try {
  console.log(await cli.run(["locate", "--id", "42"]));
} finally {
  await cli.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env cli.ts
```

```sh [Node.js]
npx tsx cli.ts
```

```sh [Bun]
bun run cli.ts
```

:::

```text
B2
0
```

`string: ["id"]` 告诉解析器如何读取该标志。动作把它的字符串值传给同一个查找。成功时，动作打印书架并返回 `0`，`run` 把它交还，最后一行将其打印出来。找不到书架时，会向 stderr 写入一条诊断信息并返回状态 `1`：把 `"42"` 换成 `"99"`，输出是 `Unknown book`，然后是 `1`。

传入 `["locate", "--help"]`，可以看到根据声明生成的界面：

```text
Usage: library locate [options] [args]

Options:
  --id <value>  Book identifier
  --help        Show this help
  --version     Show the version
0
```

对于分发的可执行文件，启动器把进程参数传给 `run`，并转发退出状态。[构建一个书架标签 CLI](/zh/command/quick-start)

## 应答另一个服务 {#answer-another-service}

保存为 `subscriber.ts`。把主题和请求/回复类型放进一个契约中，调用方服务也可以导入它。找不到书是一个领域错误，请求方可以通过代码识别它。

```ts
import {
  ChoMessage, ChoMessageClient, contract, Controller, localSender,
  Module, ReplyError, Subscribe,
} from "@chojs/message";
import { Catalog, CatalogModule } from "./catalog.ts";

const Locate = contract<string, string>({ topic: "books.locate" });

@Controller({ dependencies: [Catalog] })
class Lookups {
  constructor(readonly catalog: Catalog) {}

  @Subscribe(Locate)
  locate(id: string) {
    const shelf = this.catalog.shelf(id);
    if (shelf === undefined) throw new ReplyError(404, "Unknown book");
    return shelf;
  }
}

@Module({ imports: [CatalogModule], controllers: [Lookups] })
class MessageRoot {}

const messages = await ChoMessage.create(MessageRoot);
try {
  const client = new ChoMessageClient(localSender(messages));
  console.log(await client.request(Locate, "42"));
} finally {
  await messages.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env subscriber.ts
```

```sh [Node.js]
npx tsx subscriber.ts
```

```sh [Bun]
bun run subscriber.ts
```

:::

它打印 `B2`。

`@Subscribe(Locate)` 把方法绑定到共享的主题，并提供解码后的 JSON 字符串。请求成功时，方法返回一个书架，否则抛出公开的 `ReplyError`。本地客户端执行的 JSON 转换，与类型化调用方通过 NATS 使用的相同。请求中使用 `"99"` 时，`client.request` 以该 `ReplyError` 拒绝。这里没有任何代码捕获它，所以运行时报告 `ReplyError: Unknown book` 和一段堆栈跟踪。

当调用方成为独立的进程时，使用 [NATS 发送器](/zh/message/nats)。对于没有回复的事件，定义一个事件契约，并通过 [Kafka](/zh/message/kafka) 或 [JetStream](/zh/message/jetstream) 发布它。要接受不可信的负载，请为[共享契约](/zh/message/contracts)添加运行时校验器。
