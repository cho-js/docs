---
description: "Écrivez un adaptateur de broker pour les messages chō avec les types Linker, Linked, Route et Sender : démarrage, arrêt, nouvelles tentatives et requêtes."
---

# Connecter un broker aux abonnements compilés

Le paquet de messages prend en charge l'analyse, les middlewares et la gestion des erreurs. Un adaptateur prend en charge la connexion et la politique d'acquittement du broker. Il reçoit en entrée une liste de routes avec des noms de topic complets.

## Implémenter le cycle de vie {#implement-the-lifecycle}

| Étape | Responsabilité de l'adaptateur |
| --- | --- |
| `link(routes)` | Construire un index des topics et renvoyer un `Linked<T>` avec `instance`, `start` et `stop`. Garder cette étape sans E/S vers le broker |
| `start()` | Se connecter et s'abonner. Résoudre la promesse une fois les abonnements prêts |
| Enregistrement entrant | Le traduire en `Delivery`, appeler le `route.handle(delivery, native)` sélectionné et l'attendre |
| `stop()` | Arrêter la réception, régler les opérations en cours et fermer les ressources du client |

Importez [`Linker`](/api/message#symbol-Linker), [`Linked`](/api/message#symbol-Linked), [`Route`](/api/message#symbol-Route) et [`Delivery`](/api/message#symbol-Delivery) depuis `@chojs/message/linker`. Les clés et les en-têtes sont des chaînes. Les valeurs peuvent être des octets, une chaîne ou `null`. Utilisez `native` pour les détails propres au broker que les gestionnaires portables peuvent ignorer.

## Exécuter un linker complet {#run-a-complete-linker}

Ce linker est un broker en mémoire. Il a les quatre étapes, un émetteur, trois tentatives pour une livraison échouée et aucune nouvelle tentative pour un message non valide. Enregistrez-le sous `adapter.ts` à côté du `app.ts` du [démarrage rapide](/fr/message/quick-start).

<<< @/examples/message/adapter.ts

::: code-group

```sh [Deno]
deno run --allow-env adapter.ts
```

```sh [Node.js]
npx tsx adapter.ts
```

```sh [Bun]
bun run adapter.ts
```

:::

```text
Received 9780140268867 on books.received
dead after 3 attempt(s): Expected a string isbn
```

Le deuxième envoi a fait lever une `TypeError` au gestionnaire, un échec ordinaire, donc le linker l'a tenté trois fois. Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission.

## Suivre les règles d'un adaptateur {#follow-the-rules-of-an-adapter}

`ChoMessage` s'appuie sur quatre choses que les types ne disent pas.

- **`stop()` est appelé même quand `start()` ne l'a pas été, ou a échoué.** `app.close()` arrête toujours le linker, afin qu'un client ouvert tôt, comme un producteur qui s'est connecté pour une première publication, soit fermé. Écrivez `stop()` de sorte qu'il fonctionne dans chacun de ces états.
- **L'émetteur existe dès la construction.** Une application construit un [`ChoMessageClient`](/api/message#symbol-ChoMessageClient) sur `linker.sender` avant d'appeler `ChoMessage.create` ; `sender` est donc une propriété définie par le constructeur. Quand il ne peut pas encore envoyer, il rejette avec un code de l'adaptateur : celui de NATS avec `CHO_NATS_NOT_STARTED`, celui de Kafka avec `CHO_KAFKA_NOT_LINKED`.
- **Un `request` qui n'obtient pas de réponse rejette avec `request_error`.** Importez-le depuis `@chojs/message/linker`. `request_error("CHO_MESSAGE_NO_RESPONDERS", topic)` est l'erreur pour un broker qui indique que personne n'écoute, et `request_error("CHO_MESSAGE_REQUEST_TIMEOUT", topic)` pour une réponse qui n'est pas arrivée à temps. Un appelant teste alors les deux mêmes codes avec chaque adaptateur.
- **Un message invalide n'est pas livré de nouveau.** Une livraison qui rejette avec [`CHO_MESSAGE_INVALID_MESSAGE`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) a été refusée par `validate()` et le sera aussi la fois suivante. Reconnaissez-la avec `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` et appliquez aussitôt la politique prévue pour un message mort.

`link()` est appelé une seule fois, à la création de l'application. Les deux adaptateurs de chō lèvent une erreur au deuxième appel, afin qu'un linker serve une seule application.

## Exposer un émetteur pour les clients {#expose-a-sender-for-clients}

Les routes passées à `link` traitent les livraisons entrantes. Pour les [messages de contrat](/fr/message/contracts) sortants, exposez un `sender` qui implémente [`Sender`](/api/message#symbol-Sender) de `@chojs/message/linker`. Son `publish(topic, delivery)` envoie des octets avec une clé et des en-têtes facultatifs. Implémentez `request(topic, delivery, options?)` pour un broker avec répliques et respectez le délai d'expiration de l'appelant. Un émetteur qui ne fait que publier peut omettre cette méthode. `ChoMessageClient` rejette alors les requêtes avec [`CHO_MESSAGE_NO_REPLIES`](/fr/reference/error-codes#CHO_MESSAGE_NO_REPLIES).

Un demandeur est informé d'un échec par une [`ReplyError`](/api/message#symbol-ReplyError). Quand la réponse du broker indique que le gestionnaire a échoué, `request` rejette avec `new ReplyError(code, description)` construit à partir de cette réponse, comme le fait l'émetteur NATS à partir des deux en-têtes d'erreur.

## Distinguer livraison et acquittement {#keep-delivery-and-acknowledgment-distinct}

Ce callback illustre la frontière avec un client qui expose les opérations `ack` et `retry`. Adaptez ces opérations au broker réel.

```ts
import type { Delivery, Reply, Route } from "@chojs/message/linker";

interface BrokerRecord {
  delivery: Delivery;
  sendReply?(reply: Reply): Promise<void>;
  ack(): Promise<void>;
  retry(error: unknown): Promise<void>;
}

async function dispatch(route: Route, record: BrokerRecord) {
  try {
    const reply = await route.handle(record.delivery, record);
    if (reply && record.sendReply) await record.sendReply(reply);
  } catch (error) {
    await record.retry(error);
    return;
  }
  await record.ack();
}
```

Dans `dispatch`, `route.handle(record.delivery, record)` passe les données portables à la route et l'enregistrement du broker en tant que `ctx.native`. La réplique facultative est déjà encodée. Attendre `sendReply` à l'intérieur du `try` inclut un échec d'envoi dans la politique de nouvelles tentatives de cet adaptateur. Le `return` anticipé après `retry` empêche que cette tentative soit aussi acquittée. Le `ack` final ne s'exécute qu'une fois le traitement réussi.

Pour une requête avec une adresse de réplique, liez `sendReply` à cette adresse, envoyez `reply.value`, copiez `reply.headers` quand c'est pris en charge et reportez l'identifiant de corrélation du broker. Les adaptateurs limités aux événements peuvent ignorer le résultat. Cet exemple considère qu'un échec d'envoi de la réplique peut être retenté, la livraison peut donc s'exécuter de nouveau. L'[adaptateur Core NATS](/fr/message/nats) a sa propre politique, dont une réponse vide quand un gestionnaire de requête ne renvoie rien.

Un échec d'acquittement survient alors que le gestionnaire a peut-être déjà écrit des données. Tenez compte d'une nouvelle livraison en concevant cette écriture. Précisez l'ordre, la concurrence, les limites de tentatives et ce qui se passe quand les tentatives sont épuisées. L'[adaptateur Kafka](/fr/message/kafka) documente ces décisions pour un broker concret.

## Choisir le point d'entrée public {#choose-the-public-entry-point}

Importez `Linker` et `Sender` depuis `@chojs/message/linker` pour écrire l'adaptateur : l'[API du linker](/api/message-linker) liste ses exports. Les outils qui décrivent les abonnements importent les types du graphe depuis `@chojs/message/graph`, comme le montre [Inspecter les abonnements aux messages](/fr/message/graph), tandis qu'une application qui utilise votre adaptateur déclare ses contrôleurs via `@chojs/message`. Pour voir ce que les deux adaptateurs existants ont décidé, lisez [Comparer la prise en charge de la livraison et des répliques](/fr/message/transports).
