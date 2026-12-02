---
aside: false
description: "أي حزم chō تعمل على Deno و Node.js و Bun و Cloudflare Workers، وكيف يُختبر كل ادعاء."
---

<script setup>
import CompatibilityTable from '../../.vitepress/theme/CompatibilityTable.vue'
</script>

# التوافق مع بيئات التشغيل

<CompatibilityTable />

[تقرير التوافق في مستودع الـ framework](https://github.com/cho-js/cho/blob/main/compatibility.html) · [تشغيل chō على منصّتك](/ar/guide/runtimes) · [إضافة نقطة نهاية WebSocket](/ar/web/websockets)

## تغطية أنظمة التشغيل {#operating-system-coverage}

إلى جانب مهام Linux، يعرّف سير عمل CI مهمتين على macOS و Windows تختبران CLI ومستمعي HTTP وخدمة WebSocket على Deno و Node.js و Bun. وتختبر المهمتان كذلك CLI المحزّم على npm. وتختبر مهمة macOS إضافةً إلى ذلك الأسئلة التفاعلية في طرفية حقيقية. تعمل مهمة Kafka مع وسيط رسائل حقيقي على Node.js في Linux فقط. على Deno و Bun محوّل Kafka مُختبَر وليس موعودًا به: تنجح اختباراته هناك مع وسيط رسائل، لكن CI لا يشغّلها ([الملاحظة 16 في الجدول](#note-16)). [سير عمل CI](https://github.com/cho-js/cho/blob/main/.github/workflows/ci.yml)
