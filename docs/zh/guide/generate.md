---
description: "用 cho generate 生成控制器、服务或模块的脚手架，读懂命令打印的内容，并自己注册新的类。"
---

# 生成控制器、服务或模块

在[用 `cho new` 创建的工作区](/zh/guide/create-workspace)中，使用 `cho generate` 为 Web、CLI 或消息应用生成一个部件的脚手架。项目的种类决定使用哪些装饰器和导入。这个命令只写入新文件，不修改任何已有文件：它打印出要添加到模块中的内容，由你决定新的类归哪个模块所有。

## 给起始项目添加一个 HTTP 端点 {#add-an-http-endpoint-to-the-starter}

在一个包含名为 `api` 的 Web 应用的工作区中，先预览一个控制器，再创建它：

```console
$ cho generate controller books --project api --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  apps/api/books.ts
  create  apps/api/books_test.ts

$ cho generate controller books --project api --yes
Created apps/api/books.ts, apps/api/books_test.ts

Nothing uses it yet. Add it to a module, as the one of apps/api/app.ts:

  import { Books } from "./books.ts";

  @Module({ controllers: [Books] })

Its test runs with the tests of the project, in apps/api:

  deno test --allow-env
```

`Created` 之后的文字就是操作说明。它指出项目的模块文件、要在其中添加的导入，以及接收这个类的选项。最后一行是针对工作区运行时的测试命令：在 Node.js 上是 `npx tsx --test`，在 Bun 上是 `bun test`。在 `apps/api/app.ts` 中添加这个导入，并把这个类追加到已有的控制器列表中：

```ts
import { Books } from "./books.ts";

// Keep the starter's HelloController declaration here.
@Module({ controllers: [HelloController, Books] })
export class AppModule {}
```

用 `cho serve api` 启动应用。原来的控制器仍然处理 `GET /`，而 `curl http://localhost:3000/books` 现在返回 `{"message":"Hello from books"}`。在 CLI 项目中，同一个生成器创建一个 `books` 动作。在消息项目中，它创建一个对 `books.hello` 的订阅。

## 选择部件及其所有者 {#choose-the-part-and-its-owner}

| 部件 | CLI 写入什么 | 它提示你添加什么 |
| --- | --- | --- |
| `controller` | 包含一个控制器和一个端点的 `<name>.ts`，以及 `<name>_test.ts` | 在某个模块中添加 `controllers: [Name]` |
| `service` | 包含一个可注入的类和一个方法的 `<name>.ts`，以及 `<name>_test.ts` | 在某个模块中添加 `providers: [Name]`，并在每个使用它的类上添加 `dependencies: [Name]` |
| `module` | 包含一个用 `@Module({})` 装饰的类的 `<name>.ts` | 在使用它的模块中添加 `imports: [Name]` |

例如，把一个服务和它的模块放在同一个功能目录下：

```sh
cho generate service bookStore --project api --path apps/api/catalog --yes
cho generate module catalogModule --project api --path apps/api/catalog --yes
```

第一条命令在 `apps/api/catalog/book-store.ts` 中写入类 `BookStore`，并附带它的测试。第二条命令在 `apps/api/catalog/catalog-module.ts` 中写入 `CatalogModule`。在 `CatalogModule` 的 `providers` 中注册 `BookStore`。如果其他模块需要注入它，还要把它加入 `exports`，然后在那些模块中导入 `CatalogModule`，就像命令针对 `apps/api/app.ts` 给出的提示那样：

```text
  import { CatalogModule } from "./catalog/catalog-module.ts";

  @Module({ imports: [CatalogModule] })
```

[跨模块共享提供者](/zh/di/modules)

## 名称、文件夹与无人值守使用 {#names-folders-and-unattended-use}

运行 `cho generate` 以交互方式回答问题，或运行 `cho help generate` 查看命令语法。使用 `--yes`（或 `-y`）时，要同时给出部件和它的名称。只有一个应用的工作区会自动选中该应用。有多个应用时，在目标应用内运行命令，或传入 `--project`。库不能作为生成目标。

名称以字母开头，可以包含字母、数字和用连字符分隔的单词，最多 64 个字符。例如，`userProfile`、`UserProfile` 和 `user-profile` 都会在 `user-profile.ts` 中生成类 `UserProfile`。不会自动添加 controller 或 service 后缀。默认的目标位置是应用的根目录。`--path` 要相对于工作区根目录给出，并且位于所选应用之内。CLI 会创建缺少的目录，并拒绝覆盖已有的文件。

## 命令会拒绝什么 {#what-the-command-refuses}

每次拒绝都会打印一行以 `Error:` 开头的信息，不写入任何内容，并以状态 1 退出。

| 你输入的内容 | 为什么被拒绝 |
| --- | --- |
| `cho generate module module` | 类名会是 `Module`，而生成的文件要从框架导入这个名称。`Action`、`Controller`、`Get`、`Help`、`Injectable` 和 `Subscribe` 也是如此。请选择一个更长的名称，例如 `catalogModule`。 |
| 在同一个文件夹中，先 `cho generate controller books`，再 `cho generate service books` | 两个部件都会是 `books.ts`。同一个功能的控制器和服务需要两个名称，或者两个文件夹。 |
| `cho generate controller 9lives` | 名称要以字母开头。 |
| 为 `api` 的部件指定 `--path libs` | 文件夹必须是项目的文件夹或它下面的某个文件夹。 |
| `--project shared`，其中 `shared` 是一个库 | 库没有 chō 的包，所以没有可导入的装饰器。 |
| 命令还有未回答的问题，又没有终端 | 在命令行上给出每个答案，或者用 `--yes` 采用默认值。部件和名称没有默认值。 |

例如：

```console
$ cho generate module module --yes
Error: The name "module": The class would be Module, a name its file imports from the framework: another name, such as usersModule

$ cho generate service books --project api --yes
Error: apps/api/books.ts exists already. Nothing was written.
```
