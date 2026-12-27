# Veyra — optimisation du logo

Ce paquet contient un outil local, pas les fichiers originaux modifiés : la récupération du PNG depuis GitHub n'a pas permis de le convertir ici. Aucune modification n'a été poussée sur GitHub.

1. Récupérer `logo.png`, `index.html` et `app.js` depuis la branche actuelle du dépôt.
2. Ouvrir `preparer.html` dans un navigateur récent et sélectionner les trois fichiers ensemble. Tout est traité localement.
3. Enregistrer les trois résultats : `logo.webp`, `index.html`, `app.js`.
4. Les placer à la racine du dépôt Veyra, en remplaçant les deux fichiers texte. Conserver `logo.png` comme original. Ne pas modifier les icônes ni les portraits.
5. Déployer et vérifier l'affichage du logo sur accueil et profil. Si un ancien cache persiste, recharger la page ou effacer les données du site.

Le logo WebP est limité à 128 px sur son côté le plus long, avec transparence conservée. Les références au logo dans le HTML et la constante VEYRA_LOGO sont remplacées. Les paramètres de version app.js et sw.js dans le HTML sont actualisés. L'outil s'arrête si les références attendues ne sont pas trouvées.
