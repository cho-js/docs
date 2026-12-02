---
description: "在本地 Kafka 消息代理上检查 chō 适配器如何处理失败的记录，读取它的死信，并查看消费者组已提交的偏移量。"
---

# 验证 Kafka 的投递与重试

内存中的订阅测试覆盖不到重试、死信和已提交的偏移量，这些部分要用本地消息代理来检查。本篇演练接着 [从 Kafka 消费库存事件](/zh/message/kafka) 往下做。它发送一条处理函数接受的记录和一条处理函数拒绝的记录，然后查看适配器提交了什么。

## 1. 从 Kafka 页面开始 {#_1-start-from-the-kafka-page}

完成 Kafka 页面的第 1 到第 4 步。做完后，下面三样东西已经在运行或已经就位：

- 消息代理 `cho-docs-kafka`，位于 `127.0.0.1:9092`，它的日志里有 `Kafka Server started` 这一行；
- 主题 `books.received` 和 `books.received.failed`，各有一个分区，这样下文的偏移量容易对照；
- `worker.ts`，以消费者组 `inventory`、`retries: 2` 和 `deadLetter: (topic) => topic + ".failed"` 运行，并且已经打印出 `Reading books.received`。

本页的数字对应一个全新的主题。如果你在 Kafka 页面的第 5 步发布过消息，下文的每个偏移量都要加上已经发送的记录数。

## 2. 发布一条有效和一条无效的到货记录 {#_2-publish-a-valid-and-an-invalid-shipment}

```sh
printf '%s\n' '{"isbn":"9780140268867"}' '{"isbn":17}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

worker 为第一条记录打印一行。

```text
Received 9780140268867 on books.received
```

第二条记录没有通过处理函数的检查。在 `retries: 2` 下，它先被尝试一次，再重试两次，每次间隔 500 ms，并且什么也不打印。随后适配器把它发布到 `books.received.failed`。读取这条死信：

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server localhost:9092 --topic books.received.failed \
  --from-beginning --max-messages 1 --property print.headers=true
```

你应该看到原始的 `{"isbn":17}` 载荷和诊断用的消息头，其中有 `cho-topic:books.received`、`cho-group:inventory`、`cho-attempts:3` 和 `cho-error:Expected a string isbn`。适配器在死信发布之后才提交源记录。

## 3. 查看消费者组的进度 {#_3-inspect-the-group-s-progress}

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-consumer-groups.sh \
  --bootstrap-server localhost:9092 --describe --group inventory
```

对于只有这两条记录的全新主题，等待 `CURRENT-OFFSET` 变为 `2`、`LAG` 变为 `0`。用 Ctrl+C 停止 worker，再用同一个消费者组启动它。它打印 `Reading books.received`，但没有 `Received` 行：这两条记录的偏移量已经提交，而 `from: "earliest"` 只对没有已提交偏移量的消费者组生效。新的有效记录一到达就会被处理。

偏移量前进，说明一条记录已经结算，要么已处理，要么成了死信。它不能说明处理函数的写入是否成功。除了已提交的位置，还要检查副作用或死信主题。

## 4. 死信没有到达时 {#_4-when-the-dead-letter-does-not-arrive}

如果死信消费者一直等待而不打印，按顺序检查以下几项：

- worker 的 `brokers` 地址和它的 `groupId`。
- 错误处理函数。如果 [`@Catch`](/api/message#symbol-Catch) 或 `onError` 用 `true` 或一个备用回复结算了错误，重试和死信都会被跳过：记录按已处理提交。
- worker 的终端。没有 `deadLetter` 选项时，或者死信无法发送时，消费者以 [`CHO_KAFKA_NO_DEAD_LETTER`](/zh/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER) 或 [`CHO_KAFKA_DEAD_LETTER_FAILED`](/zh/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED) 停止，进程以该错误结束。

要看到每一次尝试，请打开调试日志再启动 worker。变量见 [跟踪路由、注入和投递](/zh/reference/debugging)。

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:message,cho:kafka deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:message,cho:kafka npx tsx worker.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:message,cho:kafka bun run worker.ts
```

:::

停止 worker，然后运行 `docker stop cho-docs-kafka`，丢弃本地消息代理及其数据。

## 在你的运行时上检查适配器 {#check-the-adapter-on-your-runtime}

本节是可选的，并且需要 chō 的代码仓库，因为适配器的测试不在已发布的包里。这些测试针对真实的消息代理，覆盖已提交的偏移量、重试、分区内的顺序和消费者组的再均衡。chō 的 CI 在 Node.js 上运行它们。在 Deno 或 Bun 上依赖这个适配器之前，或者升级客户端库之后，请自己运行一遍。

```sh
git clone https://github.com/cho-js/cho.git
cd cho
deno install
tools/brokers.sh start kafka
```

`tools/brokers.sh` 需要 Docker，并且要求 9092 端口空闲。它启动一个名为 `cho-kafka` 的消息代理，并等到它就绪。设置 `KAFKA_BROKERS` 会开启需要消息代理的测试。Node.js 的命令要求 `tsx` 在路径中。

::: code-group

```sh [Deno]
KAFKA_BROKERS=localhost:9092 deno test --allow-all vendor/kafka/kafka_test.ts
```

```sh [Node.js]
KAFKA_BROKERS=localhost:9092 npx tsx --test vendor/kafka/kafka_test.ts
```

```sh [Bun]
KAFKA_BROKERS=localhost:9092 bun test --timeout 120000 vendor/kafka/kafka_test.ts
```

:::

运行 `tools/brokers.sh stop` 移除测试用的消息代理。不需要消息代理的测试，以及针对真实服务器的 NATS 和 JetStream 测试，在 CI 中运行于 Node.js、Deno 和 Bun。Cloudflare Workers 有自己的 [workerd 测试任务](/zh/guide/cloudflare-workers#what-runs-in-workerd)。
