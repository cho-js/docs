---
description: "把 chō 消息 worker 作为 Kafka 消费者组运行：需要创建的主题、分区内的重试、死信主题和带类型的生产者。"
---

# 从 Kafka 消费库存事件

`@chojs/vendor-kafka` 把 chō 消息应用的主题订阅到 Apache Kafka，作为一个消费者组。每次投递结算后它提交一个偏移量，在分区内重试失败的记录，并把一直失败的记录发布到死信主题。

适配器支持 Apache Kafka 3.5 到 4.2。它的客户端库 `@platformatic/kafka` 是为 Node.js 22.22 或 24.6 及以上版本编写的。在 Deno 2.9 和 Bun 1.4 上，适配器针对消息代理做过测试，但不作保证：[验证 Kafka 的投递与重试](/zh/message/kafka-check#check-the-adapter-on-your-runtime) 可以在你的运行时上运行这些测试。[Cloudflare Workers](/zh/guide/cloudflare-workers) 不运行 Kafka 消费者。

本页在本地消息代理上运行[快速开始](/zh/message/quick-start)中的库存处理函数。这些步骤需要 Docker，或者一个你自己的、位于 9092 端口的消息代理。

## 从 CLI 模板开始 {#start-with-the-cli-template}

安装了 [`cho` 命令](/zh/guide/create-workspace)之后，生成一个项目是得到可运行消费者的最短途径。下面的第 1 到第 5 步则是手工构建同样的东西。

```sh
cho new inventory --kind message --yes
cd inventory
```

默认项目是 `apps/worker`。按第 2 步启动一个消息代理并创建主题 `worker.hello`，或者把 `KAFKA_BROKERS` 设为以逗号分隔的消息代理地址列表。然后运行 `cho serve worker`。等 worker 显示它正在读取后，向 `worker.hello` 发布 `{"name":"Ada"}`，它会记录 `Hello, Ada!`。

首次运行时，模板的两个默认值值得注意：

- 它的链接器没有 `from` 选项，所以消费者组从 `"latest"` 开始。在 worker 首次启动之前发布的消息会被跳过。请在 worker 开始读取之后再发布。
- 它的链接器没有 `deadLetter` 主题。一直失败的消息在重试用尽后会让消费者停止，进程随之结束。在 worker 接触真实数据之前，请像下面的 `worker.ts` 那样加上 `deadLetter`。

对于已有的工作区，使用 `cho add events --kind message --yes` 和 `cho serve events`。项目名同时决定了消费者组（`events`）和示例主题（`events.hello`）。订阅在 `app.ts` 中。`main.ts` 中的入口创建 Kafka 链接器，启动消费者，并在收到 SIGINT 或 SIGTERM 时关闭它。这样的分离让生成的测试可以不经消息代理在本地投递消息。要再添加一个订阅，请在消息项目中[生成一个控制器](/zh/guide/generate)。

## 1. 安装适配器 {#_1-install-the-adapter}

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-kafka
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-kafka
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-kafka
```

:::

客户端库随适配器一起安装。

## 2. 启动消息代理并创建主题 {#_2-start-a-broker-and-create-the-topics}

启动一个单节点的消息代理，绑定到本地接口。

```sh
docker run -d --rm --name cho-docs-kafka -p 127.0.0.1:9092:9092 apache/kafka:4.1.0
```

当 `docker logs cho-docs-kafka` 中出现 `Kafka Server started` 这一行时，它就绪了。适配器不创建任何主题。在 POSIX shell 中创建处理函数的主题和它的死信主题：

```sh
for topic in books.received books.received.failed; do
  docker exec cho-docs-kafka /opt/kafka/bin/kafka-topics.sh \
    --bootstrap-server localhost:9092 --create --if-not-exists \
    --topic "$topic" --partitions 1 --replication-factor 1
done
```

## 3. 保存 worker {#_3-save-the-worker}

把这个文件保存为 `worker.ts`，放在快速开始的 `app.ts` 旁边。它就是快速开始结尾的那个文件。

<<< @/examples/message/worker.ts

1. `brokers` 列出最先连接的地址。`groupId: "inventory"` 是消费者组：worker 的每个实例都使用同一个，Kafka 在它们之间分配分区。
2. `from: "earliest"` 让没有已提交偏移量的消费者组从第一条保留的记录开始。重启后则从最后一个已提交的偏移量之后继续。
3. `retries: 2` 和 `retryDelay: 500` 让失败的记录留在它的分区里再尝试两次，每次间隔 500 ms。`deadLetter` 指定接收用尽重试的记录的主题。
4. `await app.start()` 建立连接并加入消费者组。如果没有消息代理应答，它会拒绝，`catch` 块随后关闭应用。

::: details 快速开始中的 `app.ts`
<<< @/examples/message/app.ts
:::

## 4. 运行 worker {#start-the-consumer}

::: code-group

```sh [Deno]
deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Reading books.received
```

在 Deno 上，客户端库加载时会读取一个文件，所以 worker 除了 `--allow-net` 还需要 `--allow-read`。`--allow-env` 让 chō 无需权限提示就能读取它的两个调试变量。连接会让进程一直运行，直到按下 Ctrl+C。

## 5. 发布一条测试消息 {#_5-publish-a-test-message}

在第二个终端中，用消息代理自带的生产者发送快速开始中的到货记录。

```sh
printf '%s\n' '{"isbn":"9780140268867"}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

worker 的终端打印出 `main.ts` 在没有消息代理时打印的那一行。

```text
Received 9780140268867 on books.received
```

随后适配器提交这条记录的偏移量。[验证 Kafka 的投递与重试](/zh/message/kafka-check) 从这里继续：它发布一条处理函数拒绝的记录，读取它的死信，并查看消费者组的偏移量。完成后，停止 worker 并运行 `docker stop cho-docs-kafka`。

## 设置链接器选项 {#set-the-linker-options}

| 选项 | 默认值 | 作用 |
| --- | --- | --- |
| `brokers` | 必填 | 最先连接的消息代理，格式为 `host:port` |
| `groupId` | 必填 | 消费者组，即应用在 Kafka 中的名字 |
| `clientId` | `groupId` 的值 | 此客户端在消息代理日志中的名字 |
| `from` | `"latest"` | 消费者组在从未读过的主题中从哪里开始：`"earliest"` 或 `"latest"` |
| `retries` | `3` | 失败的记录再尝试多少次 |
| `retryDelay` | `1000` | 重试前等待的毫秒数：一个数字，或一个以重试序号为参数的函数，第一次重试为 `1` |
| `deadLetter` | 无 | 死信的主题：一个名字，或一个以源主题为参数的函数 |
| `concurrency` | `1` | 同时有记录在运行的分区数 |
| `onFatal` | 抛出该错误 | 在消费者自行停止之后调用 |
| `client` | 无 | 客户端库的连接选项：`tls`、`sasl`、`connectTimeout` 等 |
| `consume` | 无 | 客户端库的其他消费者选项：`sessionTimeout`、`maxBytes`、`maxWaitTime` 等 |

缺少选项或选项有误时，构造函数抛出 [`CHO_KAFKA_INVALID_OPTION`](/zh/reference/error-codes#CHO_KAFKA_INVALID_OPTION)，未知的选项则抛出 `CHO_CORE_UNKNOWN_OPTION`。在 `from: "latest"` 下，新的消费者组不会读取它首次启动之前发送的记录。

TLS 和 SASL 在 `client` 中设置。chō 的测试使用明文连接，所以 TLS、SASL 和压缩在任何运行时上都没有经过测试。

```ts
new KafkaLinker({
  brokers: ["kafka-1:9093", "kafka-2:9093"],
  groupId: "inventory",
  retryDelay: (retry) => 500 * 2 ** retry, // 1 s, 2 s, 4 s
  deadLetter: (topic) => topic + ".failed",
  concurrency: 8,
  client: {
    tls: {},
    sasl: { mechanism: "SCRAM-SHA-512", username: "inventory", password },
  },
  consume: { sessionTimeout: 30_000 },
});
```

## 选择失败策略 {#choose-the-failure-policy}

处理函数抛出错误，并且没有错误处理函数结算它，这次投递就失败了。Kafka 无法拒绝单条记录：消费者提交的是分区中的一个位置，该位置之前的一切都算完成。因此适配器按以下顺序决定。

1. **原地重试这条记录**，共 `retries` 次，每次间隔 `retryDelay`。这期间分区会等待，从而保持顺序。
2. **然后这条记录成为死信。** 它被发布到 `deadLetter` 主题，它的偏移量被提交。分区继续前进。
3. **没有 `deadLetter` 时，消费者停止**，错误为 [`CHO_KAFKA_NO_DEAD_LETTER`](/zh/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER)。偏移量没有提交，所以应用再次启动时这条记录会被再次投递。死信无法发送时也是如此：[`CHO_KAFKA_DEAD_LETTER_FAILED`](/zh/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED)。

被 [`validate()`](/zh/message/arguments) 拒绝的记录，也就是以 [`CHO_MESSAGE_INVALID_MESSAGE`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) 拒绝的投递，会跳过第 1 步，立即成为死信。本页的库存处理函数抛出的是它自己的 `TypeError`，所以会经过重试。

错误处理函数会在适配器看到失败之前结算一条记录。返回 `true` 或备用回复的 [`@Catch`](/api/message#symbol-Catch) 让投递以已处理结束：偏移量被提交，没有重试，也没有死信。规则见 [决定失败的投递是否已结算](/zh/message/error-handling)。

死信就是原样的记录，包括键、值和消息头，另外加上这些消息头：`cho-topic`、`cho-partition`、`cho-offset`、`cho-group`、`cho-attempts` 和 `cho-error`。它们的名字以 `DEAD_LETTER_HEADERS` 导出。死信主题不能是记录本身所在的主题：否则 `ChoMessage.create` 会以 `CHO_KAFKA_INVALID_DEAD_LETTER` 停止。

## 用已链接的生产者发布 {#publish-with-the-linked-producer}

Kafka 没有回复。处理函数返回的内容会被丢弃，`client.request` 以 [`CHO_MESSAGE_NO_REPLIES`](/zh/reference/error-codes#CHO_MESSAGE_NO_REPLIES) 拒绝。其他服务需要的结果应当是一条独立的记录。

对于[带类型的事件](/zh/message/contracts)，把 `KafkaLinker` 保存在一个常量中，并在 `linker.sender` 之上构建一个 `ChoMessageClient`。把这个文件保存为 `publish.ts`。它是一个只负责发送的进程。

<<< @/examples/message/kafka-publish.ts

像运行 worker 那样运行它，只是把 `worker.ts` 换成 `publish.ts`。它打印下面的第一行，正在运行的 worker 打印第二行。

```text
Published copy-17
```

```text
Received 9780140268867 on books.received
```

- 链接器一构造出来，发送器就存在了，应用创建之后它才能发送。在那之前它以 [`CHO_KAFKA_NOT_LINKED`](/zh/reference/error-codes#CHO_KAFKA_NOT_LINKED) 拒绝。
- 生产者在发送第一条记录时建立连接。无论应用是否启动过，`app.close()` 都会关闭它，所以只负责发送的进程仍然必须调用 `close()` 来断开连接。
- `key: "copy-17"` 是 Kafka 的键。键相同的记录进入同一个分区，所以同一册书的更新保持顺序。

要从 worker 的处理函数中发布，把客户端作为提供者交给应用：[读取并处理一次投递](/zh/message/handlers#publish-a-follow-up-event-from-a-handler) 中有这个文件。客户端库的生产者也可以通过 `app.linked.instance.producer` 直接使用。它写入的是字节：键、值和消息头都是 `Buffer`。

```ts
import { Buffer } from "node:buffer";

await app.linked.instance.producer.send({
  messages: [{
    topic: "books.received",
    key: Buffer.from("copy-17"),
    value: Buffer.from(JSON.stringify({ isbn: "9780140268867" })),
  }],
});
```

`send` 兑现表示发布成功。它不表示有消费者处理了这条记录。

## 为重复投递做设计 {#design-for-redelivery}

投递是至少一次。如果应用在提交之前停止，或者记录所在的分区在此期间转移到了另一个实例，这条记录会被再次处理。提交失败会被记入日志，消费者继续运行，所以这条记录可能被再次投递。对于必须容忍第二次投递的写入，请使用稳定的事件 ID。

无论 `concurrency` 是多少，同一个分区的记录都按分区的顺序逐条处理。`concurrency` 是不同分区的记录同时运行的数量。默认值为 `1` 时，应用一次处理一条记录，等待重试的记录会挡住其他记录。Kafka 把一个分区的记录成批给出，所以当它大于 `1` 时，适配器会预读最多 1024 条记录，以找到下一个分区。

## 处理消费者的致命故障 {#handle-a-fatal-consumer-failure}

消费者在三种情况下自行停止：一条死记录没有 `deadLetter` 主题，一条死信无法发送，以及客户端库无法恢复连接。此时它完成手头的记录，关闭它的客户端，并以该错误调用 `onFatal`。前两种情况的错误，以及消费者无法再次读取其主题时的错误，是带有代码的 [`ChoError`](/api/core#symbol-ChoError)：`CHO_KAFKA_NO_DEAD_LETTER`、`CHO_KAFKA_DEAD_LETTER_FAILED` 或 `CHO_KAFKA_CONSUME_FAILED`。它的 `cause` 是处理函数或客户端的错误。

没有 `onFatal` 时，这个错误作为未捕获的异常抛出，进程随之结束，这样运行 worker 的系统会重新启动它。要做别的处理，把 `onFatal` 交给 `worker.ts` 的链接器。

```ts
new KafkaLinker({
  brokers: ["localhost:9092"],
  groupId: "inventory",
  onFatal: async (error) => {
    console.error("The Kafka consumer stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

## 查看当前的分区和偏移量 {#inspect-the-current-partition-and-offset}

在处理函数中，`ctx.key` 和 `ctx.headers` 是字符串。不是有效 UTF-8 的键或消息头会用替换字符解码，消息头重复时以最后一个为准。字节以及每一个消息头都在 `ctx.native` 中，它是一个 [`KafkaNative`](/api/vendor-kafka#symbol-KafkaNative)：客户端库的记录和尝试的序号。

```ts
import type { KafkaNative } from "@chojs/vendor-kafka";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as KafkaNative;
  attempt; //               1 the first time, 2 on the first retry
  message.partition; //     number
  message.offset; //        bigint
  message.timestamp; //     bigint, in milliseconds
  message.key; //           the bytes of the key
  message.headerEntries; // every header, as bytes, repeated ones included
}
```

读取 `ctx.native` 的处理函数只能在这个适配器上运行。使用 `app.handle` 时没有原生记录。

## 须知 {#things-to-know}

- **适配器不创建任何主题**，包括死信主题。请自己创建，或者通过消息代理的 `auto.create.topics.enable` 设置让它创建。
- **主题的名字保持不变。** chō 主题 `books.received` 就是 Kafka 主题 `books.received`。主题超过 Kafka 的上限 249 个字符时，`ChoMessage.create` 以 `CHO_KAFKA_INVALID_TOPIC` 停止。
- **墓碑记录以空值到达。** 对于没有值的记录，`ctx.value` 没有字节，`ctx.text()` 为 `""`，`ctx.json()` 为 `undefined`。
- **一个消费者组读取应用的所有主题**，一个链接器服务于一个应用。把同一个 `KafkaLinker` 传给第二个 `ChoMessage.create` 会抛出 `CHO_KAFKA_ALREADY_LINKED`。
- **`app.close()`** 停止读取，等待手头的记录，离开消费者组并断开连接。没有完成的记录不会被提交，Kafka 会再次投递它。

要查一个代码的含义，请参阅 [诊断应用故障](/zh/reference/errors)。`CHO_DEBUGLOG=cho:kafka,cho:message` 会跟踪消费者和每一次投递，如 [跟踪路由、注入和投递](/zh/reference/debugging) 所述。[兼容性报告](/zh/reference/compatibility#note-16)区分了对 Node.js 的官方支持和在 Deno 与 Bun 上经消息代理测试的运行。
