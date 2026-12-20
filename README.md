# Melbourne in Heat · An interactive urban climate atlas

Celyan Galy · Master 1, Geomatics and Spatial Modelling (GMS) · Aix-Marseille University

The atlas compares Landsat 9 **land surface temperatures** in Greater Melbourne on 4 January and 21 February 2025. The satellite measures the surface at the time of each overpass. Air temperatures can differ. The two dates describe a single Australian summer.

[Start the atlas](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/) · [Street comparison](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=streets) · [3D city](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=city)

## Follow the question

Where do hot surfaces recur, and how much can vegetation, radar and urban form explain? Use the next button, chapter menu or Page Down and Page Up. A single map follows the report from the region to a street and back to the full sample.

The orange action beneath each question puts a specific observation to the test. For instance, compare the stands and the playing field, then move to the [CBD towers](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=lidar&x=693&y=609&span=870&pitch=54&bearing=22&raised=1). In the following chapter, remove and restore the crowns over Swanston Street without changing the modelled sun angle. In the last chapter, switch from a common threshold to district-specific ones.

The map toolbar keeps the active measurements, dates and legend together. Select the list icon on a small screen to open the legend. In the street and LiDAR chapters, **3D tilt** and **2D plan** keep the same map centre. The laser columns represent 90th percentile height above ground in 25 m squares. When the colour shows a cover fraction, height still represents that percentile. The 2012 ranks use later building and tree geometry for orientation. Wall shading represents the geometry alone.

The regional relief in `terrain.jpg` uses Geoscience Australia DEA Land Cover 2025 and the one arc-second SRTM DEM (CC BY 4.0). Both grids were reprojected to the display extent. Average elevation and nearest-neighbour land cover provide context. A fixed synthetic light source and a 2.35 multiplier on slope make landforms legible. This backdrop is separate from the street shade calculation.

| Chapter | Report pages | Question |
|---|---|---|
| [01 · Two days](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=surface) | 1–3 | How much does the surface change with the weather? |
| [02 · Coverage](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=coverage) | 3 | Which pixels did the sensors see twice? |
| [03 · Hotspots](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=ranks) | 4–5 | Do the ranks survive a stricter threshold or rural comparison? |
| [04 · Gardens](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=park) | 6 | How far below its surroundings does the Royal Botanic Gardens surface fall? |
| [05 · Summers](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=seasons) | 7, 19 | Can more summer overpasses recover information in the gaps? |
| [06 · Contrast](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=sensors) | 7–10 | How do the two selected hectares differ in vegetation and heat? |
| [07 · Radar](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=radar) | 8–10 | Why can the cooler hectare return more microwave energy? |
| [08 · Streets](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=streets) | 11 | What changes between Flinders and Swanston in the 2012 archive? |
| [09 · LiDAR](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=lidar) | 12 | What structures did the airborne laser survey resolve? |
| [10 · Shadows](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=city) | 13–15 | How much shade remains when buildings alone block the sun? |
| [11 · Exception](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=exception) | 15 | How can Southbank have both canopy and high thermal ranks? |
| [12 · Findings](https://caprisuneny.github.io/melbourne-ilots-de-chaleur/#chapter=verdict) | 16–20 | Does changing the reference change which district stands out? |

## Open the map

Download and extract the complete ZIP, then open [index.html](index.html) in a recent browser. Keep the files together. All map layers work offline. The external references in [Sources and credits](sources.html) require internet access.

## Explore the atlas

- **Compare** the two dates by dragging the divider or using the slider. January is on the left. With the slider focused, use the arrow keys, Home and End. Both dates share the same scale for each indicator. Hatching marks land with missing data in the displayed layer.
- **Inspect** a location by clicking or tapping. With the map focused, use the arrow keys to pan, + and − to zoom, and Enter to inspect the centre. Cell statistics describe pixels valid on both dates within a 500 m cell. The chart summarises 10,113 comparable urban cells in 1 °C intervals.
- **Parks and vegetation** opens at the Royal Botanic Gardens. The comparison subtracts the mean surface temperature of the urban ring 100–300 m beyond the boundary from the mean inside the park. A negative value means the park surface was cooler. These two observations cannot establish causation. The selected park remains visible when you switch to surface temperature or the Normalised Difference Vegetation Index (NDVI).
- **Coverage** identifies land pixels observed on both dates, one date or neither. Both dates have valid observations over 59.5% of the land. Quality assurance (QA) layers explain pixel exclusions. SA2 statistics describe the entire statistical area.
- **Layers** offers individual maps, three paired comparisons, display settings and an optional natural-colour basemap. The local rural difference uses reference areas matched for elevation and distance from the coast.
- **Share** saves the map position, layer, slider, selection and display settings in the link. To open a local view on a second device, open the atlas there and paste the link into the restore field. A local link does not transfer the files.

## Data integrity

The [SHA-256 manifest](SHA256.txt) covers the original 17 data files and the hotspot sensitivity supplement. The two additional hatching masks are display aids derived from the missing and insufficient coverage classes. English labels are applied at display time. The scientific exports and link parameters retain their original identifiers.

[Sources, methods and licences](sources.html)

## Street evidence

The 24 February 2012 City of Melbourne thermal image has 0.75 m pixel spacing. It is displayed as deciles within a 2.4 × 1.6 km crop. The source does not establish a unit or overpass time. On selected segments, 54.8% of Flinders Street pixels reached the hottest local tenth, compared with 5.9% of Swanston Street pixels. Across 181 street corridors the rank correlation between historical canopy cover and median thermal signal is −0.40. Southbank Promenade illustrates an exception.

The interactive scene combines municipal footprint heights, Vicmap tree points and 1 m solar calculations. It includes a comparison against 2017 airborne LiDAR. Turn off Trees, change sun positions or switch to the historical thermal ranks and Sentinel-2 NDMI. The 20 m moisture index mixes surfaces and cannot establish humidity. The 2012 survey does not resolve 2025 street temperatures.

Pan by drag or arrow keys, zoom with the wheel, pinch or + and −, rotate with Q and E, inspect with Enter, reset with Home. The street selector includes seven examples. The [corridor CSV](street-comparison.csv) and [processing notes](sources.html#street) document samples, dates and exclusions. Blank NDMI cells failed the 80% coverage rule.

The chapter and camera structure adapts [Mapbox Storytelling](https://github.com/mapbox/storytelling) under its [BSD 3-Clause licence](storytelling-LICENSE.txt). A local renderer replaces hosted tiles. The browser loads the compressed street and 3D data on demand via local script files. Use a recent browser with DecompressionStream support. No access token or server is needed.

## Radar and surface heat

Open the Districts section for the central and western 100 m grids. Earlier evidence.html links now open the same view in the integrated atlas.

- **Sentinel-1A** uses VV and VH radar backscatter in dB. Compare each polarisation on 13 January and 18 February 2025, the VV/VH power ratio, or February minus January by polarisation. These are local Melbourne dates. The two descending orbit 118 passes were nine days after and three days before the corresponding Landsat passes.
- **Landsat 9** provides surface temperatures, coverage and a separate recurrence analysis. The summer sample keeps eight overpasses from 2022–23 to 2025–26. For a hot date a square must reach the 90th percentile across both areas on that date. Counts require at least six observations. The final chapter also recalculates the threshold for each district separately.
- **Sentinel-2** provides greenness and moisture indices for 4 January and 18 February 2025. The City of Melbourne canopy and built-cover maps use the 2021 and 2023 releases. They have a smaller footprint than the satellite maps.
- **Airborne LiDAR** informs the local shade and vegetation summaries. These use the Victorian 2017 sample and modelled 2025 sun angles. No raw LiDAR points are distributed.

The 100 m pilot is separate from the original 500 m urban hexagons. Dots over the basemap mark a missing measurement in the 100 m windows. Hatching serves the same purpose in the regional maps. The background is geographic context only. Colours saturate at the legend limits. The inspector retains values beyond those limits.

### From incomplete observations to a testable conclusion

Of 9,541 land-dominant hectares, 6,227 had adequate coverage on both 2025 dates. For 3,252 of the 3,314 remaining hectares, the 1 km cloud exclusion on either date alone removes over 30% of land. Masks overlap. The original two-date data remain unchanged.

The summer view uses the eight retained passes listed in [the coverage table](summer-coverage.csv). On each date, rank all eligible observations from both windows together. Assign average ranks to ties, divide by the number seen and multiply by 100. Take the median of those daily percentiles for each hectare with at least four observations. Round for display. This retains 8,273 hectares, including 2,047 outside the original pair and excluding one paired cell. The inner west has a median of 69.15 and the centre 30.39 before rounding. Satellite imagery remains visible where support is insufficient.

The last step counts how often a hectare reaches the daily 90th percentile. Retain at least six dates and require a hit on at least half the observed dates. A shared threshold gives 550/3,507 recurrent western cells and 71/3,724 central ones. Separate daily thresholds give 296 and 343. Both maps use the same sample. Only the shared threshold tests which district is hotter against a common reference.

### Survey and city context

The 2017 Victorian airborne sample occupies 3 × 2 km. The map shows 9,524 of 9,600 squares at 25 m spacing. Require measured returns in at least half of each square’s 625 metre cells before rounding. Calculate building and tall vegetation shares and the 90th percentile of height above ground. Buildings take priority where classes overlap. Open ground contributes zero height. The controlled analysis still uses the interior 236 supported hectares, 228 with all predictors.

The 3D view uses a separate 1 m core of 3.84 km². A surrounding 2 m grid adds orientation within a 6.4 × 4.4 km frame, covering 16.08 km² inside municipal bounds including the core. Context uses the City of Melbourne footprint inventory, Vicmap trees and hydrography, road corridors, parks and the project’s 4 January 2025 image mosaic. Beyond the mapped buildings the satellite image is a backdrop. Facades and crown shapes are illustrative. No new street temperature was inferred.

The map uses locally bundled Manrope under the [SIL Open Font License](Manrope-OFL.txt). Transitions honour the reduced-motion preference. The Index opens all twelve stops.

### How to read the prediction test

The target is the mean surface temperature on the land observed by Landsat on both dates. There are 9,541 squares with at least 50% land, 6,227 with at least 70% paired coverage of that land, and 5,884 with at least 80% of that valid footprint covered by both Sentinel families on each date. The two radar maps average linear gamma nought over land before conversion to dB. The model averages on the common thermal footprint. The two summaries can therefore differ at partly observed locations.

[Model scores](model-scores.csv) and [paired error reductions](error-reductions.csv) are available as CSV. In these files j and f denote January and February. The fields are as follows.

| Code | Predictors or evaluation group |
| --- | --- |
| M0 | Training mean |
| M1 | Landsat NDVI, elevation, distance to coast |
| M2 | M1 plus Sentinel-2 NDVI, NDMI and bare soil index |
| M3 | M2 plus VV, VH, VV/VH in dB, local VH contrast and homogeneity |
| M1R, M2P, SAR | M1 plus radar, M2 plus radar without texture, radar alone |
| C4 | M3 plus City of Melbourne canopy, building cover and integrated height |
| M4, M5 | M3 plus LiDAR cover, height and volume, then sky view and simulated shade |
| M5T | M5 with partial crown transmission |
| both | Main set of 5,884 cells, five folds, ten 5 km blocks and 500 m exclusion |
| low, high, quality | 50% or 90% paired land coverage, or at least 70% of land meeting stricter QA |
| city, local | Municipal sample with 1 km blocks and 200 m exclusion, LiDAR sample with 500 m blocks and 100 m exclusion. Both use four folds |

RF uses 120 trees, all features per split and at least five cells per leaf. Ridge uses training-fold standardisation and a penalty of 10. Fixed settings, seed 42. MAE, RMSE and bias are in °C. Bias is predicted minus observed. Positive gain means lower MAE. The 95% limits come from 1,000 paired block resamples. Moran’s I uses side-sharing neighbours and a one-sided test with 999 permutations where reported. Compare models within the same sample and date.

Adding radar after the optical indices increased random forest MAE by 0.010 °C in January and reduced it by 0.111 °C in February. Neither result reaches the 0.20 °C absolute improvement threshold. The pilot estimates associations and out-of-area prediction errors. It cannot provide street-level air temperatures.

### Data credits

Contains modified Copernicus Sentinel data (2025) via Microsoft Planetary Computer, collections sentinel-1-rtc and sentinel-2-l2a. Landsat 9 Collection 2 Level-2 courtesy of the U.S. Geological Survey. Municipal summaries derived from © City of Melbourne open data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The separate 3D study uses the Greater Melbourne LiDAR 2017–18 sample, © State of Victoria. [Sources and interpretation](sources.html#sources).

[Summer coverage by scene](summer-coverage.csv) includes rejected dates. Coverage is a fraction of the 9,541 land-dominant cells. n1 and n2 refer to central Melbourne and the inner west. Median and P90 are in °C.

