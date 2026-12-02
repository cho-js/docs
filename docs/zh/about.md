---
description: "chō 是什么：一个开源的 TypeScript 框架，用于 HTTP API、命令行工具和消息消费者，以 MIT 许可证发布。"
---

# 关于 chō

chō 是一个开源的 TypeScript 框架，用于 HTTP API、命令行工具和消息消费者。同一个模块可以为这三种应用提供目录、数据库客户端或其他服务。每个入口自行决定如何把结果呈现给它的调用方。

chō 使用标准装饰器和显式的依赖声明。只要阅读控制器本身，就能看出它需要哪些服务。对于 HTTP，应用公开一个 Fetch 处理函数，服务器或 Cloudflare Worker 都可以调用它。[chō 的各部分如何配合](/zh/guide/introduction) · [运行时兼容性](/zh/reference/compatibility)

项目公开维护，以 MIT 许可证分发。你可以在 [chō 博客](/blog/)上阅读设计背后的故事，或浏览 [GitHub 上的框架源码](https://github.com/cho-js/cho)。
