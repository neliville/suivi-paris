# Feuille de route

## v0.1 — Suivi (fait)

- Saisie, modification, règlement et suppression de tickets, avec le détail des sélections
- Import de captures Betclic via OpenAI, avec relecture avant enregistrement
- Bilan : résultat net, ROI, taux de réussite, résultats par taille de combiné, par mois et par origine (perso / IA)
- Fiabilité par type de pari : taux réel comparé à la probabilité implicite des cotes
- Garde-fous : sélections max, mise max, tickets par jour, budget mensuel, même match sur plusieurs tickets, cohérence de la cote totale
- PWA installable, interface consultable hors ligne
- Sauvegarde JSON

## v0.2 — Données sportives

- Récupération quotidienne des matchs à venir et des classements (football-data.org, offre gratuite : 12 compétitions)
- Cotes Betclic via The Odds API (clé `betclic_fr`, 500 crédits gratuits par mois)
- Cache local des réponses pour rester dans les quotas gratuits
- Fiche par match : forme récente, buts marqués et encaissés, taux « les 2 équipes marquent » sur les 10 derniers matchs

## v0.3 — Analyse IA

- Envoi de la fiche match à l'IA, avec interdiction d'inventer une statistique absente des données
- Réponse structurée : probabilité estimée, cote juste, écart avec la cote Betclic, données manquantes, niveau de confiance
- Combinés proposés uniquement à partir de sélections à écart positif, marge cumulée affichée
- Suggestions enregistrées avec l'origine « IA » pour mesurer leur rendement réel

## Idées

- Import de l'export RGPD de Betclic, s'il est fourni dans un format exploitable
- Tableau de bord par compétition une fois les compétitions renseignées
- Collecte automatisée via n8n
