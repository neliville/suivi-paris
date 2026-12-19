# Carnet de paris

Application personnelle, en local, pour suivre ses paris sportifs Betclic : saisie ou import de captures par l'IA, bilan honnête (ROI, résultats par taille de combiné, fiabilité par type de pari) et garde-fous de discipline.

Les données restent sur ton ordinateur (base SQLite dans `data/`). Seule la lecture des captures passe par l'API OpenAI, avec ta propre clé.

## Démarrer

Prérequis : [Node.js 22 LTS](https://nodejs.org/) ou plus récent, et Git.

```bash
git clone https://github.com/neliville/suivi-paris.git
cd suivi-paris
npm install
cp .env.example .env        # Windows : copy .env.example .env
```

Ouvre `.env` et colle ta clé dans `OPENAI_API_KEY=` (facultatif : sans clé, tout fonctionne sauf l'import de captures).

```bash
npm run seed    # charge l'historique de départ (26 tickets du 13 au 19/12/2026)
npm start       # puis ouvre http://127.0.0.1:3000
```

Pour installer l'app : dans Chrome ou Edge, icône « Installer » dans la barre d'adresse.

### Depuis ton téléphone

Mets `HOST=0.0.0.0` dans `.env`, relance `npm start`, puis ouvre `http://<adresse-IP-du-PC>:3000` sur le téléphone, connecté au même Wi-Fi. L'adresse IP du PC s'obtient avec `ipconfig` (Windows) ou `ip addr` (Linux). Remarque : l'installation en PWA sur téléphone exige le HTTPS ; en HTTP local, l'app s'utilise dans le navigateur.

## Commandes

| Commande | Rôle |
|---|---|
| `npm start` | Lance le serveur |
| `npm run dev` | Lance le serveur et le redémarre à chaque modification de fichier |
| `npm test` | Lance les tests automatiques |
| `npm run seed -- fichier.json` | Importe un fichier de tickets (sans créer de doublons) |

## Organisation du code

```
server/
  index.js          démarrage (lit .env, ouvre la base, écoute le port)
  app.js            application Express : routes et gestion d'erreurs
  config.js         configuration lue dans .env
  db.js             ouverture de la base + migrations automatiques
  migrations.js     schéma SQL, versionné
  domain.js         règles métier pures : gains, ROI, stats, garde-fous
  validation.js     schémas de validation (zod) des données reçues
  repo.js           lecture et écriture en base
  routes/           une route par domaine (tickets, stats, réglages, import)
  services/
    extractor.js    lecture d'une capture via l'API OpenAI (JSON structuré)
shared/markets.js   référentiel commun serveur + interface (types de pari, statuts)
public/             interface PWA, sans étape de build (modules JavaScript natifs)
seed/               historique de départ transcrit depuis les captures
scripts/seed.js     import d'un fichier de tickets
tests/              tests node:test + supertest
```

Principes suivis :

- **Logique métier isolée** dans `domain.js` : sans base ni réseau, donc testée directement.
- **Dépendances injectées** : `createApp({ db, extractor })` permet aux tests d'utiliser une base en mémoire et un faux extracteur, sans clé ni appel payant.
- **Validation à l'entrée** de chaque route : une donnée invalide est refusée avec un message précis.
- **L'IA propose, tu valides** : un import produit des brouillons à relire, jamais d'enregistrement direct.
- **Garde-fous non bloquants** : dépasser une limite déclenche un avertissement, pas un refus.
- **Secrets et données hors de Git** : `.env` et `data/` sont ignorés. Le fichier `seed/` contient ton historique : garde le dépôt **privé**.

## Bonnes habitudes Git

- Une modification = une branche : `git switch -c feat/import-multi-captures`.
- Des commits courts et nommés selon le type de changement : `feat:` (fonction), `fix:` (correction), `test:`, `docs:`, `refactor:`, `chore:` (outillage).
- `npm test` avant chaque commit. Le workflow GitHub Actions relance les tests à chaque push.
- Fusion dans `main` via une pull request, même seule : c'est l'historique lisible du projet.

## Feuille de route

Voir [docs/ROADMAP.md](docs/ROADMAP.md).
