# Guide d'administration — MAT (Mézières Avec Toi)

Guide à l'usage des **administrateurs de la mairie**. Il décrit l'interface
d'administration, les variables d'environnement, les intégrations (Facebook,
push, agenda…) et le dépannage courant.

> 🔄 **Document vivant** : à mettre à jour à chaque évolution. Dernière révision :
> mai 2026.

---

## 1. Architecture en bref

| Brique | Rôle | Hébergeur |
|--------|------|-----------|
| **Frontend** (`app-mezieres`) | PWA citoyenne + interface admin (`admin.html`) | GitHub Pages (statique) |
| **Backend** (`chatbot-mairie-mezieres`) | API Express, IA MEL, intégrations, push | Render |
| **Stockage** | Cache, abonnements push, actus, idées, stats | Upstash (Redis, région UE) |
| **Images actus & entreprises** | Photos d'actualités (admin) et logos d'entreprises | Cloudinary |
| **Signalements** | Carte de suivi + **photo en pièce jointe de la carte** | Trello |

Le frontend appelle le backend (`https://chatbot-mairie-mezieres.onrender.com`).
Aucune donnée citoyenne ne transite par un CDN tiers côté application.

---

## 2. Accéder à l'administration

1. Ouvrir **`https://mezieres-lez-clery.fr/admin.html`**.
2. Saisir le **mot de passe admin** (variable `ADMIN_PASSWORD` sur Render).
3. L'interface envoie ce mot de passe au backend dans l'en-tête
   `x-admin-token` pour chaque action. **Il n'est jamais stocké en clair
   ailleurs.**

> 🔐 Changez `ADMIN_PASSWORD` régulièrement et ne le partagez qu'aux personnes
> habilitées. Si `ADMIN_PASSWORD` n'est pas défini, toutes les routes admin
> renvoient `401` (admin désactivé).

---

## 3. Les onglets de l'admin

| Onglet | À quoi ça sert |
|--------|----------------|
| 📎 **Atelier fichiers** | Compresser des images ou un PDF, **masquer un visage ou une plaque sur une photo**, **organiser les pages d'un PDF** (garder, pivoter, réordonner), extraire les pages en images, assembler plusieurs documents, extraire le texte (voir §3bis) |
| 📊 **Vue générale** | Synthèse : activité, visiteurs, coûts Redis, état global |
| 🔔 **Actualités** | Liste des actus (issues de Facebook `#MAT` ou créées à la main) ; suppression ; publication manuelle, **jusqu'à 6 photos** (voir §5quater) et **une vidéo ou un son** (§5quinquies) |
| 📢 **Info/Alerte** | Bandeau d'information/alerte affiché en haut de l'app |
| 🚨 **Signalements** | Signalements citoyens (remontés vers Trello) |
| 💡 **Idées** | Boîte à idées citoyenne — puces de filtre par statut de résolution (⏳ Sans statut / 🔍 En cours d'étude / ✅ Retenues / ❌ Non retenues / Toutes), avec compteurs |
| 🗳️ **Sondages** | Création et suivi des sondages |
| 📁 **Documents** | Document « à la une » + documents temporaires + **documents du PLUi-H-D** (voir §6quater) |
| 🛠️ **Entreprises** | Annuaire des artisans/entreprises locales |
| 🤖 **IA** | Statistiques d'usage de l'assistante MEL |
| 📱 **Usage app** | Statistiques d'utilisation de la PWA |
| 🔔 **Push** | Abonnés aux notifications + envoi manuel |
| 🗄️ **Redis** | Monitoring du stockage et des coûts |
| 👩‍💼 **MEL** | Configuration de l'assistante (arbre de réponses) |
| 🧪 **Services** | **Diagnostic** de tous les services (voir §6) |
| 🚨 **Migration** | Outils de migration de données |
| 🗑️ **Purge** | Nettoyage des anciennes données (actus, etc.) |
| 🪲 **Logs** | Journaux serveur récents — inclut le **journal d'audit** des actions admin destructrices (lignes `audit` : suppression actu/idée/sondage/photo, purge) |

---

## 3bis. L'atelier fichiers (onglet 📎)

Sept outils pour préparer un fichier avant de le publier ou de l'envoyer :
compresser des images vers un poids cible, masquer une zone d'une photo, compresser
un PDF, organiser les pages d'un PDF, extraire les pages d'un PDF en images,
assembler images et PDF en un seul document, extraire le texte d'un PDF. Sur
téléphone, le bouton **« Prendre une photo »** permet de photographier un document
page à page, puis de tout assembler en un PDF.

### Organiser un PDF ≠ compresser un PDF

Les deux outils sont voisins dans la liste, et se tromper ne se voit qu'après coup :

| | Ce qui arrive au document |
|---|---|
| **Organiser un PDF** | Les pages gardées sont **recopiées telles quelles**. Texte toujours sélectionnable et recherchable, qualité d'origine. À utiliser pour supprimer une page, redresser un scan à l'envers, extraire un extrait. |
| **Compresser un PDF** | Chaque page est **transformée en image**. Le document s'allège beaucoup, mais le texte n'est plus sélectionnable. À réserver à un document destiné à la lecture ou à l'impression. |

### Masquer un visage, une plaque, une adresse

Déposez la photo, tracez un rectangle dessus (à la souris ou au doigt), traitez.
Trois masques au choix :

- **Flou** (par défaut) — ce qu'on attend sur une photo de manifestation.
- **Pixels** — même usage, rendu différent.
- **Noir opaque** — ⛔ **le seul qui supprime réellement l'information.**

Un flou léger sur un petit visage, ou une pixelisation sur une plaque, laissent
une partie de l'information en place. Pour une **plaque d'immatriculation ou une
adresse dans un document**, prenez le noir. Pour ne pas identifier quelqu'un sur
une photo de fête, le flou suffit.

Le masque est appliqué à la **pleine résolution**, pas sur l'aperçu affiché à
l'écran : ce que vous voyez est une réduction, la zone masquée sur le fichier
final est exactement celle que vous avez tracée.

### Les photos perdent leur position GPS

Tous les outils qui produisent une image la recréent de zéro : elle **n'emporte
aucune métadonnée de l'originale**, position GPS comprise. Une photo prise au
téléphone puis publiée sur Facebook trahirait sinon le lieu exact de la prise de
vue. L'information est rappelée sous la liste des fichiers.

### ⛔ Rien ne passe par le serveur

**Tout se calcule dans le navigateur de la personne qui utilise l'admin.** Aucun
fichier, aucun nom de fichier, aucune métadonnée n'atteint le backend : il n'y a
**aucune route**, aucune clé Redis, aucun log, rien à surveiller dans le diagnostic
🧪 Services. Ne cherchez pas de trace d'un traitement côté serveur — il n'y en a
pas, et c'est le but : c'est ce qui permet de compresser un projet de délibération
ou une pièce nominative sans le confier à un tiers.

Corollaire à connaître pour le dépannage :

- **Le premier clic sur l'onglet télécharge 1,94 Mo** de bibliothèques (une seule
  fois par session). Sur une connexion lente, le premier « Traiter » peut attendre.
- **Un gros PDF consomme la mémoire de l'appareil.** Plusieurs centaines de pages
  peuvent faire ramer un téléphone ; le même document passe sans peine sur un
  ordinateur.
- **Si le poids cible n'est pas atteint**, l'outil le dit explicitement plutôt que
  de livrer un fichier trop lourd en silence : réduire la largeur max, ou viser un
  poids plus élevé.
- **Rien n'est conservé.** Fermer ou recharger l'onglet vide la liste : il n'y a
  aucune sauvegarde, volontairement.

Détail technique et raisons : `app-mezieres/docs/guide-technique.md` §10 bis et
`app-mezieres/docs/adr/0035-atelier-fichiers-…`.

---

## 4. Variables d'environnement (Render)

À configurer dans **Render → service `chatbot-mairie-mezieres` → Environment**.
Le fichier [`.env.example`](.env.example) liste tout en détail. Les **essentielles** :

### Indispensables
| Variable | Rôle |
|----------|------|
| `ADMIN_PASSWORD` | Mot de passe de l'interface admin |
| `ANTHROPIC_API_KEY` | IA (extraction PDF horaires bus, etc.) |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Stockage Redis |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Notifications push (générer : `npx web-push generate-vapid-keys`) |

### Facebook / actualités
| Variable | Rôle |
|----------|------|
| `PAGE_ACCESS_TOKEN` | Token longue durée de la Page (publication + lecture) |
| `FACEBOOK_PAGE_ID` | Identifiant de la Page |
| **`FACEBOOK_APP_SECRET`** | **Validation des webhooks entrants — sans elle, les posts `#MAT` ne remontent pas (voir §5)** |
| `VERIFY_TOKEN` | Token de vérification du webhook (valeur libre) |

### Sécheresse / Restrictions VigiEau (séparé de la vigilance météo)
| Variable | Rôle |
|----------|------|
| `AUTO_POST_DROUGHT_ALERTS` | `true` pour publier automatiquement sur Facebook quand le niveau sécheresse ≥ Alerte (le push citoyen + l'actu partent dans tous les cas). Défaut `false`. |
| `VIGIEAU_COMMUNE_INSEE` | Code INSEE surveillé sur `api.vigieau.gouv.fr` (défaut `45204`). ⚠️ **45204 = Mézières-lez-Cléry ; 45203 = Meung-sur-Loire.** Le défaut a valu `45203` jusqu'au 10 août 2026 : la requête « par commune » interrogeait alors le voisin. **Si la variable est définie dans Render, vérifiez sa valeur** — le correctif ne change que le défaut du code. |
| `VIGIEAU_LAT` / `VIGIEAU_LON` | Coordonnées du point de référence (bourg) pour la requête par géométrie — même chemin que vigieau.gouv.fr pour une adresse. Défaut : `OPEN_METEO_LAT`/`OPEN_METEO_LON`. Voir ADR-0009. |
| `DROUGHT_CHECK_INTERVAL_MS` | Intervalle de vérification (défaut 6 h — la sécheresse évolue lentement). |

### Autres intégrations
| Variable | Rôle |
|----------|------|
| `MISTRAL_API_KEY` | IA française MEL (souveraine, prioritaire) |
| `SENTRY_DSN` | Suivi d'erreurs en production (voir §7) |
| `CLOUDINARY_*` | Images des **actualités** (admin) et **logos d'entreprises** |
| `TRELLO_*` | Signalements / bugs → cartes Trello (**photo en pièce jointe de la carte**) |
| `GOOGLE_CALENDAR_*` | Agenda public (lecture) et écriture |
| `METEOFRANCE_VIGILANCE_URL` | Vigilance météo |
| `RESEND_*` / `DAILY_STATS_EMAIL` | Rapport de stats quotidien par email. `RESEND_FROM` = `MAT Stats <numerique@mezieres-lez-clery.fr>` — le domaine est vérifié chez Resend depuis le 25/08/2026 ; sans cette variable l'expéditeur retombe sur `onboarding@resend.dev`. `DAILY_STATS_EMAIL` a pour repli l'adresse de la commune, jamais une adresse personnelle |
| `DEMANDE_EMAIL` | Adresse(s) du secrétariat (séparées par des virgules) qui reçoivent chaque **demande « Contacter la mairie »** par mail — voir §5bis. Vide = aucun mail |
| `DEMANDE_REPLY_SECRET` | Clé de signature des liens « Répondre ou clôturer » de ces mails (chaîne aléatoire longue, ex. `openssl rand -hex 32`). Absente = mail envoyé **sans** lien. La changer invalide tous les liens déjà envoyés |
| `BACKEND_PUBLIC_URL` | URL publique du backend utilisée dans ces liens (défaut `https://chatbot-mairie-mezieres.onrender.com`) |
| `CRON_SECRET` | Protection des routes cron internes |
| `PARTAGER_IGNORE_COMMUNES` | Noms de communes à **ne pas enregistrer** dans les profils du kit « Partager » (séparés par des virgules), en plus des essais déjà écartés par défaut — voir §6bis |

> ⚠️ **Ne jamais committer de secret.** Tout vit dans Render (et dans `.env`
> en local, ignoré par git). Après modification d'une variable, Render
> redéploie automatiquement (~1-2 min).

---

## 5. Le webhook Facebook (`#MAT`) — comprendre et dépanner

### Comment ça marche
- **Sortant** : créer une actu dans l'admin la **publie** sur la Page Facebook
  (sans `#MAT`, pour éviter qu'elle se ré-ingère elle-même).
- **Entrant** : quand vous publiez **manuellement** un post sur Facebook
  contenant **`#MAT`** dans le texte, Facebook appelle le webhook
  `POST /webhook`, qui crée l'actualité et envoie une notification push.

### Sécurité (important)
Depuis mai 2026, le webhook **valide la signature HMAC** de Facebook :
- il faut que **`FACEBOOK_APP_SECRET`** soit défini (sinon **chaque appel est
  rejeté en silence — code 503, aucun log**) ;
- cette protection empêche un tiers d'injecter de fausses actus / du spam push.

### Dépannage : « un post `#MAT` ne remonte pas »
1. **Onglet 🧪 Services** → ligne **📡 Webhook Facebook (entrant)** :
   - 🔴 *« FACEBOOK_APP_SECRET manquant »* → ajouter la variable sur Render
     (clé secrète de l'app Meta : developers.facebook.com → votre app →
     Paramètres → Général → Clé secrète).
   - 🔴 *« Page NON abonnée au feed »* → ré-abonner (route `GET /setup-webhook`,
     authentifiée par `x-admin-token`). Fréquent après une régénération du
     `PAGE_ACCESS_TOKEN`.
   - 🟢 *« Webhook abonné au feed »* → le webhook fonctionne ; voir ci-dessous.
2. **Le post est bien reçu mais l'actu n'apparaît pas** : le webhook ignore les
   **doublons** (même titre + même photo). Un **repost à l'identique** est donc
   considéré comme déjà présent. Pour republier : modifier la 1ʳᵉ ligne (titre)
   ou la photo.
3. Le `#MAT` doit être dans le **texte** du post (un post photo seule sans
   légende n'est pas détecté).
4. **Un post à plusieurs photos crée une actu à plusieurs photos** (depuis la
   v4.115, jusqu'à **6**, voir §5quater). La **première** photo du post devient la
   **couverture** — celle du push et de la version ordinateur. Avant, seule
   celle-là était reprise et les autres disparaissaient **sans aucun signe** :
   l'actu paraissait normale, simplement avec une image. Si vous voyez encore ce
   comportement, le log `📰 Publication #MAT détectée … (N image(s) annoncée(s))`
   dit combien Facebook en a annoncées, et `💾 Actu FB stockée … (N photo(s))`
   combien sont arrivées. Un écart entre les deux se regarde dans 🪲 Logs.
5. **Les logs ne montrent rien du tout** : Facebook n'a pas envoyé d'événement
   webhook pour ce post. Causes fréquentes : Story, Reel, ou **transfert/partage**
   publié depuis un profil personnel (pas depuis la Page elle-même). Seuls les
   posts **publiés directement sur la Page** avec `#MAT` dans le texte déclenchent
   l'actu. Un partage depuis la Page peut fonctionner si vous ajoutez `#MAT` dans
   le texte d'accompagnement du partage.

> **Logs Render** (onglet 🪲 Logs) — référence rapide :
>
> | Log | Signification |
> |-----|--------------|
> | `📡 Webhook Facebook : feed reçu sans message (item=share)` | Transfert/partage sans légende — ignoré (normal) |
> | `📡 Webhook Facebook : feed reçu sans #MAT (item=photo)` | Photo/post sans `#MAT` dans le texte |
> | `⚠️ Webhook Facebook : signature HMAC invalide` | `FACEBOOK_APP_SECRET` incorrect ou périmé |
> | `❌ Webhook Facebook : FACEBOOK_APP_SECRET manquant` | Variable absente de Render |
> | `📰 Publication #MAT détectée … (N image(s) annoncée(s))` | Post reconnu, traitement en cours — N = ce que Facebook annonce |
> | `💾 Actu FB stockée … (N photo(s))` | Actualité créée avec succès, avec N images |
> | `Récupération des images Facebook impossible` | Graph API muette (`PAGE_ACCESS_TOKEN` périmé ?) — on retombe sur les images du webhook, l'actu n'est pas perdue |
> | `⏭️ Actualité déjà présente` | Doublon détecté (même titre + même photo) |

---

## 5ter. Alertes sécheresse (VigiEau) — séparées de la vigilance météo

### Pourquoi un flux distinct
La **vigilance Météo-France** (orages, canicule…) et les **restrictions sécheresse**
(VigiEau) sont deux choses différentes. Elles sont **volontairement séparées** :
- la vigilance météo occupe le **bandeau de vigilance** en haut de l'app ;
- la sécheresse ne touche **jamais** ce bandeau. Elle se matérialise par une
  **actualité distincte** (badge « source VigiEau ») + la ligne « Restrictions » de
  la section 💧 Eau de l'overlay météo.

### Les 4 niveaux VigiEau (croissants)
| Niveau | Sens | Notifie les habitants ? |
|--------|------|--------------------------|
| 🟡 Vigilance | Aucune interdiction, économies recommandées | **Non** (affiché dans l'app seulement) |
| 🟠 Alerte | Premières restrictions réelles | **Oui** (actu + push, Facebook si activé) |
| 🔴 Alerte renforcée | Restrictions durcies | Oui |
| 🟣 Crise | Usages prioritaires uniquement | Oui |

> Le niveau **Vigilance** est le plus bas : il n'impose aucune interdiction. C'est
> normal de le voir affiché sans se sentir « concerné ». Le seuil de notification est
> volontairement fixé à **Alerte** pour éviter la lassitude.

### Fonctionnement
- Le backend interroge `api.vigieau.gouv.fr` toutes les `DROUGHT_CHECK_INTERVAL_MS`
  (route interne `GET /eau/restrictions/check`, polling lancé par `index.js`).
- **Double requête** (ADR-0009) : l'API est interrogée par **coordonnées du bourg**
  (`VIGIEAU_LAT`/`VIGIEAU_LON` — le chemin utilisé par vigieau.gouv.fr pour une
  adresse) **et** par **code commune** ; le niveau **le plus grave** est retenu.
  Les deux chemins de l'API peuvent diverger (zone AEP « eau potable » absente de
  l'index par commune, constaté le 15/07/2026) — on ne sous-estime jamais.
  Le résultat de **chaque** requête est journalisé dans le champ `attempts`
  (`path` = `coordonnees` / `commune`, `ok`, `reason`, `detail`) : c'est ce qui
  permet au check 🧪 Services de dire **laquelle** des deux est tombée, et pourquoi.
- Au passage à **Alerte ou plus**, il crée une **actualité** `source: vigieau`,
  envoie un **push** aux abonnés actus, et publie sur **Facebook** si
  `AUTO_POST_DROUGHT_ALERTS=true`. Les consignes clés (usages interdits/réduits)
  sont incluses, avec un lien vers `vigieau.gouv.fr`.
- Au **retour sous le seuil**, une actu « fin des restrictions » est publiée.

#### Quand une notification part — et quand elle ne part pas (ADR-0011)
Ce qui déclenche une notification est un **changement de niveau confirmé**, jamais
un simple changement d'arrêté (le texte publié serait identique) :

| Situation | Notification ? |
|---|---|
| Niveau **inchangé** (même si l'arrêté change) | ❌ Non |
| **Montée** (Alerte ou plus) | ✅ Oui, tout de suite |
| **Baisse** vue par une **lecture partielle** (une des deux requêtes VigiEau en échec) | ❌ Non — et le niveau lu est ignoré |
| **Baisse** confirmée par **2 lectures complètes** consécutives | ✅ Oui (fin des restrictions, ou actu du nouveau niveau) |
| Niveau **indéterminé** (API injoignable) | ❌ Non, rien n'est modifié |

> ⚠️ Une **lecture partielle** ne peut que **sous-estimer** le niveau (elle voit
> moins de zones). Elle est donc bonne pour **alerter**, jamais pour **rassurer** :
> c'est ce qui a causé le double envoi « alerte » puis « crise » des 29–30/07/2026
> alors que la commune n'avait pas quitté le niveau crise.
>
> Conséquence assumée : une **levée** réelle est annoncée avec un cycle de retard
> (~12 h avec un cycle de 6 h). La ligne « Restrictions » de l'app, elle, reste
> en temps réel.

- **État mémorisé** : Redis `mat:vigieau:last` (dernier niveau notifié) +
  `mat:vigieau:pending` (baisse en cours de confirmation) + verrou anti-course
  `mat:vigieau:claim:*`. Les deux premières clés ont un **miroir mémoire** : un
  hoquet Redis (429 Upstash) ne fait plus repartir une notification déjà envoyée.
- **Visuels** : chaque niveau a sa carte 1200×630 (`img/secheresse/secheresse-{vigilance,alerte,alerte-renforcee,crise,fin}.png`
  côté app), illustrant l'actu / le push / le post Facebook — comme les visuels de
  vigilance météo. Régénérables via `node scripts/generate-secheresse-cards.js`
  (repo `app-mezieres`). URL de base surchargeable par `DROUGHT_IMG_BASE` (défaut :
  `https://mezieres-lez-clery.fr/img/secheresse`).

### Dépannage
| Symptôme | Piste |
|---|---|
| Niveau 🟡 « indéterminé » dans 🧪 Services | API VigiEau injoignable sur les deux requêtes (coordonnées + commune) — réessai au prochain cycle |
| 🟡 « lecture partielle » dans 🧪 Services | Une seule des deux requêtes VigiEau a abouti : le niveau affiché peut être sous-estimé. Aucune baisse n'est actée dans cet état (ADR-0011) — réessai au prochain cycle. **Le message nomme la requête tombée et sa cause** (« requête par commune en échec (409 multi-zones) », « … (HTTP 503) », « … (API injoignable) ») ; le détail par requête est dans `attempts` (JSON du check, et `GET /eau/restrictions`) |
| « lecture partielle » qui **dure** (plusieurs cycles) alors que le niveau est ≥ Alerte | ⚠️ Dans cet état, une **levée** des restrictions ne serait **jamais** publiée (règle 3 d'ADR-0011) — le message du check le dit. Lire la cause : `409 multi-zones` sur la requête **par commune** est structurel (la commune relève de plusieurs zones d'un même type) et peut persister ; `HTTP 5xx` / `API injoignable` sont passagers. Dans le cas structurel, la requête par coordonnées suffit pour alerter, mais il faut publier la levée **à la main** (actu) plutôt que d'attendre |
| Deux notifications sécheresse pour le même niveau | Ne devrait plus arriver (ADR-0011) : seul un changement de niveau notifie. Si ça se reproduit, regarder les logs `🚱 VigiEau` — la ligne indique la raison retenue (`unchanged`, `escalation`, `descent-incomplete`, `descent-pending`…) |
| « Fin des restrictions » annoncée alors que la sécheresse continue | Ne devrait plus arriver : une baisse exige 2 lectures complètes consécutives (ADR-0011) |
| La levée des restrictions tarde à être annoncée | Normal : ~12 h (2 cycles) le temps de confirmer, pour ne pas annoncer une fausse levée |
| Niveau plus bas que vigieau.gouv.fr pour une adresse du bourg | Ne devrait plus arriver (double requête, ADR-0009). Vérifier `VIGIEAU_LAT`/`VIGIEAU_LON` (point dans la commune) et comparer avec `GET /eau/restrictions` |
| Pas de post Facebook en Alerte | `AUTO_POST_DROUGHT_ALERTS` ≠ `true` sur Render (le push + l'actu partent quand même) |
| Forcer un test | `GET /eau/restrictions/check?force=1` (recrée l'actu même sans changement) |

---

## 5quater. Publier une actualité à plusieurs photos

Depuis la v4.109, une actualité peut porter **jusqu'à 6 photos**.

### Côté admin (onglet 🔔 Actualités)

- Le sélecteur de photos accepte **plusieurs fichiers** d'un coup (ou plusieurs
  passages : les images s'ajoutent à la liste).
- Chaque vignette se **déplace** (◀ ▶) et se **retire** (✕). La **première** porte
  l'étiquette « Couverture ».
- ⚠️ **La couverture n'est pas un détail** : c'est la seule image qu'on voit dans la
  liste des actualités, sur la **notification push** et dans la version ordinateur de
  l'app. Les autres ne se découvrent qu'en ouvrant l'article.
- Les photos sont **redimensionnées dans le navigateur** avant l'envoi (1600 px). Inutile
  de les préparer : envoyez les originaux.

### Côté habitant

Les photos se parcourent par **balayage horizontal**, sur la carte comme dans l'article.
Un compteur (« 2 / 5 ») et deux boutons ◀ ▶ sous l'image permettent aussi de naviguer à la
souris, au clavier ou au lecteur d'écran. Une actualité à **une seule** photo s'affiche
exactement comme avant.

### Côté Facebook

Un **seul** post porte toutes les images (elles sont d'abord envoyées « non publiées »,
puis attachées au post). Le récapitulatif de publication l'indique : « 📘 Facebook — avec
4 photos ».

| Ce que dit le récapitulatif | Ce qui s'est passé |
|---|---|
| `avec N photos` | Un post, N images. Normal. |
| `avec N photos (1 photo(s) refusée(s) par Facebook)` | Le post est parti avec les autres. Une image a été rejetée (format, poids, modération) — l'actu de l'app, elle, les a toutes. |
| `texte seul` + *(photo non envoyée, fallback texte)* | **Aucune** photo n'a été acceptée. Le post existe, sans image. Regarder 🪲 Logs (module `facebook`). |
| `Publication photo incertaine (délai ou réseau)` | Le post a **peut-être** été créé. ⚠️ **Vérifier la page Facebook avant de réessayer**, sinon doublon. |

### Depuis Facebook vers l'app (le sens inverse, v4.115)

Cela marche aussi dans l'autre sens : un post `#MAT` publié **sur la page
Facebook** avec plusieurs photos crée une actualité qui les porte **toutes**, dans
le même ordre, la première servant de couverture. Même plafond de 6.

⚠️ Jusqu'à la v4.115, seule la couverture était reprise, et **rien ne le disait** :
l'actualité s'affichait normalement, avec une image. Si une actu ancienne n'a
qu'une photo alors que le post en avait six, c'est cela — il faut la republier
depuis l'admin pour récupérer les autres.

### Dépannage

| Symptôme | Piste |
|---|---|
| « Seules les N premières photos ont été ajoutées » | Plafond de 6 par actualité. |
| Post Facebook publié **sans aucune photo** alors que le récapitulatif annonçait « avec N photos » | Corrigé le 27/09/2026. Le `POST /feed` final partait en **JSON** avec des clés `attached_media[0]` : Graph API ignore ce nom inconnu **sans erreur** et publie le texte seul. Il part désormais en **formulaire** (`buildMultiPhotoFeedBody`, `lib/actu.js`), verrouillé par `test/actu-facebook-multiphoto.test.js`. Les posts concernés ne se réparent pas : les supprimer sur Facebook puis « Republier » depuis l'admin. |
| Un post Facebook à 6 photos n'en donne qu'une (ou aucune) dans l'app | 🪲 Logs : comparer `📰 … (N image(s) annoncée(s))` et `💾 … (N photo(s))`. Un `Récupération des images Facebook impossible` pointe un `PAGE_ACCESS_TOKEN` à régénérer. |
| Une photo manque dans l'app mais est sur Facebook | Regarder 🪲 Logs : l'envoi Cloudinary de cette image a pu échouer. L'actu est alors refusée en bloc (rollback) — si elle existe, c'est qu'elles sont toutes passées. |
| Publication **programmée** refusée avec une erreur sans texte clair | Corrigé en v4.109 : la route n'était pas en « corps large » et répondait 413 dès 256 Ko de photo. |
| La mairie supprime une actu : les images sont-elles libérées ? | Oui, **toutes** (v4.109). Avant, seule la couverture l'était. |

---

## 5quinquies. Joindre une vidéo ou un son à une actualité (v4.130)

Champ « Vidéo ou son » du formulaire de publication : **un** fichier, **100 Mo** maximum.
Vidéo : MP4 ou WEBM. Son : MP3 ou M4A.

- ⛔ **Case d'accessibilité obligatoire**, revérifiée par le serveur :
  - **vidéo** → sous-titres **incrustés** dans l'image, et tout ce qui compte est
    **dit à l'oral** (une information seulement écrite ou montrée à l'écran manque
    aux personnes aveugles) ;
  - **son** → la **description** reprend ce qui est dit (transcription).
  Sans elle, la publication est refusée et le fichier supprimé. C'est ce qui garde
  l'app à **100 % RGAA** : regarder/écouter le fichier avant de cocher.
- Le fichier part **directement** chez Cloudinary au clic sur « Publier » (barre de
  progression sur le bouton), dossier `mat/actus-media`. Route :
  `POST /admin/actus/media/signature` ; relecture et validation : `lib/actu-media.js`.
- **Facebook ne reçoit pas le média** : le post part avec le texte et les photos, et le
  récapitulatif l'indique en avertissement.
- La liste des actualités affiche 🎬 / 🎧 à côté des photos.
- Supprimer l'actu (ou la purger, ou annuler sa programmation) supprime le fichier.

| Message | Cause |
|---|---|
| `Accessibilité non confirmée` | Case non cochée (ou client admin pas à jour). |
| `Un son exige un texte d'actualité…` | Description vide avec un MP3. |
| `Format « … » non accepté` / `Fichier trop lourd` | Le fichier a été refusé **et supprimé** de Cloudinary. |
| `Média introuvable chez Cloudinary` | L'envoi n'a pas abouti — republier. |
| `Envoi du média impossible : …` | Échec de l'envoi direct (réseau, quota Cloudinary). Rien n'est publié. |

⚠️ Si la page se ferme pendant la publication **après** l'envoi du fichier, il peut
rester orphelin dans `mat/actus-media` : le supprimer depuis la console Cloudinary.
⚠️ La vidéo consomme vite les crédits Cloudinary de l'offre gratuite.

## 5bis. Notifications push citoyens (signalements / demandes / bugs)

### Comment ça marche

Quand un citoyen soumet un signalement, une demande ou un bug depuis l'app :

1. Le backend génère un UUID (`notifyToken`) et écrit `MAT-REF: {uuid}` dans la description de la carte Trello — c'est le lien carte ↔ citoyen.
2. Le frontend stocke l'UUID en `localStorage` et enregistre l'abonnement push du citoyen via `POST /notify/register-token`.
3. Quand vous **déplacez la carte** dans Trello (changement de statut) ou **ajoutez un commentaire**, le webhook Trello en est notifié et envoie automatiquement un push au citoyen.

> Les deux onglets admin **🚨 Signalements** et **🔔 Push** permettent aussi d'envoyer manuellement un push (via `PATCH /admin/signals/:id`).

### Tableau de routage

| Type de carte | Changement de statut | Commentaire mairie | Ouvre dans l'app |
|---|---|---|---|
| `[Signalement]` | ✅ push | ✅ push | Onglet Signalements |
| `[BUG]` | ✅ push | ✅ push | Onglet Bugs |
| `[Demande]` | ✅ push | ✅ push | Onglet Contact |

> ⚠️ Le push ne fonctionne que si la carte contient `MAT-REF: {uuid}` dans sa description. Les cartes créées **manuellement** dans Trello (sans passer par l'app) ne notifient personne.

### Le secrétariat répond sans compte Trello (demandes)

Chaque **demande** (formulaire « Contacter la mairie ») part aussi par mail à `DEMANDE_EMAIL`, expéditeur `MAT — Demandes`. Le mail contient le nom, l'e-mail, le téléphone, le message et un bouton **« Répondre ou clôturer la demande »** :

| Sur la page du lien | Dans Trello | Côté habitant |
|---|---|---|
| **Envoyer la réponse** (case « clôturer » cochée par défaut) | Commentaire = la réponse, carte → liste « Résolu » | Push « 💬 Nouveau message de la mairie » avec le texte (600 car. max — l'app n'affiche pas les réponses aux demandes, la notification est le seul endroit où il la lit) |
| **J'ai répondu autrement — clôturer** (téléphone, e-mail, guichet) | Note interne `🔒 …` + carte → « Résolu » | Push « ✅ Votre demande a été traitée » |
| **Marquer « en cours »** | Carte → « En cours » | Push « 🔵 … en cours de traitement » |

- **Répondre** dans la messagerie écrit directement à l'habitant (`Reply-To` = son e-mail, s'il en a laissé un) — il faut ensuite clôturer avec le bouton.
- Le lien vaut **pour cette seule carte** et **60 jours** (jeton HMAC, aucun état serveur). Ne pas le transférer : il suffit pour répondre au nom de la mairie.
- La page dit au secrétariat si l'habitant a **effectivement** été notifié ; sinon, elle invite à l'appeler ou à lui écrire.
- ⚠️ Un commentaire Trello qui **commence par 🔒** n'est **jamais** envoyé à l'habitant (note interne) — utilisable aussi depuis Trello.
- Le push part de la page **et** du webhook Trello, avec le même `tag` : le téléphone remplace la notification sans sonner deux fois (même schéma que `PATCH /admin/signals/:id`).
- Code : `lib/demande-reponse.js`, `routes/demande-reponse.js` ; tests : `test/demande-reponse.test.js`.

### Prérequis

- Variables `TRELLO_KEY`, `TRELLO_TOKEN`, `TRELLO_LIST_ID_SIG`, `TRELLO_LIST_ID_BUG`, `TRELLO_LIST_ID_DEMANDE` définies sur Render.
- Le **webhook Trello** enregistré sur le board (onglet 🧪 Services → bouton « Activer le webhook Trello », ou `POST /admin/trello/register-webhook`).

### Si les notifications ne partent pas

| Symptôme | Piste |
|---|---|
| Aucun push à la création de la carte | `MAT-REF:` absent dans la description → la carte a peut-être été créée manuellement |
| Aucun push au changement de statut | Vérifier que le webhook Trello est actif (onglet 🧪 Services) |
| Aucun push au commentaire | Vérifier que le nom de la carte commence par `[Signalement]`, `[BUG]` ou `[Demande]` |
| Push partait avant, plus maintenant | L'endpoint push du citoyen a expiré ; il se re-synchronisera automatiquement à la prochaine ouverture de l'app |

---

## 6. Le diagnostic des services (onglet 🧪 Services)

Lance un test en direct de chaque brique. Statuts : 🟢 OK · 🟡 attention · 🔴 problème.

| Check | Ce qu'il vérifie |
|-------|------------------|
| 🌲 Serveur API | Le backend répond (la version affichée est lue dans `package.json`) |
| 🟩 **Node.js (runtime)** | Version de Node du serveur face au socle de sécurité (voir §6ter) |
| 🗄️ Redis / Upstash | Lecture/écriture du stockage |
| 🌤️ Open-Meteo | Récupération météo de la commune |
| 📊 **Normales saisonnières (ERA5)** | Normales 1991-2020 en cache, et celles du mois en cours (voir §6quinquies) |
| ⚠️ Vigilance Météo-France | Flux vigilance du département 45 |
| 🚌 Bus Rémi (cache) | Horaires bus (PDF → IA). En cas d'échec, le **dernier bon horaire est conservé** (pas de « en erreur » qui écrase le cache) et un rafraîchissement **périodique automatique** (toutes les 30 min, backoff 1 h après échec) retente sans intervention |
| 📅 Agenda public | Lecture du calendrier Google (iCal) |
| 🗓️ Google Calendar (écriture) | Création/suppression d'un événement test |
| 📌 Trello | Listes bug/signalement/demande accessibles |
| 🤖 Mistral | L'IA française répond. En échec, la ligne porte le **message de Mistral** (« HTTP 429 — … ») : lui seul dit quelle limite est atteinte. Un 429 n'est pas une clé refusée (401) ; le vérifier dans la console Mistral (limites, offre). MEL, elle, retente **une fois** après 2 s sur un 429 ; le diagnostic, non |
| 📘 Facebook Page | Token de page valide (sortant) |
| 📡 **Webhook Facebook (entrant)** | Abonnement au `feed` + présence de `FACEBOOK_APP_SECRET` (voir §5) |
| 🚱 **Restrictions sécheresse (VigiEau)** | Niveau sécheresse courant de la commune (voir §5ter) |
| 🔔 Notifications push | Clés VAPID + nombre d'abonnés |
| 🏘️ **Compteur installations** | Total d'installations PWA + celles du jour — le **même chiffre** que le mail quotidien et le badge de l'app (voir §6ter) |

---

## 6quinquies. Normales saisonnières (check 📊)

### Ce que c'est, et ce que ce n'est pas

L'application affiche, dans la fenêtre météo, l'écart entre la maximale du jour et la
**normale du mois**. Ces normales sont calculées par le backend sur la période
**1991-2020**, à partir de la **réanalyse ERA5** (ECMWF) servie par l'API archive
d'Open-Meteo, interrogée aux coordonnées de la commune.

> ⚠️ **Ce n'est pas une station Météo-France.** ERA5 est une maille de modèle, pas un
> relevé de terrain. L'app l'écrit noir sur blanc sous la valeur affichée
> (« réanalyse ERA5 »), et le payload le porte (`reanalyse: true`, `station: null`).
> Ne jamais présenter ces valeurs comme un relevé de station : c'est exactement la
> faute que l'ADR-0022 de l'app a corrigée en supprimant les anciennes normales
> codées en dur, qui n'avaient ni station ni période.

### Fonctionnement

- Calculées **une seule fois**, puis conservées en Redis (`mat:meteo:normales:v1`,
  TTL 6 mois) et en mémoire. Une normale trentenaire ne bouge pas.
- Le calcul part **en arrière-plan** : il ne retarde jamais la réponse de
  `/meteo/commune`. Tant qu'il n'a pas abouti, l'app n'affiche simplement aucun écart.
- **Tout ou rien** : si un seul mois n'a pas au moins 80 % de ses jours mesurés, le
  calcul échoue entièrement. Onze mois sur douze ne se servent pas.
- Après un échec, une nouvelle tentative n'a lieu qu'au bout de **6 heures**.

### Le check 📊

| Statut | Signification |
|---|---|
| 🟢 | Normales en cache. Le message donne celles du mois en cours (`21.5°C / 12.1°C`). |
| 🟡 | Pas encore calculées — **aucun écart n'est affiché dans l'app**, mais rien n'est cassé. |
| 🔴 | Erreur de lecture (Redis). |

### Forcer le calcul

```
GET /meteo/normales?calcul=1
```

Répond `503 { "disponible": false }` tant que le calcul n'a pas abouti — jamais des
valeurs partielles. Compter jusqu'à une minute : la requête porte sur trente ans de
valeurs quotidiennes.

| Route | Auth | Rôle |
|---|---|---|
| `GET /meteo/normales` | non | Normales + provenance (surtout pour le diagnostic) |
| `GET /meteo/normales?calcul=1` | non | Force le calcul si absent |
| `GET /meteo/commune` | non | Les porte déjà dans le champ `normales` — l'app n'a **aucun** appel supplémentaire à faire |

---

## 6sexies. Le mail de stats quotidien — pourquoi son HTML est écrit ainsi

Le rapport part chaque soir à partir de 22 h (heure de Paris) vers
`DAILY_STATS_EMAIL`, via Resend (`routes/admin-email.js`). On peut le déclencher
à la main depuis l'admin, ou par `GET /cron/stats?key=CRON_SECRET&force=1`.

⛔ **Son gabarit ne contient ni feuille de style, ni classe CSS, ni `display:grid`.**
Ce n'est pas un oubli. Le mail arrivait auparavant **en texte brut** chez le
destinataire : toute sa mise en forme vivait dans un bloc `<style>` du `<head>`,
que Gmail (selon le type de compte et l'application), Outlook.com, Yahoo et
plusieurs applis mobiles **suppriment à la réception**. Les classes ne peignaient
alors plus rien, et il ne restait que le texte — sans la moindre erreur visible,
puisque le HTML était valide et s'affichait parfaitement dans un navigateur.

Les trois règles à respecter pour toute évolution du mail :

| Règle | Pourquoi |
|---|---|
| Tout style en attribut `style=` sur l'élément peint | Un bloc `<style>` est supprimé par une partie des clients |
| Chaque `<td>` de texte déclare sa propre `font-family` | Sous Outlook, une cellule n'hérite pas de la police de `<body>` |
| Mise en page en `<table>` (helpers `card`, `statCell`, `statGrid`) | `grid` et `flex` sont ignorés par Outlook (moteur Word) |

### Signalements en attente et échecs de MEL

- **« Signalements en attente »** se compte **dans Trello** (cartes `[Signalement]` dont
  la liste n'est ni « en cours » ni « résolu »), avec la même lecture que l'app. ⛔ Jamais
  sur le journal Redis `mat:signals` : il n'a pas de statut et mélange signalements, bugs
  et demandes — le mail du 30 décembre 2026 annonçait **82** en attente pour **6** réels.
  Trello injoignable : le mail affiche « — / Trello illisible ce soir », pas un 0. Les
  bugs et les demandes ne sont pas comptés.
- **« MEL n'a pas pu répondre »** n'apparaît que s'il y a eu des échecs depuis le dernier
  mail : nombre et **cause** (clé refusée, crédit épuisé, quota, délai dépassé, panne…).
  File `mat:mel:echecs` (`lib/mel-echecs.js`), vidée après un envoi réussi. Seule la cause
  est gardée, jamais la question : cette carte ne dépend donc pas du réglage qui active
  le journal des questions. Suite à donner : 🧪 Services → 🤖 Mistral (§6).

### Ajouter un service au mail et au tableau de bord

Le comptage d'usage est **générique** : `POST /stats/track` accepte n'importe quel
nom de `service`, l'agrège dans `parJour[jour]`, et le mail liste tout ce qu'il y
trouve. Il n'y a donc **rien à ajouter côté route ni côté stockage** — seulement un
libellé, sinon le chiffre s'affiche sous son identifiant technique :

| Où | Quoi |
|---|---|
| `routes/admin-email.js` → `SVC_LABELS` | le libellé dans le mail quotidien |
| `app-mezieres/admin.html` → `SVC_LABELS` et `icons` | le libellé et l'icône du tableau de bord |
| `app-mezieres/admin.html` → la liste **`services`** | ⚠️ **celle-ci est explicite** : un service qui n'y figure pas est compté mais **n'apparaît nulle part** dans le tableau de bord |

Exemple en place depuis la v4.106 : `jeu` — « 🎮 Jeu du moment ». Il compte les
**ouvertures du jeu, une fois par appareil et par jour** (le chiffre est donc un
nombre de personnes, pas de clics), et **rien de la partie** : ni score, ni durée,
ni nombre de parties. Comme tous les services détaillés, il obéit au réglage
« statistiques détaillées » : coupé, il ne compte plus.

Le payload Resend porte aussi une variante `text` : un client réglé pour préférer
le texte reçoit un rapport lisible, pas un HTML dépouillé.

`test/email-stats-format.test.js` refuse toute réapparition d'un bloc `<style>`,
d'un `class=`, d'une mise en page `grid`/`flex` ou d'un envoi sans variante texte.
Détail de la décision : `docs/adr/0014-mail-html-sans-feuille-de-style.md`.

### Lire la carte « Fréquentation » — quatre compteurs, quatre choses différentes

⛔ **`app_open`, `app_resume`, `mel` et `installation` ne sont pas des services.**
Les mélanger aux autres rend le mail incompréhensible, et ça s'est produit : le
rapport du **6 septembre 2026** annonçait **182 visiteurs uniques (+98 % vs hier)**
au-dessus d'un classement de services plafonnant à **36**. L'écart n'était pas une
erreur de mesure — c'était le lancement de l'app, l'événement le plus nombreux de
la journée, qui n'apparaissait **nulle part** : exclu du tableau des services, et
fondu dans un total baptisé « Accès app » qui, lui non plus, n'en comptait rien.
Voir `docs/adr/0015-un-total-qui-absorbe-l-evenement-qu-il-devait-montrer.md`.

| Pastille | Ce que c'est | Piège |
|---|---|---|
| **Visiteurs uniques** | appareils distincts (`x-device-id`) ayant tapé `/stats/track` | **toujours comptés**, quel que soit le réglage de stats |
| **Ouvertures de l'app** | `app_open` — une fois par appareil et par jour | comptage **optionnel** : réglage « Ouvertures de l'application ». Coupé, la pastille affiche « — comptage désactivé », jamais un `0` muet |
| **Écrans ouverts** | MEL + les services | ni un lancement, ni un retour en avant-plan, ni une installation n'ouvre un écran |
| **↩️ Retours en avant-plan** | `app_resume`, sous le tableau | signal de navigation : il **trustait la 1re place** du classement (79 contre 36 pour le vrai n° 1) |

⚠️ **« Visiteurs uniques » nettement supérieur à la somme des services est normal** :
météo, actualités, alerte et prochaine manifestation se lisent **depuis l'accueil**,
sans ouvrir d'écran, donc sans le moindre événement. Le mail le dit sous le tableau.

⚠️ **Si « Ouvertures de l'app » affiche « comptage désactivé »**, c'est le réglage
qui est décoché : admin → **Réglages** → « Ouvertures de l'application ». Les
visiteurs uniques continuent d'être comptés, mais `parJour[jour].app_open` reste à
`0` et les courbes d'ouvertures du tableau de bord restent plates.

La décomposition est faite par `splitDayStats` (`lib/stats.js`), verrouillée par
`test/stats-frequentation.test.js` — qui rejoue la journée réelle du 6 septembre.

### Section « 🗞️ Ils parlent de MAT » (veille presse)

Presse, sites et publications publiques qui parlent de MAT. La recherche **n'a pas
lieu ici** : le workflow quotidien `app-mezieres/.github/workflows/veille-presse.yml`
(18h40 UTC) la confie à un agent, filtre le résultat contre sa mémoire versionnée
(`app-mezieres/veille/presse-vues.json` — **un lien envoyé ne revient jamais**) et
POSTe les seules nouveautés à `POST /cron/veille-presse` (en-tête `X-Cron-Key` =
`CRON_SECRET` ; le paramètre `?key=` est refusé).

- File d'attente Redis `mat:veille:presse` (`lib/veille-presse.js`), plafonnée à 30
  items, **vidée après un envoi réussi** du mail — un mail raté garde ses items.
- Section absente quand la file est vide ou Redis injoignable.
- Route en `503` si la file n'a pas pu être écrite : le workflow ne committe alors pas
  sa mémoire, les items repartent le lendemain.
- Laisser revenir un lien : retirer son entrée de `veille/presse-vues.json` (dépôt app).
- Tests : `test/veille-presse.test.js`. Voir `app-mezieres/docs/adr/0054-…`.

---

## 6ter. Le compteur d'installations (badge de l'app)

Un seul chiffre, trois affichages, **une seule source** : `services.installation`
dans `mat:stats`.

| Où | Ce qui est affiché |
|----|--------------------|
| Mail quotidien | « Installations PWA (total) » (+ celles du jour) |
| Tableau de bord admin | `totalInstalls` |
| App habitant (badge d'accueil) | `GET /api/install-count` → « 🏘️ N Macérien(ne)s ont installé MAT » |

Ce que ça compte : un **événement d'installation** par navigateur/appareil
(installation Android/Chrome ou 1er lancement en mode « app » sur iOS). Réinstaller
ou vider le stockage du navigateur recompte l'appareil ; le chiffre est donc un
ordre de grandeur, pas un nombre d'habitants distincts.

**Si le badge de l'app diverge du mail** :

1. Onglet 🧪 Services → ligne **🏘️ Compteur installations**. Statut 🟡 avec
   « ancienne clé de cache encore présente » = une valeur figée traîne dans
   `mat:install_count_cache` (elle est purgée automatiquement au premier appel de
   `/api/install-count` après redémarrage — c'était la cause de l'écart
   585 / 323 de juillet 2026, cf. ADR-0010).
2. Sinon c'est l'app de l'habitant qui tourne encore sur une version précédente :
   le badge revalide sa valeur à chaque ouverture, mais le Service Worker sert la
   page en cache et applique la nouvelle version au lancement suivant. Fermer
   complètement l'app puis la rouvrir suffit.

### Corriger le total (doublons d'un ancien import)

Onglet **🗑️ Purge** → carte **🏘️ Compteur d'installations** : saisir le nouveau
total, « Corriger ». L'ancienne et la nouvelle valeur sont tracées dans 🪲 Logs.

En ligne de commande, même effet :

```bash
curl -X POST https://chatbot-mairie-mezieres.onrender.com/admin/stats/installations \
  -H "Content-Type: application/json" -H "x-admin-token: $ADMIN_PASSWORD" \
  -d '{"total": 361}'
# → {"ok":true,"previous":585,"total":361}
```

⚠️ **Ne jamais écrire les clés de statistiques directement dans Redis** (console
Upstash, script) : le serveur garde les stats en **cache mémoire** et les réécrit
au flush suivant (≤ 5 min), ce qui écraserait la correction. Elle doit passer par
le process en cours, donc par la route ci-dessus. Le badge des habitants suit à
leur prochaine ouverture de l'app ; le mail, dès l'envoi suivant.

---

## 6ter bis. Ce que consomment les statistiques (et ce que la commune peut encaisser)

### Deux quotas, et ce n'est pas celui qu'on regarde qui limite

L'offre gratuite Upstash tient en trois plafonds : **500 000 commandes par
mois**, **256 Mo** de données et une enveloppe de **bande passante** (~10 Go/mois).
Le tableau de bord affiche les deux premiers ; la bande passante, non — elle se
lit dans la console Upstash.

Or **les statistiques ne coûtent quasiment aucune commande** : `POST /stats/track`
n'écrit qu'en mémoire, et un flush périodique persiste le tout. Couper les
réglages « statistiques détaillées » ne libère donc **rien** sur le quota de
commandes : le visiteur unique est enregistré dans tous les cas, si bien que la
journée en cours est de toute façon réécrite à chaque flush.

Ce que les statistiques coûtent, ce sont des **octets**. Jusqu'à la v6.6,
`mat:stats` était un seul JSON réécrit **intégralement** toutes les 5 minutes,
soit 288 fois par jour : à 1 Mo de blob, ~300 Mo par jour et ~10 Go par mois —
toute l'enveloppe, pour une commune de 1 500 habitants. Depuis, la persistance
est coupée en deux (voir ADR-0017) :

| Clé | Contenu | Réécrite |
|---|---|---|
| `mat:stats:courant` | jour + mois en cours, compteurs cumulés | à chaque flush (288 ×/jour) |
| `mat:stats:socle` | tout l'historique clos | quand il change (bascule de jour, purge) ou 1 ×/jour |

### Où lire la consommation réelle

Onglet **Vue générale** → bloc Redis, champ `stats` :
`tailleCourant`, `tailleSocle` et `bandePassanteJourMo` (l'estimation
`courant × 288 + socle`). C'est le chiffre à surveiller ; s'il dépasse quelques
dizaines de Mo par jour, chercher ce qui a regrossi dans la tranche du jour.

### Combien d'utilisateurs l'installation peut-elle encaisser

Ordres de grandeur, sur le plan gratuit et une seule instance Render :

| | Limite par commandes | Limite par bande passante |
|---|---|---|
| Avant (blob unique) | ~3 000 visiteurs/jour | **~30 visiteurs/jour** ← le vrai mur |
| Après (socle + tranche) | ~10 000 visiteurs/jour | non contraignante |

Le plancher de commandes, trafic nul, est de quelques centaines par jour (flush
des stats, miroirs des listes programmées, cache météo). Chaque visite ajoute
ensuite **1 à 3 commandes** au plus.

⚠️ **La carte « Commandes aujourd'hui » compare encore à 10 000/jour**, le
plafond de l'ancienne formule Upstash, abandonné depuis mars 2025 au profit des
500 000/mois. Le pourcentage journalier est donc pessimiste : c'est la carte
**« Commandes ce mois »** qui fait foi.

---

## 6ter. Mettre à jour Node.js (check 🟩 « Node.js (runtime) »)

### Pourquoi ce check existe

Render ne recompile **qu'au déploiement**. La variable `NODE_VERSION` du
`render.yaml` vaut `"22"` : à chaque build, Render installe la dernière 22.x
disponible — mais tant qu'aucun déploiement n'a lieu, le serveur continue de
tourner sur la version installée le jour du dernier build. Un correctif de
sécurité Node peut donc sortir sans que le backend en bénéficie, **sans aucun
signe visible**. Le check 🟩 rend cet écart lisible depuis l'admin.

### Ce qu'affiche le check

Il compare `process.version` au socle déclaré dans `lib/node-baseline.js` :

| Couleur | Signification |
|---|---|
| 🟢 Vert | Version ≥ socle de sécurité de la ligne, aucun avis en attente |
| 🟡 Jaune | Version conforme au socle **mais** une publication de sécurité est annoncée sans versions correctives encore connues — ou version illisible |
| 🔴 Rouge | Version antérieure au socle, **ou** ligne Node qui n'est plus maintenue |

### Procédure quand le check est 🔴 ou 🟡

1. **Vérifier les versions correctives** sur <https://nodejs.org/en/security/>
   (la veille hebdomadaire les signale aussi).
2. **Mettre à jour `lib/node-baseline.js`** : reporter la version de chaque ligne
   dans `MIN_SAFE_BY_LINE`, mettre `BASELINE_UPDATED` à la date du jour, et
   remettre `PENDING_ADVISORY` à `null` une fois les versions connues.
3. **Relever le plancher** `engines.node` dans `package.json` (même valeur que
   la ligne 22 du socle).
4. **Redéployer le backend** — c'est l'étape qui installe réellement le nouveau
   Node. Un push sur `main` suffit (`autoDeploy: true`). S'il n'y a rien à
   pousser : Render → service `chatbot-mairie-mezieres` → **Manual Deploy** →
   **Clear build cache & deploy** (le cache de build fige sinon le runtime).
5. **Re-lancer 🧪 Services** et vérifier que 🟩 est repassé au vert.

> ℹ️ Changer de **ligne** Node (22 → 24 LTS par exemple) demande en plus de
> modifier `NODE_VERSION` dans `render.yaml` et `node-version` dans les
> workflows GitHub Actions des deux dépôts.

### Dépendances npm

La CI lance `npm audit --audit-level=high` en **non bloquant** à chaque push.
Les avis `high`+ doivent être traités rapidement ; les avis `moderate` issus de
la chaîne `googleapis` → `googleapis-common` → `gaxios` → `uuid` demandent une
montée majeure de `googleapis` (breaking) et sont suivis à part.

---

## 6bis. Suivi du kit réplication « Partager »

La page `partager.html` de l'app (générateur de prompt pour répliquer MAT dans
une autre commune) remonte deux types d'information au backend :

1. **Compteurs anonymes** (déjà en place) : `partager_visite` (ouverture de la
   page) et `partager_prompt` (clic « Générer mon prompt ») via `/stats/track` —
   visibles dans les stats habituelles.
2. **Profil de la commune intéressée** : à la génération du prompt, le formulaire
   envoie `POST /stats/partager` avec le **nom de la commune**, la **population**,
   le **budget mensuel souhaité** et le **niveau informatique** déclarés (plus
   hébergeur et mode souverain). Le profil n'est envoyé que si le nom de commune
   est renseigné. Données de collectivité, pas de données personnelles ; une
   mention l'indique sur la page.

Stockage : liste Redis `mat:partager:profils` (plafonnée aux 500 dernières
entrées, LPUSH + LTRIM). Consultation :

- **Mail quotidien « MAT stats »** : carte « 🧩 Kit réplication “Partager” » —
  visites/prompts du jour et total, plus le tableau des communes ayant généré un
  prompt dans la journée (commune, habitants, budget, niveau, 🇫🇷 si mode
  souverain).
- **`GET /admin/partager-profils`** (token admin) : liste complète des profils
  collectés, du plus récent au plus ancien.

### Les profils d'essai ne sont pas enregistrés

Les essais faits depuis la page (« ville test », « Cancale »…) passent par le
même formulaire que les vraies communes intéressées : sans garde-fou, ils
arrivent chaque matin dans le mail comme de véritables prospects. Ils sont donc
écartés **à l'écriture et à la lecture** (`lib/partager.js`) :

| Écarté | Règle |
|---|---|
| `ville test`, `cancale` | liste par défaut, comparaison sans accents ni ponctuation (`Ville Test`, `VILLE-TEST`… comptent pour la même) |
| tout nom contenant le **mot** `test`, `tests`, `essai`, `essais` ou `demo` | mot entier uniquement — `Testelin` reste une vraie commune |
| ce que déclare `PARTAGER_IGNORE_COMMUNES` | noms séparés par des virgules, en plus des précédents (§4) |

`POST /stats/partager` répond alors `{"success":true,"ignored":true}` — la page
de l'habitant ne change pas de comportement — **sans rien écrire dans Redis**.
Le même filtre s'applique **à la lecture** (`GET /admin/partager-profils`, qui
renvoie en plus `ignored`, et mail quotidien) : les essais déjà collectés avant
ce garde-fou disparaissent des restitutions **sans avoir à toucher Redis**.

> ⚠️ Ce filtre ne concerne **que les profils nominatifs**. Les compteurs
> `partager_visite` / `partager_prompt` ne portent aucun nom de commune : ils
> comptent toujours les essais, et se purgent par date depuis l'onglet
> **🗑️ Purge** → « 📊 Stats usage par jour » (qui efface **tous** les services
> de la journée, et seulement les journées **antérieures** à la date choisie).

L'écriture est best-effort (un Redis en 429 ne bloque jamais la génération du
prompt côté habitant) et la route est rate-limitée (10 req/min/IP).

---

## 6quater. Documents du PLUi-H-D (onglet 📁 Documents)

La page « Grand dossier PLUi-H-D » de l'app affiche une liste de documents
officiels. Cette liste **s'administre depuis le tableau de bord** : onglet
**📁 Documents**, section « Documents du PLUi-H-D », en bas de l'onglet.

### Ajouter un document

Trois champs, puis **une** des deux options :

| Champ | Remarque |
|---|---|
| **Titre** | Ce que verront les habitants (ex. « Enquête publique — dossier complet ») |
| **Date du document** | Sert au tri (le plus récent en haut) **et** au déclenchement de la pastille « Nouveau » |
| **Option 1 — fichier PDF** | Le fichier est hébergé par l'application (Cloudinary). **4 Mo maximum** |
| **Option 2 — lien** | Adresse `https://` d'un document déjà en ligne (Drive, site de la CCTVL…). Aucune limite de taille |

> ⚠️ **Pourquoi 4 Mo ?** Le backend plafonne les envois à 6 Mo, et un fichier
> encodé pour le transport gonfle d'environ un tiers. Les gros documents
> d'urbanisme (diagnostic, PADD avec cartes) dépassent souvent ce seuil : pour
> ceux-là, déposez le fichier sur Drive ou sur le site de la CCTVL et **collez le
> lien**. L'écran refuse le fichier avant tout envoi et affiche la marche à
> suivre, plutôt que de laisser échouer la requête.

### Effet côté habitant

Dès qu'un document est ajouté, une pastille rouge **« Nouveau »** s'allume sur le
bandeau « Grand dossier » de l'accueil et sur l'entrée du menu en version
ordinateur — **sans attendre** que l'habitant ouvre la page. Elle s'éteint une
fois la page consultée. La clé de fraîcheur est *date du document le plus récent
+ nombre de documents* : elle rebascule donc à chaque ajout.

Les documents déjà reçus sont conservés localement sur l'appareil : la page reste
consultable **hors connexion**.

### Supprimer un document

Le bouton « Supprimer » de la ligne retire l'entrée **et** le fichier hébergé
s'il avait été envoyé depuis cet écran (un document ajouté par lien ne touche
évidemment pas à la cible du lien). L'action est tracée dans le **journal
d'audit** (onglet 🪲 Logs).

### Routes

| Route | Auth | Rôle |
|---|---|---|
| `GET /docs/plui` | non | Liste publique, lue par l'app |
| `POST /admin/docs/plui` | token admin | Ajout (`{titre, date, url}` ou `{titre, date, fileB64}`) |
| `DELETE /admin/docs/plui/:id` | token admin | Suppression (+ fichier Cloudinary) |

Stockage : clé Redis `mat:docs:plui`, avec le miroir mémoire habituel de
`lib/store.js`. Si Cloudinary n'est pas configuré (`CLOUDINARY_*` absentes),
l'envoi de fichier répond 503 avec un message invitant à utiliser un lien —
l'ajout par lien, lui, continue de fonctionner.

### ⚠️ Si un document envoyé affiche « HTTP ERROR 401 »

Cloudinary bloque **par défaut** la livraison des PDF (« types de médias
restreints »). Le fichier s'envoie sans erreur, apparaît dans la liste, et
répond 401 quand on clique dessus.

C'est traité dans le code : l'URL est **signée** à chaque lecture de
`GET /docs/plui` (`pluiDocUrl()` dans `lib/cloudinary.js`), et une URL signée
est délivrée même quand le type est restreint. Rien à faire côté console.

Si malgré tout un 401 persiste, le réglage de secours est dans la console
Cloudinary → **Settings → Security → Restricted media types** : retirer `PDF` de
la liste. Vérifier au passage que la clé `CLOUDINARY_SECRET` de Render est bien
celle du compte — une signature calculée avec une mauvaise clé produit
exactement la même erreur 401.

---

## 7. Suivi d'erreurs (Sentry)

Si `SENTRY_DSN` est défini sur Render, les erreurs serveur sont remontées à
Sentry (backend) ; le frontend a son propre suivi. Consultez le tableau de bord
Sentry pour repérer les anomalies en production. Sans `SENTRY_DSN`, le suivi est
simplement désactivé (l'app fonctionne normalement).

---

## 8. Déploiement & intégration continue

- **Frontend** : pousser sur `main` de `app-mezieres` → GitHub Pages
  redéploie automatiquement (site statique, aucun build).
- **Backend** : pousser sur `main` de `chatbot-mairie-mezieres` → Render
  redéploie automatiquement.
- **CI** (GitHub Actions) à chaque push / PR :
  - `app-mezieres` : vérification syntaxe + **tests E2E** (Playwright) ;
    audits **Lighthouse** et **EcoIndex** (hebdomadaires + manuels).
  - `chatbot-mairie-mezieres` : vérification syntaxe + tests golden-master.
- **Cache PWA** : après une modif du frontend, la version du Service Worker
  (`const CACHE` dans `service-worker.js`) est incrémentée pour forcer la mise à
  jour chez les utilisateurs.

---

## 9. Dépannage courant (FAQ)

| Symptôme | Piste |
|----------|-------|
| Un post `#MAT` ne remonte pas | Voir §5 (webhook / `FACEBOOK_APP_SECRET` / doublon) |
| Sécheresse : « Vigilance » affichée mais on ne se sent pas concerné | Normal : la vigilance n'impose aucune interdiction (voir §5ter). Notification seulement à partir d'Alerte |
| Pas d'alerte sécheresse alors qu'il y a des restrictions | Voir §5ter : niveau ≥ Alerte requis ; vérifier 🧪 Services 🚱 et `AUTO_POST_DROUGHT_ALERTS` |
| « Cache bus présent mais en erreur » | Ne devrait plus rester bloqué : le dernier bon horaire est conservé et un refresh périodique (30 min) retente seul. Si l'état persiste plusieurs heures, vérifier le lien du PDF source |
| Aucune notification push reçue (actus/déchets) | Onglet 🔔 Push : abonnés présents ? Clés VAPID définies ? Sur iPhone, l'app doit être **installée** (iOS 16.4+) |
| Citoyen ne reçoit pas de push sur son signalement | Voir §5bis — vérifier webhook Trello actif + `MAT-REF:` présent dans la carte |
| Le badge « X Macérien(ne)s ont installé MAT » ne bouge plus / diffère du mail | Voir §6ter : ligne 🏘️ du diagnostic. Un cache Redis figé faisait autorité sur le badge (ADR-0010) ; le compteur lit désormais directement `services.installation` |
| L'admin renvoie « 401 » | `ADMIN_PASSWORD` absent sur Render, ou mauvais mot de passe |
| Une intégration est 🔴 dans Services | La variable d'environnement correspondante manque ou est invalide (voir §4) |
| Le site ne se met pas à jour | Vider le cache / forcer le rafraîchissement ; vérifier que `CACHE` a bien été incrémenté |
| Consommation Redis élevée dans le mail quotidien (milliers de commandes) | Anormal : l'attendu est de quelques centaines/jour (~3–5 % du quota Upstash). Chercher un cron qui interroge Redis à chaque tick — les listes programmées passent par un miroir mémoire (ADR-0007) |
| Un signalement apparaît sur la carte loin de la commune (Afrique, océan…) | Le téléphone du citoyen a renvoyé une position invalide — souvent (0,0), « Null Island ». Corrigé : les points à plus de ~55 km de la commune ne sont plus ni enregistrés ni affichés (ADR-0008) ; le lien reste visible dans la carte Trello |
| Une actu cochée « Facebook » ne semble pas publiée sur la page | Regarder le **récapitulatif** à la publication (ligne 📘 avec lien « voir le post ↗ ») et le **badge 📘** dans la liste des actus (lien vers le post). Un échec sortant apparaît dans 🪲 Logs (module `facebook`). ⚠️ La ligne *webhook* du diagnostic ne teste que le flux **entrant** ; le sortant, c'est la ligne « 📘 Facebook Page » |

---

## 10. Contacts

**Mairie de Mézières-lez-Cléry** — 36 rue du bourg, 45370
📞 02 38 45 61 76 · ✉️ `mairie@mezieres-lez-clery.fr`

Pour signaler une faille de sécurité, voir [`SECURITY.md`](SECURITY.md).
