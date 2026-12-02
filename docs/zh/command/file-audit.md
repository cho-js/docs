---
description: "构建一个单命令 CLI，审计目录文件中的重复标识符，并在不读取磁盘的情况下测试它。"
---

# 构建目录审计命令

如果两条记录使用相同的标识符，目录导入就应该停止。编写一个 CLI 来检查文件，并报告适合 shell 脚本使用的状态码。然后在不读取文件系统的情况下测试重复检测。同样的文件可以在 Deno、Node.js 和 Bun 上运行。

本教程把前面各页逐一介绍的内容组合起来。如果某个术语是新的，先阅读它所在的页面：

| 这里用到 | 介绍于 |
| --- | --- |
| `@Main`，一个隐式命令 | [选择命令布局](/zh/command/commands) |
| `token` 和 `provider`，一个非类的值 | [用令牌和工厂提供值](/zh/di/providers) |
| `overrides`，测试中提供者的替代品 | [测试 CLI 契约](/zh/command/testing) |
| 启动器 `cli.ts` 和安装命令 | [构建一个书架标签 CLI](/zh/command/quick-start) |

## 1. 注入输入操作 {#_1-inject-the-input-operation}

在已安装 `@chojs/command` 的目录中，把下面的内容保存为 `app.ts`。输入文件的每个非空行包含一个标识符。命令通过 `READ_CATALOG` 令牌获得一个读取这些标识符的函数。

<<< @/examples/audit/app.ts

1. `READ_CATALOG` 命名了一个异步返回 ID 数组的函数。控制器把这个令牌声明为它的构造函数依赖。
2. 在 `factory: () => async () => …` 中，注入器调用一次外层函数来获得读取函数。每次调用 `this.read()` 都会打开当前文件并读取最新内容。`readFile` 来自 `node:fs/promises`，三个运行时都提供它。
3. 可执行程序运行时，`@Main()` 选择 `check`。`seen` 属于本次调用，所以同一个应用的两次运行从各自独立的集合开始。
4. 重复分支写出一条诊断信息并返回 `1`。执行到末尾则打印计数并返回 `0`，启动器把它转交给 shell。

## 2. 把状态码暴露给 shell {#_2-expose-the-status-to-the-shell}

在 `app.ts` 旁边把启动器保存为 `cli.ts`。它就是书架标签教程的启动器，没有改动：两个示例都导出一个 `createApp` 函数。

<<< @/examples/audit/cli.ts

在 POSIX shell 中运行以下命令：

::: code-group

```sh [Deno]
printf 'A17\nB21\n' > catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
printf 'A17\n' >> catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
echo $?
```

```sh [Node.js]
printf 'A17\nB21\n' > catalog.txt
npx tsx cli.ts
printf 'A17\n' >> catalog.txt
npx tsx cli.ts
echo $?
```

```sh [Bun]
printf 'A17\nB21\n' > catalog.txt
bun run cli.ts
printf 'A17\n' >> catalog.txt
bun run cli.ts
echo $?
```

:::

```text
Checked 2 identifiers
Duplicate identifier: A17
1
```

第一次调用打印 `Checked 2 identifiers`。第二次在 stderr 上报告 `Duplicate identifier: A17`，并以状态码 `1` 退出。[`@Main`](/api/command#symbol-Main) 直接接收这次调用，所以没有 `audit` 这个动作词。

在 Deno 上，`--allow-read=catalog.txt` 让读取函数打开这一个文件，`--allow-env` 让 chō 读取它的两个调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。缺少其中任何一个标志，Deno 都会停下来请求权限。

## 3. 在测试中替换磁盘访问 {#_3-replace-disk-access-in-a-test}

保存为 `audit_test.ts`。替代品在内存中提供文件内容，所以测试不读取任何目录文件，也不需要读取权限。

<<< @/examples/audit/audit_test.ts

::: code-group

```sh [Deno]
deno test audit_test.ts
```

```sh [Node.js]
npx tsx --test audit_test.ts
```

```sh [Bun]
bun test audit_test.ts
```

:::

两个测试通过。失败用例和通过用例之间只有假读取函数的数据不同，两者都通过 `run([])` 运行真正的 `check` 方法，这正是启动器所做的调用。重复检测和测试都不依赖文件系统 API。

## 试一试：审计一个不存在的文件 {#try-it-audit-a-missing-file}

删除 `catalog.txt` 并再次运行启动器。读取函数拒绝，没有声明错误处理函数，chō 打印错误，状态码为 `1`：

```console
$ rm catalog.txt
$ deno run --allow-env --allow-read=catalog.txt cli.ts
Error: ENOENT: no such file or directory, open 'catalog.txt'
$ echo $?
1
```

使用 Node.js 时写 `npx tsx cli.ts`，使用 Bun 时写 `bun run cli.ts`。要给这种失败指定它自己的状态码和消息，在 `ChoCommand.create` 中添加 `onError`，如 [报告失败和退出码](/zh/command/errors) 所示。
