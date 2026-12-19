# Consignes pour les assistants de code

- Interface et messages en français, code et noms de variables en anglais.
- Node.js 22+, modules ES, pas d'étape de build côté interface.
- Les règles métier vont dans `server/domain.js` (fonctions pures) et sont testées dans `tests/domain.test.js`.
- Toute donnée reçue par une route passe par un schéma de `server/validation.js`.
- Le schéma SQL n'évolue que par une nouvelle migration ajoutée à la fin de `server/migrations.js`.
- Un nouveau type de pari s'ajoute dans `shared/markets.js` + une migration (contrainte CHECK).
- Les sorties de l'IA sont des brouillons : jamais d'enregistrement sans validation de l'utilisatrice.
- Ne jamais inventer de statistiques : une valeur inconnue reste `null`.
- `npm test` doit passer avant chaque commit. Messages de commit : `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`.
