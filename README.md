# Îlots de chaleur de surface du Grand Melbourne

Carte interactive de **GALY Celyan**, Master 1 Géomatique et Modélisation Spatiale, Aix-Marseille Université.

[Ouvrir la carte](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/)

La carte présente deux passages Landsat 9, le 4 janvier et le 21 février 2025. Elle permet d’explorer les températures de surface et le NDVI, les points chauds à l’échelle de mailles de 500 m, la couverture des acquisitions, les écarts aux références rurales et le contraste des parcs avec leurs abords.

## Utilisation

Choisir une couche puis cliquer sur une maille, un parc ou un secteur selon la couche active. Les flèches, les touches plus et moins et la touche Entrée permettent aussi de naviguer et d’interroger le centre de la carte. Le menu de secteur contient des vues rapprochées et une vue métropolitaine.

Le menu **Comparer deux dates** affiche un rideau entre les LST, les NDVI ou les écarts ruraux locaux de janvier et de février 2025. Le rideau se déplace à la souris ou avec le curseur accessible au clavier. Le bouton **Partager la vue** copie un lien qui restaure la couche ou la comparaison, la position, le zoom, la position du rideau, l’opacité et les options d’affichage.

La couche **Robustesse des points chauds · P85, P90, P95** reprend le résultat vectoriel produit dans QGIS. Un clic sur une maille affiche sa classe exclusive, sa couverture commune et les LST des deux dates.

Pour une consultation locale, ouvrir `index.html` avec les autres fichiers du dépôt dans le même dossier. La carte n’utilise aucune clé ni aucun service cartographique distant. Les images raster sont chargées à la demande, uniquement lorsqu’une couche ou une comparaison les affiche.

Les méthodes et l’attribution des données figurent dans [Sources et crédits cartographiques](sources.html).
