---
description: "Comment une application web chō transforme une requête HTTP en appel de méthode de contrôleur puis en Response, couche par couche, et les termes employés."
---

# Le cycle de vie d'une requête HTTP

Un appelant HTTP fournit une méthode, une URL, des en-têtes et parfois un corps. Une application web chō traduit cette entrée en un appel à une méthode de contrôleur et renvoie une `Response` Fetch. Un processus serveur peut appeler le gestionnaire de l'application via un écouteur, un Worker peut l'exporter en tant que `fetch`, et un appelant local peut lui passer directement une `Request`.

## Les termes employés dans ces pages {#the-terms-these-pages-use}

| Terme | Signification |
| --- | --- |
| **Routeur** | Ce qui associe le verbe et le chemin d'une requête à une route. `@chojs/web` en intègre un ; Hono et Fastify peuvent le remplacer |
| **Linker** | L'objet passé à `ChoWeb.create` qui enregistre les routes compilées sur un routeur. `ChoLinker` est le linker par défaut |
| **Adaptateur** | Un paquet qui fournit un linker pour une bibliothèque HTTP : `@chojs/vendor-hono`, `@chojs/vendor-fastify` |
| **Module fonctionnel** | Un module qui déclare des contrôleurs dans ses `controllers`. Sa `route` et ses middlewares s'appliquent à ces contrôleurs |
| **Middleware de route** | Une fonction `(ctx, next)` déclarée avec `@Middlewares` sur un module fonctionnel, un contrôleur ou une méthode. Elle ne s'exécute que pour les routes qui correspondent à la requête |
| **Middleware de routeur** | Une fonction passée au routeur lui-même. Elle s'exécute pour chaque requête, qu'une route corresponde ou non |
| **Route montée** | Une route ajoutée à une application déjà créée avec `app.mount`, et non déclarée par un contrôleur : les pages de `@chojs/openapi` et de `@chojs/dev` sont montées |

Le [glossaire](/fr/guide/introduction#glossary) contient les termes communs aux autres types d'application.

## Suivre une requête qui correspond à une route {#follow-a-matched-request}

![Lisez la colonne de la requête de haut en bas : recherche de la route, middleware du routeur, middleware du module fonctionnel, middleware du contrôleur, middleware de la méthode, lecteurs d'arguments et Books.find. Lisez la colonne de la réponse de bas en haut, dans l'ordre inverse des middlewares.](/diagrams/http.svg)

Lisez **la colonne de gauche de haut en bas** pour `GET /api/books/42`. Le routeur intégré trouve d'abord la route qui correspond au verbe et au chemin. Ses propres middlewares, s'il en a, s'exécutent ensuite autour de la route trouvée, ou autour de la réponse « not found » quand aucune route ne correspond. Une correspondance crée le contexte de la route. Les middlewares déclarés sur le **module fonctionnel**, puis sur le **contrôleur**, puis sur la **méthode** s'exécutent dans cet ordre. Chaque appel à `next()` entre dans la couche enregistrée suivante. Un niveau sans décorateur n'apporte aucun middleware. À la limite la plus interne, `@Args(Param("id"))` fournit `"42"` à `Books.find`. Un lecteur doté d'un schéma valide son entrée lorsqu'il est couvert par `validate()`.

Lisez **la colonne de droite de bas en haut** pour un retour réussi. Le livre renvoyé par le gestionnaire devient une réponse Fetch. Le code placé après `await next()` reprend d'abord dans le middleware de la méthode, puis dans celui du contrôleur, puis dans celui du module fonctionnel. Si une garde renvoie une réponse plus tôt, les couches internes sont ignorées et seuls reprennent les middlewares externes qui lui avaient délégué l'exécution. [Associer des méthodes à des URL](/fr/web/routing) · [Lier les données de la requête aux arguments d'une méthode](/fr/web/arguments) · [Exécuter un middleware autour d'une route](/fr/web/middlewares)

Placez sur le routeur les traitements qui doivent aussi s'appliquer aux requêtes sans correspondance ou aux requêtes preflight. Utilisez un module fonctionnel, un contrôleur ou une méthode pour limiter un traitement aux routes qui correspondent. Utilisez `@Catch` ou un `onError` de repli pour traduire une exception en le statut et le corps qu'attendent les appelants. [Middleware intégré (`@chojs/vendor-cho`)](/fr/adapters/middlewares) · [Traduire les échecs d'une route en réponses HTTP](/fr/web/error-handling)

## Quand une requête n'atteint pas votre méthode {#when-a-request-does-not-reach-your-method}

Définissez `CHO_DEBUGLOG=cho:web` dans l'environnement. chō écrit alors sur stderr chaque route enregistrée à la création de l'application, ainsi que chaque erreur reçue par un gestionnaire d'erreurs. Comparer cette liste à la requête est le moyen le plus rapide de repérer un préfixe, un verbe ou un ordre de routes incorrect. [Trouver une route qui ne s'exécute jamais](/fr/web/routing#find-a-route-that-never-runs) · [Tracer le routage, l'injection et la livraison](/fr/reference/debugging)

## Choisir quoi lire ensuite {#choose-what-to-read-next}

| Si vous devez… | Commencez ici |
| --- | --- |
| Implémenter et appeler le premier endpoint | [Servir un livre en JSON](/fr/web/quick-start), puis [Construire un catalogue de livres modifiable](/fr/web/example) |
| Choisir le routeur ou l'hôte | [Choisir un adaptateur HTTP](/fr/adapters/) |
| Comprendre le corps de la réponse ou garder une connexion ouverte | [Définir le statut, le corps et les en-têtes de la réponse](/fr/web/responses), [Envoyer des événements depuis le serveur](/fr/web/sse), [Ajouter un point de terminaison WebSocket](/fr/web/websockets) |
| Exploiter ou décrire l'API | [Créer et servir une application HTTP](/fr/web/application), [Drainer les requêtes HTTP avant de libérer les ressources](/fr/recipes/shutdown), [Publier un document OpenAPI](/fr/web/openapi) |
