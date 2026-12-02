---
description: "Comment @chojs/command transforme une liste d'arguments en commande analysée, en pipeline de middlewares et en code de sortie."
---

# Comment s'exécute une commande

Un shell passe une liste ordonnée de chaînes à un exécutable. Le lanceur donne à chō les arguments qui suivent le nom de l'exécutable et celui du script. chō analyse ces chaînes, exécute l'opération sélectionnée et renvoie un nombre. La sortie affichée et le statut de sortie sont indépendants. Une personne peut lire une étiquette de rayon sur stdout pendant qu'un script utilise le statut pour décider s'il continue.

![L'analyseur d'arguments peut répondre immédiatement pour l'aide, la version ou une action inconnue. Pour une commande sélectionnée, il résout les dépendances, puis les middlewares du module, du contrôleur et de la méthode enveloppent l'action.](/diagrams/command.svg)

Une commande est une méthode d'un contrôleur, et un contrôleur est listé dans les `controllers` d'un module : une classe décorée avec `@Module` qui regroupe des contrôleurs et les fournisseurs dont ils dépendent. `ChoCommand.create` prend le module racine. Tout ce dont une application en ligne de commande a besoin est exporté par `@chojs/command`, y compris les décorateurs d'injection de dépendances. Le [glossaire](/fr/guide/introduction#glossary) contient les termes communs aux autres types d'application.

## Choisir une organisation des commandes {#choose-a-command-layout}

Utilisez un seul `@Main` lorsque l'exécutable lui-même nomme l'opération, comme dans un audit de fichier. Utilisez des méthodes `@Action` nommées lorsque l'utilisateur choisit un verbe, comme dans `library label`. Une application n'utilise qu'une seule organisation. En mode actions nommées, une invocation vide affiche aussi l'aide globale et renvoie zéro. Chaque méthode déclare les flags que son analyseur accepte. Ces déclarations alimentent aussi l'aide générée. [Choisir une organisation des commandes](/fr/command/commands) · [Analyser les flags et les arguments positionnels](/fr/command/flags) · [Écrire une aide fidèle au CLI](/fr/command/help)

## Suivre une invocation {#follow-one-invocation}

Pour `library label "The Odyssey" --shelf classics`, le shell garde le titre entre guillemets dans un seul argument. L'analyseur consomme `label` pour sélectionner l'action. Dans cette action, `ctx.args._[0]` est le titre et `ctx.args.shelf` est la chaîne `classics`. Un middleware peut mesurer l'exécution ou y mettre fin avec un code de sortie. Une fois l'action terminée, les middlewares en attente de `next()` reprennent, de la méthode au contrôleur puis au module. Une action réussie qui se termine sans valeur donne le statut zéro. Une erreur levée va au `@Catch` configuré le plus proche ou au `onError` de l'application. Le lanceur décide comment le processus rapporte ce statut. [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start)

`ChoCommand.create` vérifie le câblage de façon synchrone. L'exécution d'une action résout son contrôleur et ses dépendances à la demande. L'aide et la version peuvent donc aboutir sans ouvrir de connexion à une base de données. L'application réutilise les dépendances initialisées d'une exécution à l'autre et les libère à sa fermeture. [Embarquer ou lancer une application de commandes](/fr/command/application) · [Signaler les échecs et les codes de sortie](/fr/command/errors) · [Envelopper l'invocation d'une commande](/fr/command/middlewares)

## Pages de cette section {#pages-of-this-section}

| Page | Ce qu'elle couvre |
| --- | --- |
| [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) | La première commande : installer, déclarer, lancer, exécuter |
| [Choisir une organisation des commandes](/fr/command/commands) | `@Main` ou `@Action`, noms, groupes, héritage |
| [Analyser les flags et les arguments positionnels](/fr/command/flags) | Les déclarations de flags, la lecture de chaque mot, la recherche de la commande |
| [Écrire une aide fidèle au CLI](/fr/command/help) | `@Help`, et le texte qu'affiche `--help` |
| [Signaler les échecs et les codes de sortie](/fr/command/errors) | Les codes de sortie, ce qu'affiche un échec, `@Catch` et `onError` |
| [Envelopper l'invocation d'une commande](/fr/command/middlewares) | `@Middlewares`, l'ordre, les middlewares de classe, l'état propre à une exécution |
| [Embarquer ou lancer une application de commandes](/fr/command/application) | Les options, la préparation avant une commande, l'environnement, la libération |
| [Tester le contrat du CLI](/fr/command/testing) | `run` dans un test, la sortie capturée, les remplacements |
| [Créer une commande d'audit de catalogue](/fr/command/file-audit) | Un projet `@Main` complet avec un lecteur de fichiers injecté |
| [Poser des questions dans un terminal](/fr/command/prompts) | `@chojs/prompt` : text, select, confirm, et un terminal scripté |
| [Distribuer un CLI](/fr/command/shipping) | Un exécutable compilé, ou une entrée `bin` avec un shebang |
