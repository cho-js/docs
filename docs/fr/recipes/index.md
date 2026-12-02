---
description: "Recettes HTTP pour chō, orientées tâche, chacune un fichier complet à exécuter - streaming, téléchargements, envois de fichiers, relais et arrêt propre."
---

# Recettes HTTP

Chaque recette est un fichier complet : un contrôleur, son module et un écouteur sur `http://127.0.0.1:3000`. Elle a besoin d'un projet doté de `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et n'utilise pas le `app.ts` de ce projet. Une recette qui a besoin d'un paquet supplémentaire ou d'un second fichier le précise. Chaque page donne le nom du fichier, la commande d'exécution pour Deno, Node.js et Bun, et la sortie attendue. Arrêtez une recette avec Ctrl+C avant de lancer la suivante : elles partagent le port.

| Je dois… | Recette | À vérifier avec |
| --- | --- | --- |
| Livrer des enregistrements à mesure qu'ils sont produits | [Diffuser une réponse à mesure que les enregistrements sont disponibles](/fr/recipes/streaming) | `curl -N` |
| Proposer un fichier avec un nom suggéré | [Envoyer un fichier en téléchargement](/fr/recipes/downloads) | Les en-têtes de la réponse et les octets téléchargés |
| Recevoir un formulaire multipart | [Accepter l'envoi d'un fichier multipart](/fr/recipes/uploads) | `curl -F` |
| Exposer un service amont fixe par une route | [Relayer une recherche de catalogue vers un service amont](/fr/recipes/proxy) | Le statut et le corps de l'amont |
| Terminer les connexions en cours avant de libérer les ressources | [Drainer les requêtes HTTP avant de libérer les ressources](/fr/recipes/shutdown) | Une requête active pendant l'arrêt |

Pour les politiques de requête qui s'appliquent à plusieurs points de terminaison, comme la gestion des requêtes préliminaires (preflight), l'authentification, les limites de taille du corps et la compression des réponses, consultez [Middleware intégré (`@chojs/vendor-cho`)](/fr/adapters/middlewares).

Pour des abonnements dans le navigateur avec des événements nommés et une reconnexion automatique, consultez [Envoyer des événements depuis le serveur](/fr/web/sse).
