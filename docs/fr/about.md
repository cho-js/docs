---
description: "Ce qu'est chō : un framework TypeScript open source pour les API HTTP, les outils en ligne de commande et les consommateurs de messages, sous licence MIT."
---

# À propos de chō

chō est un framework TypeScript open source pour les API HTTP, les outils en ligne de commande et les consommateurs de messages. Un même module peut fournir un catalogue, un client de base de données ou un autre service aux trois applications. Chaque point d'entrée décide comment présenter le résultat à son appelant.

chō utilise les décorateurs standard et des déclarations de dépendances explicites. Il suffit de lire un contrôleur pour voir de quels services il a besoin. Pour HTTP, l'application expose un gestionnaire Fetch qu'un serveur ou un Cloudflare Worker peut appeler. [Comment s'articulent les applications chō](/fr/guide/introduction) · [Compatibilité des runtimes](/fr/reference/compatibility)

Le projet est maintenu publiquement et distribué sous licence MIT. Lisez l'histoire de sa conception sur le [blog de chō](/blog/) ou parcourez le [code source du framework sur GitHub](https://github.com/cho-js/cho).
