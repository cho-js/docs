---
description: "在一个隐式的 @Main 命令和具名的 @Action 命令之间做选择，并了解名称、分组和继承命令的规则。"
---

# 选择命令布局

当可执行程序直接接受参数时，使用 [`@Main`](/api/command#symbol-Main)，例如 `library "The Odyssey"`。当第一个词用来选择子命令时，使用 `@Action("label")`，例如 `library label "The Odyssey"`。

## 一个隐式命令 {#one-implicit-command}

在已安装 `@chojs/command` 的项目中保存为 `count.ts`（安装命令见 [构建一个书架标签 CLI](/zh/command/quick-start)）。

<<< @/examples/command/count.ts

::: code-group

```sh [Deno]
deno run --allow-env count.ts a b
```

```sh [Node.js]
npx tsx count.ts a b
```

```sh [Bun]
bun run count.ts a b
```

:::

每条命令都打印 `main: 2`。`Count` 注册在模块的 `controllers` 列表中，`ChoCommand.create` 接收的就是这个模块。上下文把该命令标识为 `"main"`。所有位置参数都保留给处理函数：没有任何词被当作命令名，所以 `count.ts label x` 同样打印 `main: 2`。`@Main` 的第一个参数声明命令的标志，和 `@Action` 的第二个参数一样：`count.ts -q a b` 什么也不打印。[编写与 CLI 一致的帮助](/zh/command/help#a-single-command) 展示 `count.ts --help` 打印的内容。在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，而不会让 Deno 停下来询问。

## 具名动作 {#named-actions}

在每个公有实例方法上使用 `@Action(name, flags?)`，并注册它的控制器。动作收到的参数中已去掉匹配到的名称。[构建一个书架标签 CLI](/zh/command/quick-start) 展示了完整的动作、模块和进程入口。

一个命令应用必须声明一个 `@Main`，或者一个或多个具名动作，二者选其一。chō 在创建时检查完整的模块图，所以被导入的模块中出现第二个 `@Main` 也会失败。控制器的普通辅助方法仍然是其实现的私有部分，除非被装饰为命令。

名称以及承载名称的方法要遵守这些规则：

- 名称是非空字符串，不含空白字符，且不以 `-` 开头。其他任何字符都允许：`x-y`、`v1.2` 和 `42` 都是名称。
- 整个应用的名称共用一个命名空间。两个动作同名，无论在哪个控制器或模块中，都是错误。
- 没有嵌套的子命令。`library shelf add` 是带位置参数 `add` 的动作 `shelf`，而不是 `shelf` 分组里的动作 `add`。
- 命令方法是名称为字符串的公有非静态方法，最多带有一个 `@Main` 或 `@Action`。

每违反一条规则都会得到一个带代码的 `ChoError`。装饰器中的错误在类定义时抛出。整个应用层面的错误由 `ChoCommand.create` 抛出。

| 错误 | 抛出者 | 代码 |
| --- | --- | --- |
| 名称为空、含空白字符或以 `-` 开头 | 装饰器 | `CHO_COMMAND_INVALID_ARGUMENT` |
| `@Main` 或 `@Action` 用在静态方法、`#private` 方法或以 symbol 命名的方法上 | 装饰器 | `CHO_COMMAND_INVALID_TARGET` |
| 同一个方法上的第二个 `@Main` 或 `@Action` | 装饰器 | `CHO_COMMAND_DUPLICATE_DECORATOR` |
| 应用中没有命令 | `ChoCommand.create` | `CHO_COMMAND_NO_COMMANDS` |
| `@Main` 和 `@Action` 同时出现 | `ChoCommand.create` | `CHO_COMMAND_MIXED_COMMANDS` |
| 多于一个 `@Main` | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_MAIN` |
| 两个动作同名 | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_ACTION` |

重复错误的消息会指出两个方法：`Duplicate @Action("label"): declared on Catalog.label and Labels.print`。[报告失败和退出码](/zh/command/errors#fail-at-startup) 展示如何检查某个代码。

## 分组和扩展命令 {#group-and-extend-commands}

控制器可以把动作分组，例如库存和报表。给每个控制器一个 [`@Help`](/api/command#symbol-Help) 标题，就能在全局帮助中把这些动作归为一组。没有标题的控制器，其动作列在 `Commands` 下。[编写与 CLI 一致的帮助](/zh/command/help) 把两种情况都打印了出来。不同的模块可以各自拥有自己的提供者，同时为同一个可执行程序贡献命令。

子类从基类继承被装饰的命令。重写的方法保留继承来的命令，除非它自己声明了一个：重写方法上的 `@Help` 或 `@Middlewares` 会追加到父类的声明之上，而它上面的 `@Action(…)` 会替换该命令。保存为 `archive.ts`：

<<< @/examples/command/archive.ts

只有 `Archive` 是控制器。它的 `list` 方法重写了基类方法，仍然响应动作 `list`：

```console
$ deno run --allow-env archive.ts list classics
Archive
Books on shelf classics
$ deno run --allow-env archive.ts
Usage: library <command> [options] [args]

Commands:
  list   List the books of a shelf
  count

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

使用 Node.js 时写 `npx tsx archive.ts`，使用 Bun 时写 `bun run archive.ts`。在控制器之间移动命令之后，检查全局帮助，以确认公开的名称和分组。

## 找到命令背后的模块 {#find-the-module-behind-a-command}

在 [构建目录审计命令](/zh/command/file-audit) 中，根模块以 `AuditModule` 导出。列出其命令的检查器在 `@chojs/dev` 中，这是一个用于开发的包：

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

在审计示例的 `app.ts` 旁边保存为 `inspect.ts`：

<<< @/examples/audit/inspect.ts

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
COMMAND
main  Audit.check  AuditModule
```

表格指出了 `Audit.check` 和拥有它的模块。检查 CLI 时传入模块类。chō 读取它们的声明时，文件读取函数和动作都不会运行。[检查应用](/zh/advanced/inspect-application)

## 试一试：混用两种布局 {#try-it-mix-the-two-layouts}

在 `count.ts` 中，导入 `Action` 并给 `Count` 添加第二个方法：

```ts
@Action("total")
total() {}
```

再次运行文件。`ChoCommand.create` 在读取任何命令行之前就抛出错误，运行时打印该错误及其堆栈：

```text
ChoError: Mixing @Main and @Action methods in the same application is not allowed
```

它的 `code` 是 `CHO_COMMAND_MIXED_COMMANDS`。从 `count` 上移除 `@Main()`，或者移除 `total`，以选定一种布局。
