---
description: "提供者实例：固定值、接口的实现、别名、工厂和集合，都在一个可运行的文件中。"
---

# 提供值、类、别名或工厂

当使用者按类查找时，chō 直接接受把 [`@Injectable`](/api/core#symbol-Injectable) 类放在 `providers` 中。对于显式绑定，chō 只有一种提供者对象的形状。`provide` 是使用者请求的令牌，`deps` 按顺序列出输入，`factory` 返回使用者收到的值。

左列使用 NestJS 和 Angular 为这些绑定起的名字。chō 没有这些选项：每一种都是一个工厂。

| 绑定模式 | 在 chō 中 |
| --- | --- |
| `useValue` | 从一个无参数的工厂返回配置值或已有的对象 |
| `useClass` | 在公开令牌的工厂中构造选定的实现 |
| `useExisting` | 依赖原令牌，并返回解析出的对象 |
| `useFactory` | 列出输入令牌，计算或异步加载结果 |
| multi-provider，即同一个令牌下的多个提供者 | 给每个贡献项它自己的令牌，并用一个返回数组的工厂把它们收集起来 |

前四个实例为图书馆构建一个标签打印器。每个片段都属于同一个可运行的示例 `labels.ts`，[把这些实例组合起来](#wire-the-recipes-together)一节会运行它。

## 注入固定值 {#inject-a-fixed-value}

<<< @/examples/di/labels.ts#value

使用者现在可以把 `BRANCH` 作为字符串来请求。要提供一个已有的对象，在工厂中捕获它，例如 `factory: () => settings`。该声明的每个使用者都收到你提供的那个对象。

## 为接口选择实现 {#select-an-implementation-for-an-interface}

<<< @/examples/di/labels.ts#class

使用者请求 `PRINTER`，并且只依赖 `LabelPrinter`。构造由工厂负责，所以 `ShelfPrinter` 可以是一个普通的 TypeScript 类。要使用不同的实现，修改工厂。要在测试中换上一个会记录调用的打印器，用 `provider({ provide: PRINTER, factory: () => recordingPrinter })` 覆盖 `PRINTER`。[用于测试的 overrides](/zh/di/lifecycle#overrides-for-tests)

## 给已有实例第二个令牌 {#give-an-existing-instance-a-second-token}

<<< @/examples/di/labels.ts#alias

两个服务台收到同一个对象。如果在别名工厂中再构造一个 `ShelfPrinter`，还书台就会得到第二个实例。如果原对象已经注册为 `@Injectable` 类，把这个类放进 `deps`，并以同样的方式返回它的实例。

## 由其他提供者构建值 {#build-a-value-from-other-providers}

<<< @/examples/di/labels.ts#factory

chō 在调用外层函数之前解析打印器。它缓存得到的批量函数，服务台每次可以用不同的书名调用它。对于异步的初始化，工厂可以返回 promise。注入器会等待结果，再把它传给依赖它的构造函数或工厂。

## 把这些实例组合起来 {#wire-the-recipes-together}

<<< @/examples/di/labels.ts#consumer

控制器在 `dependencies` 中列出三个令牌，并按相同的顺序收到它们的值。要运行它，在[已安装 `@chojs/web` 的项目](/zh/guide/getting-started)中，把下面的完整示例复制到 `labels.ts`。

::: details 完整的 labels.ts
<<< @/examples/di/labels.ts
:::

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

```text
Central | The Odyssey
true
```

第一行是标签。第二行确认两个打印器令牌解析为同一个实例。在 Deno 上，`--allow-env` 让 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。没有这个标志，Deno 会停下来请求权限。

## 收集多个实现 {#collect-several-implementations}

对于要向两台**不同**设备打印的服务台，给每台设备它自己的绑定。在一个带类型的集合的工厂中同时请求两者。在 `labels.ts` 中，把这些声明放在控制器之前，并把这两个提供者加到 `Library` 的 `providers` 中。

```ts
const ARCHIVE_PRINTER = token<LabelPrinter>("archive printer");
const ALL_PRINTERS = token<readonly LabelPrinter[]>("all printers");

const archivePrinterProvider = provider({
  provide: ARCHIVE_PRINTER,
  deps: [BRANCH],
  factory: (branch) => new ShelfPrinter(branch + " archive"),
});
const allPrintersProvider = provider({
  provide: ALL_PRINTERS,
  deps: [PRINTER, ARCHIVE_PRINTER],
  factory: (desk, archive) => [desk, archive],
});
```

注入 `ALL_PRINTERS`，按声明的顺序遍历这些设备。在一个模块中把同一个令牌注册两次属于重复声明，chō 会在启动时以 `CHO_CORE_DUPLICATE_TOKEN` 拒绝它。当贡献项位于不同的模块中时，导出每个令牌，并在声明集合的地方导入这些模块。[跨模块共享提供者](/zh/di/modules)

## 试一试：别名还是第二个实例 {#try-it-an-alias-or-a-second-instance}

在 `labels.ts` 中，让别名构造它自己的打印器。把 `returnsPrinterProvider` 的 `deps` 和 `factory` 两行替换为：

```ts
  factory: () => new ShelfPrinter("Returns"),
```

用同样的命令再次运行文件。输出变为：

```text
Central | The Odyssey
false
```

现在两个令牌持有两个打印器。当两个名字必须指向同一个对象时，像修改之前那样使用别名；当它们不能指向同一个对象时，使用带有自己工厂的第二个令牌。
