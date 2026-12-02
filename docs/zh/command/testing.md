---
description: "在 Deno、Node.js 和 Bun 上用 node:test 测试命令行应用：调用 run，断言退出码，并捕获输出。"
---

# 测试 CLI 契约

用 shell 会提供的同样的词调用 `run`，断言退出码，然后关闭应用。这样无需启动进程就能检验动作选择和解析。

本页的测试使用 `node:test` 和 `node:assert/strict`，Deno、Node.js 和 Bun 都提供它们。一个测试文件可在这三者上运行。

## 测试书架标签应用 {#test-the-shelf-label-application}

在 [构建一个书架标签 CLI](/zh/command/quick-start) 的 `app.ts` 旁边保存为 `cli_test.ts`。

<<< @/examples/command/cli_test.ts

::: code-group

```sh [Deno]
deno test cli_test.ts
```

```sh [Node.js]
npx tsx --test cli_test.ts
```

```sh [Bun]
bun test cli_test.ts
```

:::

每个测试运行器都报告一个通过的测试。四次运行的输出也随之出现：标签、`Supply a book title.`、未知动作的错误，以及 `label` 的帮助。下一节让这些输出不再出现在报告中，并对它们做断言。

测试导入的是 `app.ts`，而不是 `cli.ts`：启动器会读取测试运行器的参数并结束进程。在测试内部创建应用，并在 `finally` 中关闭它，这样即使断言失败，也会释放应用创建的东西。

## 捕获命令打印的内容 {#capture-what-a-command-prints}

命令用 `console.log` 打印。在一次运行期间替换这个函数，收集各行，然后恢复它。在 `app.ts` 旁边保存为 `output_test.ts`：

<<< @/examples/command/output_test.ts

像上面那样运行它，把文件换成 `output_test.ts`。三个测试通过，除了报告之外不打印任何内容。

- `run("label", "The Odyssey", "-s", "classics")` 把书名作为一个数组元素传入，就像 shell 对带引号的参数所做的那样。
- `run("label", "The", "Odyssey")` 是 shell 对不带引号的书名传入的内容。命令打印 `[general] The`：第二个词是另一个位置参数。这个测试把属于 shell 分词的部分与属于命令的部分区分开来。
- 诊断信息通过 `console.error` 输出。用同样的方式捕获它，以便对 `Supply a book title.` 做断言。

这个辅助函数替换的是进程范围的函数，所以这类测试要保持顺序执行。`node:test` 会逐个运行一个文件中的测试。

## 单独验证副作用 {#verify-side-effects-separately}

当打印或持久化是契约的一部分时，把一个写入器或存储注入到动作中。在测试中，用一个返回内存实现的工厂覆盖它的令牌，然后检查该实现记录了什么。这样测试无需修改进程范围的 console 就能运行。`ChoCommand.create` 的 `overrides` 选项替换已声明的提供者，无论它们在模块图中的什么位置。没有替换任何东西的覆盖是一个错误，所以过时的测试会明确地失败。[构建目录审计命令](/zh/command/file-audit#_3-replace-disk-access-in-a-test) 就是这样覆盖文件读取器的。

当被测行为是可执行文件本身时，包括它如何把状态转交给 shell，请使用子进程。

## 检查帮助创建了什么 {#check-what-help-creates}

帮助应当成功，同时不触碰任何工厂；而命令应当只创建一次它的依赖。一个统计自身调用次数的覆盖可以同时验证这两点。保存为 `lazy_test.ts`：

<<< @/examples/command/lazy_test.ts

`overdue --help` 返回 `0`，计数器保持为零。运行 `overdue` 两次只调用工厂一次。依赖于失败工厂的真实命令遵循 [报告失败和退出码](/zh/command/errors) 中的错误策略。

## 试一试：运行文件夹中的所有测试 {#try-it-run-every-test-of-the-folder}

不给出文件名时，每个测试运行器都会查找名称以 `_test.ts` 结尾的文件。

::: code-group

```sh [Deno]
deno test
```

```sh [Node.js]
npx tsx --test
```

```sh [Bun]
bun test
```

:::

有了本页的三个文件，报告以五个通过的测试结尾：

```text
ok | 5 passed | 0 failed (76ms)
```

这是 Deno 上的最后一行，其中的时间每次不同。Node.js 打印 `ℹ pass 5`，Bun 打印 `5 pass`。
