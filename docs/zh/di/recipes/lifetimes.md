---
description: "三个实例：共享的服务、每次调用一个新对象、每个 HTTP 请求一个对象，并附带可在三种运行时上运行的检查。"
---

# 共享实例或每次操作创建一个

每个注入器为每个提供者声明缓存一个值。要共享一个对象，注册它的类，或注册一个返回该对象的工厂。要每次操作创建一个对象，注册一个返回创建函数的工厂。

| 期望的生命周期 | 注册什么 | 对象在哪里创建 |
| --- | --- | --- |
| 共享的服务（单例） | 服务类，或返回其实例的工厂 | 在 chō 解析该声明时创建一次 |
| 按需新建（瞬态） | 一个构造该对象的函数 | 每次使用者调用被注入的函数时 |
| 在一个 HTTP 请求内共享 | 同一个创建函数，加上一个路由中间件 | 在中间件中为匹配的请求创建一次 |

## 在多个功能之间共享一个服务 {#share-one-service-across-features}

在一个拥有它的模块中注册服务，导出它的令牌，并在需要它的地方导入该模块。使用者共享拥有方声明所缓存的实例。在第二个模块中再次声明这个类会创建另一个实例。[跨模块共享提供者](/zh/di/modules) 展示了完整的注册方式。

## 按需创建新对象 {#create-a-fresh-object-on-demand}

`NEW_SLIP` 令牌标识一个创建借书单的函数。使用者只收到这个函数一次，并在每次事务开始时调用它。

<<< @/examples/di/slips.ts#creator

外层函数为该提供者声明运行一次。内层函数在使用者每次调用 `newSlip()` 时运行。两次调用产生两张不同的借书单，即使在同一个请求中也是如此。对于拥有资源的对象，调用方还必须自己安排清理。chō 跟踪的是提供者的结果，在这里就是创建函数。

## 在一个 HTTP 请求内共享对象 {#share-the-object-for-one-http-request}

在中间件中调用创建函数，并把借书单存到 `ctx.state` 上。控制器读取的是同一张借书单。响应体和 `X-Slip-Id` 头会保持一致，请求重叠时也是如此。

<<< @/examples/di/slips.ts#request

把 `slipProvider` 和 `OpenSlip` 注册在 `providers` 下，把 `Checkout` 注册在 `controllers` 下。`Symbol` 标识请求状态映射中的条目。`NEW_SLIP` 是共享的创建函数的 DI 令牌。对于消息消费者，把同样的模式用在投递上下文上，就能在一次投递期间共享一个值。[读取并处理一次投递](/zh/message/handlers)

::: details 完整的 app.ts
<<< @/examples/di/slips.ts
:::

要试一试，在[已安装 `@chojs/web` 的项目](/zh/guide/getting-started)中把完整示例保存为 `app.ts`。把下面的内容保存在它旁边，命名为 `check.ts`。

```ts
import assert from "node:assert/strict";
import { createApp } from "./app.ts";

const app = await createApp();
try {
  async function readSlip() {
    const response = await app.handler(new Request("http://library.test/slip"));
    assert.equal(response.status, 200);
    const { id } = await response.json();
    assert.equal(id, response.headers.get("X-Slip-Id"));
    return id;
  }
  const [first, second] = await Promise.all([readSlip(), readSlip()]);
  assert.notEqual(first, second);
  console.log("two requests, two slips");
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

它打印 `two requests, two slips`。断言通过时不打印任何内容。如果有一个失败，运行会在这一行之前以 `AssertionError` 结束。在 Deno 上，`--allow-env` 让 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。没有这个标志，Deno 会停下来请求权限。

两个请求相互重叠，每个响应都在响应体和头中带有它自己那张借书单的 ID。中间件为每个请求创建了一张借书单，控制器从请求的状态中读取的正是这一张。
