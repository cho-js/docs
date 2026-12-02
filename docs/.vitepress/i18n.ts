// The languages of the site beside English, and the words of the interface in
// each. The pages of a language are in docs/<key>/, at the paths of the
// English pages. The API pages and the blog are in English only: a link to
// them from a translated page leads to the English page.

export type LocaleKey = "zh" | "ja" | "es" | "fr" | "ar";

export interface LocaleStrings {
  /** The name of the language, in the language menu. */
  label: string;
  /** The `lang` of the pages. */
  lang: string;
  /** The direction of the text, for a language written from right to left. */
  dir?: "rtl";
  description: string;
  nav: { guide: string; web: string; command: string; message: string; api: string; blog: string };
  versionMenu: { packages: string; releases: string; contributing: string };
  /**
   * The titles of the groups of the sidebars, and of the entries of pages that
   * are in English only, by their English title.
   */
  groups: Record<string, string>;
  theme: {
    outline: string;
    previous: string;
    next: string;
    lastUpdated: string;
    editLink: string;
    darkMode: string;
    lightSwitch: string;
    darkSwitch: string;
    sidebarMenu: string;
    returnToTop: string;
    langMenu: string;
    skipToContent: string;
    notFoundTitle: string;
    notFoundQuote: string;
    notFoundLink: string;
    search: string;
    searchNoResults: string;
    searchReset: string;
    searchBack: string;
    searchSelect: string;
    searchNavigate: string;
    searchClose: string;
  };
  footer: {
    home: string;
    license: string;
    documentation: string;
    guides: string;
    api: string;
    compatibility: string;
    project: string;
    about: string;
    pressKit: string;
    blog: string;
    support: string;
    contact: string;
    community: string;
  };
}

export const locales: Record<LocaleKey, LocaleStrings> = {
  zh: {
    label: "简体中文",
    lang: "zh-CN",
    description:
      "chō 是一个用于构建模块化应用的 TypeScript 框架：HTTP API、命令行工具和消息消费者，可运行在 Deno、Node.js、Bun 和 Cloudflare Workers 上。",
    nav: { guide: "指南", web: "Web", command: "命令行", message: "消息", api: "API", blog: "博客" },
    versionMenu: { packages: "JSR 上的包", releases: "发布记录", contributing: "参与贡献" },
    groups: {
      "Start here": "从这里开始",
      "Your first application": "第一个应用",
      "Concepts": "概念",
      "Dependency injection": "依赖注入",
      "DI recipes": "依赖注入实例",
      "Runtimes and deployment": "运行时与部署",
      "Migration": "迁移",
      "Start": "入门",
      "Requests": "请求",
      "Responses and connections": "响应与连接",
      "Run and describe": "运行与描述",
      "HTTP adapters": "HTTP 适配器",
      "HTTP recipes": "HTTP 实例",
      "Reference": "参考",
      "Design a command line": "设计命令行",
      "Run a command": "运行命令",
      "Build and ship": "构建与发布",
      "Subscriptions and contracts": "订阅与契约",
      "Delivery lifecycle": "投递生命周期",
      "Brokers": "消息代理",
      "Inspect and extend": "检查与扩展",
      "Applications": "应用",
      "Adapters and API documentation": "适配器与 API 文档",
      "Developer tools": "开发工具",
      "Linkers and graphs": "链接器与图",
      "Extend the framework": "扩展框架",
      "Public API and examples": "公共 API 与示例",
    },
    theme: {
      outline: "本页内容",
      previous: "上一页",
      next: "下一页",
      lastUpdated: "最后更新于",
      editLink: "编辑此页",
      darkMode: "外观",
      lightSwitch: "切换到浅色模式",
      darkSwitch: "切换到深色模式",
      sidebarMenu: "菜单",
      returnToTop: "回到顶部",
      langMenu: "切换语言",
      skipToContent: "跳转到内容",
      notFoundTitle: "页面未找到",
      notFoundQuote: "这个地址没有页面。它可能已被移动，或者尚未翻译。",
      notFoundLink: "返回首页",
      search: "搜索",
      searchNoResults: "没有找到结果：",
      searchReset: "清除搜索",
      searchBack: "关闭搜索",
      searchSelect: "选择",
      searchNavigate: "切换",
      searchClose: "关闭",
    },
    footer: {
      home: "chō 首页",
      license: "MIT 许可证",
      documentation: "文档",
      guides: "指南",
      api: "API 参考",
      compatibility: "运行时兼容性",
      project: "项目",
      about: "关于 chō",
      pressKit: "媒体资料",
      blog: "博客",
      support: "支持",
      contact: "联系",
      community: "社区",
    },
  },
  ja: {
    label: "日本語",
    lang: "ja",
    description:
      "chō はモジュール構成のアプリケーションのための TypeScript フレームワークです。HTTP API、コマンドラインツール、メッセージコンシューマーを Deno、Node.js、Bun、Cloudflare Workers で動かせます。",
    nav: { guide: "ガイド", web: "Web", command: "コマンド", message: "メッセージ", api: "API", blog: "ブログ" },
    versionMenu: { packages: "JSR のパッケージ", releases: "リリース", contributing: "コントリビュート" },
    groups: {
      "Start here": "はじめに",
      "Your first application": "最初のアプリケーション",
      "Concepts": "概念",
      "Dependency injection": "依存性注入",
      "DI recipes": "DI レシピ",
      "Runtimes and deployment": "ランタイムとデプロイ",
      "Migration": "移行",
      "Start": "入門",
      "Requests": "リクエスト",
      "Responses and connections": "レスポンスと接続",
      "Run and describe": "実行と記述",
      "HTTP adapters": "HTTP アダプター",
      "HTTP recipes": "HTTP レシピ",
      "Reference": "リファレンス",
      "Design a command line": "コマンドラインの設計",
      "Run a command": "コマンドの実行",
      "Build and ship": "ビルドと配布",
      "Subscriptions and contracts": "サブスクリプションとコントラクト",
      "Delivery lifecycle": "配信のライフサイクル",
      "Brokers": "ブローカー",
      "Inspect and extend": "調査と拡張",
      "Applications": "アプリケーション",
      "Adapters and API documentation": "アダプターと API ドキュメント",
      "Developer tools": "開発ツール",
      "Linkers and graphs": "リンカーとグラフ",
      "Extend the framework": "フレームワークの拡張",
      "Public API and examples": "公開 API とサンプル",
    },
    theme: {
      outline: "このページの内容",
      previous: "前のページ",
      next: "次のページ",
      lastUpdated: "最終更新",
      editLink: "このページを編集",
      darkMode: "外観",
      lightSwitch: "ライトモードに切り替え",
      darkSwitch: "ダークモードに切り替え",
      sidebarMenu: "メニュー",
      returnToTop: "ページの先頭へ",
      langMenu: "言語を切り替え",
      skipToContent: "本文へ移動",
      notFoundTitle: "ページが見つかりません",
      notFoundQuote: "このアドレスにページはありません。移動されたか、まだ翻訳されていない可能性があります。",
      notFoundLink: "ホームへ戻る",
      search: "検索",
      searchNoResults: "結果が見つかりません：",
      searchReset: "検索をクリア",
      searchBack: "検索を閉じる",
      searchSelect: "選択",
      searchNavigate: "移動",
      searchClose: "閉じる",
    },
    footer: {
      home: "chō ホーム",
      license: "MIT ライセンス",
      documentation: "ドキュメント",
      guides: "ガイド",
      api: "API リファレンス",
      compatibility: "ランタイム互換性",
      project: "プロジェクト",
      about: "chō について",
      pressKit: "プレスキット",
      blog: "ブログ",
      support: "サポート",
      contact: "お問い合わせ",
      community: "コミュニティ",
    },
  },
  es: {
    label: "Español",
    lang: "es",
    description:
      "chō es un framework de TypeScript para aplicaciones modulares: API HTTP, herramientas de línea de comandos y consumidores de mensajes, en Deno, Node.js, Bun y Cloudflare Workers.",
    nav: { guide: "Guía", web: "Web", command: "Comandos", message: "Mensajes", api: "API", blog: "Blog" },
    versionMenu: { packages: "Paquetes en JSR", releases: "Versiones", contributing: "Contribuir" },
    groups: {
      "Start here": "Empieza aquí",
      "Your first application": "Tu primera aplicación",
      "Concepts": "Conceptos",
      "Dependency injection": "Inyección de dependencias",
      "DI recipes": "Recetas de inyección de dependencias",
      "Runtimes and deployment": "Runtimes y despliegue",
      "Migration": "Migración",
      "Start": "Inicio",
      "Requests": "Peticiones",
      "Responses and connections": "Respuestas y conexiones",
      "Run and describe": "Ejecutar y describir",
      "HTTP adapters": "Adaptadores HTTP",
      "HTTP recipes": "Recetas HTTP",
      "Reference": "Referencia",
      "Design a command line": "Diseñar una línea de comandos",
      "Run a command": "Ejecutar un comando",
      "Build and ship": "Compilar y distribuir",
      "Subscriptions and contracts": "Suscripciones y contratos",
      "Delivery lifecycle": "Ciclo de vida de la entrega",
      "Brokers": "Brokers",
      "Inspect and extend": "Inspeccionar y extender",
      "Applications": "Aplicaciones",
      "Adapters and API documentation": "Adaptadores y documentación de API",
      "Developer tools": "Herramientas de desarrollo",
      "Linkers and graphs": "Linkers y grafos",
      "Extend the framework": "Extender el framework",
      "Public API and examples": "API pública y ejemplos",
    },
    theme: {
      outline: "En esta página",
      previous: "Página anterior",
      next: "Página siguiente",
      lastUpdated: "Última actualización",
      editLink: "Editar esta página",
      darkMode: "Apariencia",
      lightSwitch: "Cambiar a modo claro",
      darkSwitch: "Cambiar a modo oscuro",
      sidebarMenu: "Menú",
      returnToTop: "Volver arriba",
      langMenu: "Cambiar de idioma",
      skipToContent: "Ir al contenido",
      notFoundTitle: "Página no encontrada",
      notFoundQuote: "No hay ninguna página en esta dirección. Puede que se haya movido o que aún no esté traducida.",
      notFoundLink: "Volver al inicio",
      search: "Buscar",
      searchNoResults: "Sin resultados para",
      searchReset: "Borrar la búsqueda",
      searchBack: "Cerrar la búsqueda",
      searchSelect: "seleccionar",
      searchNavigate: "navegar",
      searchClose: "cerrar",
    },
    footer: {
      home: "Inicio de chō",
      license: "Licencia MIT",
      documentation: "Documentación",
      guides: "Guías",
      api: "Referencia de API",
      compatibility: "Compatibilidad de runtimes",
      project: "Proyecto",
      about: "Acerca de chō",
      pressKit: "Kit de prensa",
      blog: "Blog",
      support: "Soporte",
      contact: "Contacto",
      community: "Comunidad",
    },
  },
  fr: {
    label: "Français",
    lang: "fr",
    description:
      "chō est un framework TypeScript pour des applications modulaires : API HTTP, outils en ligne de commande et consommateurs de messages, sur Deno, Node.js, Bun et Cloudflare Workers.",
    nav: { guide: "Guide", web: "Web", command: "Commandes", message: "Messages", api: "API", blog: "Blog" },
    versionMenu: { packages: "Paquets sur JSR", releases: "Versions", contributing: "Contribuer" },
    groups: {
      "Start here": "Commencer ici",
      "Your first application": "Votre première application",
      "Concepts": "Concepts",
      "Dependency injection": "Injection de dépendances",
      "DI recipes": "Recettes d’injection de dépendances",
      "Runtimes and deployment": "Runtimes et déploiement",
      "Migration": "Migration",
      "Start": "Démarrage",
      "Requests": "Requêtes",
      "Responses and connections": "Réponses et connexions",
      "Run and describe": "Exécuter et décrire",
      "HTTP adapters": "Adaptateurs HTTP",
      "HTTP recipes": "Recettes HTTP",
      "Reference": "Référence",
      "Design a command line": "Concevoir une ligne de commande",
      "Run a command": "Exécuter une commande",
      "Build and ship": "Compiler et distribuer",
      "Subscriptions and contracts": "Abonnements et contrats",
      "Delivery lifecycle": "Cycle de vie de la livraison",
      "Brokers": "Brokers",
      "Inspect and extend": "Inspecter et étendre",
      "Applications": "Applications",
      "Adapters and API documentation": "Adaptateurs et documentation d’API",
      "Developer tools": "Outils de développement",
      "Linkers and graphs": "Linkers et graphes",
      "Extend the framework": "Étendre le framework",
      "Public API and examples": "API publique et exemples",
    },
    theme: {
      outline: "Sur cette page",
      previous: "Page précédente",
      next: "Page suivante",
      lastUpdated: "Dernière mise à jour",
      editLink: "Modifier cette page",
      darkMode: "Apparence",
      lightSwitch: "Passer au thème clair",
      darkSwitch: "Passer au thème sombre",
      sidebarMenu: "Menu",
      returnToTop: "Retour en haut",
      langMenu: "Changer de langue",
      skipToContent: "Aller au contenu",
      notFoundTitle: "Page introuvable",
      notFoundQuote: "Il n’y a pas de page à cette adresse. Elle a peut-être été déplacée, ou n’est pas encore traduite.",
      notFoundLink: "Retour à l’accueil",
      search: "Rechercher",
      searchNoResults: "Aucun résultat pour",
      searchReset: "Effacer la recherche",
      searchBack: "Fermer la recherche",
      searchSelect: "sélectionner",
      searchNavigate: "naviguer",
      searchClose: "fermer",
    },
    footer: {
      home: "Accueil de chō",
      license: "Licence MIT",
      documentation: "Documentation",
      guides: "Guides",
      api: "Référence d’API",
      compatibility: "Compatibilité des runtimes",
      project: "Projet",
      about: "À propos de chō",
      pressKit: "Kit de presse",
      blog: "Blog",
      support: "Support",
      contact: "Contact",
      community: "Communauté",
    },
  },
  ar: {
    label: "العربية",
    lang: "ar",
    dir: "rtl",
    description:
      "chō إطار عمل بلغة TypeScript لبناء تطبيقات معيارية: واجهات HTTP وأدوات سطر الأوامر ومستهلكو الرسائل، على Deno و Node.js و Bun و Cloudflare Workers.",
    nav: { guide: "الدليل", web: "الويب", command: "الأوامر", message: "الرسائل", api: "API", blog: "المدونة" },
    versionMenu: { packages: "الحزم على JSR", releases: "الإصدارات", contributing: "المساهمة" },
    groups: {
      "Start here": "ابدأ من هنا",
      "Your first application": "تطبيقك الأول",
      "Concepts": "المفاهيم",
      "Dependency injection": "حقن التبعيات",
      "DI recipes": "وصفات حقن التبعيات",
      "Runtimes and deployment": "بيئات التشغيل والنشر",
      "Migration": "الترحيل",
      "Start": "البداية",
      "Requests": "الطلبات",
      "Responses and connections": "الاستجابات والاتصالات",
      "Run and describe": "التشغيل والوصف",
      "HTTP adapters": "محوّلات HTTP",
      "HTTP recipes": "وصفات HTTP",
      "Reference": "المرجع",
      "Design a command line": "تصميم سطر الأوامر",
      "Run a command": "تشغيل أمر",
      "Build and ship": "البناء والتوزيع",
      "Subscriptions and contracts": "الاشتراكات والعقود",
      "Delivery lifecycle": "دورة حياة التسليم",
      "Brokers": "وسطاء الرسائل",
      "Inspect and extend": "الفحص والتوسيع",
      "Applications": "التطبيقات",
      "Adapters and API documentation": "المحوّلات وتوثيق API",
      "Developer tools": "أدوات المطوّر",
      "Linkers and graphs": "الرابطات والمخططات",
      "Extend the framework": "توسيع إطار العمل",
      "Public API and examples": "واجهة API العامة والأمثلة",
    },
    theme: {
      outline: "في هذه الصفحة",
      previous: "الصفحة السابقة",
      next: "الصفحة التالية",
      lastUpdated: "آخر تحديث",
      editLink: "عدّل هذه الصفحة",
      darkMode: "المظهر",
      lightSwitch: "التبديل إلى الوضع الفاتح",
      darkSwitch: "التبديل إلى الوضع الداكن",
      sidebarMenu: "القائمة",
      returnToTop: "العودة إلى الأعلى",
      langMenu: "تغيير اللغة",
      skipToContent: "انتقل إلى المحتوى",
      notFoundTitle: "الصفحة غير موجودة",
      notFoundQuote: "لا توجد صفحة على هذا العنوان. ربما نُقلت، أو لم تُترجم بعد.",
      notFoundLink: "العودة إلى الرئيسية",
      search: "بحث",
      searchNoResults: "لا نتائج لـ",
      searchReset: "مسح البحث",
      searchBack: "إغلاق البحث",
      searchSelect: "اختيار",
      searchNavigate: "تنقّل",
      searchClose: "إغلاق",
    },
    footer: {
      home: "الصفحة الرئيسية لـ chō",
      license: "رخصة MIT",
      documentation: "التوثيق",
      guides: "الأدلة",
      api: "مرجع API",
      compatibility: "توافق بيئات التشغيل",
      project: "المشروع",
      about: "عن chō",
      pressKit: "المواد الصحفية",
      blog: "المدونة",
      support: "الدعم",
      contact: "اتصل بنا",
      community: "المجتمع",
    },
  },
};

export const localeKeys = Object.keys(locales) as LocaleKey[];
