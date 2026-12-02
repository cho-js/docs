---
description: "用带类型的令牌和工厂提供者，为注入器提供字符串、接口实现或异步构建的值。"
---

# 用令牌和工厂提供值

**提供者**声明注入器如何为一个令牌获得值。直接注册一个类，它就同时充当令牌和构造函数。使用 `provider({ provide, deps, factory })` 由工厂提供值。调用 `provider()` 创建声明。注入器在解析该声明时调用工厂。

对于配置字符串、接口实现，或同一个类的两个分别配置的客户端这样的值，使用带类型的令牌。导出并复用同一个令牌对象。两次调用 `token()` 会产生不同的键，即使描述完全相同。

## 由依赖构建提供者 {#build-a-provider-from-dependencies}

在[已安装 `@chojs/web` 的项目](/zh/guide/getting-started)中，把这个文件保存为 `labels.ts`。

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("library branch");
const LABEL_PREFIX = token<string>("label prefix");

@Injectable([LABEL_PREFIX])
class Printer {
  constructor(readonly prefix: string) {}
  label(title: string) {
    return this.prefix + " " + title;
  }
}

@Module({
  providers: [
    provider({ provide: BRANCH, factory: () => "central" }),
    provider({
      provide: LABEL_PREFIX,
      deps: [BRANCH],
      factory: (branch) => "[" + branch.toUpperCase() + "]",
    }),
    Printer,
  ],
  exports: [Printer],
})
export class LabelsModule {}

@Controller({ dependencies: [Printer] })
class Desk {
  constructor(readonly printer: Printer) {}

  @Get("label")
  label() {
    return this.printer.label("The Odyssey");
  }
}

@Module({ imports: [LabelsModule], controllers: [Desk] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/label"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env labels.ts
```

```sh [Node.js]
npx tsx labels.ts
```

```sh [Bun]
bun run labels.ts
```

:::

它打印 `[CENTRAL] The Odyssey`。在 Deno 上，`--allow-env` 让 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。没有这个标志，Deno 会停下来请求权限。

1. `provide: BRANCH` 把分馆令牌绑定到一个返回 `"central"` 的工厂。这个工厂不需要依赖，所以声明中省略了 `deps`。
2. `provide: LABEL_PREFIX` 声明第二个绑定。它的 `deps: [BRANCH]` 告诉注入器解析分馆，并把这个字符串作为第一个参数传给工厂。结果是 `"[CENTRAL]"`。
3. 模块的 `providers` 列表中的 `Printer` 把这个类注册在它自己的令牌下。`@Injectable([LABEL_PREFIX])` 声明它的构造函数参数。得到的实例每次运行 `label(title)` 方法时都使用这个前缀。
4. `Desk` 通过 `dependencies: [Printer]` 接收打印器。它的模块导入 `LabelsModule`，后者导出打印器，并把两个令牌保持为私有。

工厂也可以返回 promise。注入器会等待解析出的值，再把它传给依赖它的工厂或构造函数。

## 让声明与使用者匹配 {#match-the-declaration-to-the-consumer}

| 使用者 | 在哪里声明输入 | 由什么接收值 |
| --- | --- | --- |
| 提供者类 | `@Injectable([A, B])` | 构造函数 |
| 控制器或模块 | 装饰器选项中的 `dependencies: [A, B]` | 构造函数 |
| 工厂提供者 | `provider({...})` 中的 `deps: [A, B]` | 工厂函数 |

对于三个构造函数参数，按相同的顺序列出全部三个令牌。TypeScript 能发现不兼容的类型。两个字符串令牌的值类型相同，所以它们的相对顺序仍需人工核对。使用带类型的令牌来推断值的类型。Symbol 也可以用作运行时的键。

要在测试中替换其中某个声明，在 [`overrides`](/zh/di/lifecycle#overrides-for-tests) 中传入一个使用原 `provide` 令牌的提供者。

NestJS 和 Angular 把它们的提供者形式命名为 `useValue`、`useClass`、`useExisting` 和 `useFactory`，并把同一个令牌下的多个提供者称为 multi-provider。chō 只有 `factory` 这一种形式。[提供值、类、别名或工厂](/zh/di/recipes/bindings) 给出了每一种的等价写法。

## 令牌和依赖的规则 {#rules-of-tokens-and-dependencies}

- **字符串不是令牌**。两个包可能选中同一个字符串。令牌是一个类、一个由 `token<T>()` 创建的值，或一个 symbol。`@Injectable(["branch"])` 无法通过编译，在运行时装饰器会抛出 `CHO_CORE_INVALID_OPTION`，消息为 `all dependencies must be classes, symbols or injection tokens: "branch"`。
- **每个依赖都是必需的**。没有可选依赖。没有任何提供者的令牌会让应用在启动时停止，并报告 [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/zh/di/overview#read-a-wiring-error)。对于可能不存在的值，提供一个默认值。
- **把列表写在装饰器里**。编译器对照写成 `@Injectable([A, B])` 或 `dependencies: [A, B]` 的列表检查构造函数，所以两个不同类型的顺序写错就无法通过编译。保存在变量中的列表不会被检查，例如 `const deps = [B, A]` 和 `@Injectable(deps)`。
- **每个声明一个值**。注入器只调用一次工厂或构造函数，并把同一个值交给每个使用者。[共享实例或每次操作创建一个](/zh/di/recipes/lifetimes) 说明如何得到一个新对象。

## 试一试：从环境中读取分馆 {#try-it-read-the-branch-from-the-environment}

提供者改变时，使用者不需要改变。在 `labels.ts` 中，把 `env` 加到从 `@chojs/web` 的导入里，并把第一个提供者换成读取部署设置的提供者：

```ts
provider({ provide: BRANCH, factory: () => env("BRANCH") ?? "central" }),
```

::: code-group

```sh [Deno]
BRANCH=east deno run --allow-env labels.ts
```

```sh [Node.js]
BRANCH=east npx tsx labels.ts
```

```sh [Bun]
BRANCH=east bun run labels.ts
```

:::

它打印 `[EAST] The Odyssey`，不设置这个变量时仍打印 `[CENTRAL] The Odyssey`。如果获取设置需要 I/O，从工厂返回一个 promise。使用者收到的是解析出的值。
