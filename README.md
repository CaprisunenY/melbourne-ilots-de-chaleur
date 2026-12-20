# Greater Melbourne · Urban Climate Atlas

Celyan Galy · Master 1, Geomatics and Spatial Modelling (GMS) · Aix-Marseille University

The atlas compares Landsat 9 **land surface temperatures** in Greater Melbourne on 4 January and 21 February 2025. The satellite measures the surface at the time of each overpass. Air temperatures can differ. The two dates describe a single Australian summer.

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

## Radar and surface heat

Open [the paired pilot maps](evidence.html) or select **Radar** from the atlas. The two study windows cover central Melbourne and the inner west. Only this second page loads the 100 m grids. It runs from a local folder with no network calls. Share an individual square using **Copy link**. On a phone, tap near the location and then use the four arrow buttons to move one cell at a time.

- **Sentinel-1A** uses VV and VH radar backscatter in dB. Compare each polarisation on 13 January and 18 February 2025, the VV/VH power ratio, or February minus January by polarisation. These are local Melbourne dates. The two descending orbit 118 passes were nine days after and three days before the corresponding Landsat passes.
- **Landsat 9** provides surface temperatures, coverage and a separate recurrence analysis. The summer sample keeps eight overpasses from 2022–23 to 2025–26. For a hot date a square must reach the 90th percentile across both areas on that date. Counts require at least six observations.
- **Sentinel-2** provides greenness and moisture indices for 4 January and 18 February 2025. The City of Melbourne canopy and built-cover maps use the 2021 and 2023 releases. They have a smaller footprint than the satellite maps.
- **Airborne LiDAR** informs the local shade and vegetation summaries. These use the Victorian 2017 sample and modelled 2025 sun angles. No raw LiDAR points are distributed.

The 100 m pilot is separate from the original 500 m urban hexagons. Grey hatching denotes unavailable values. Solid pale grey marks space outside the study areas. Colours saturate at the legend limits. The inspector retains values beyond those limits.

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

Contains modified Copernicus Sentinel data (2025) via Microsoft Planetary Computer, collections sentinel-1-rtc and sentinel-2-l2a. Landsat 9 Collection 2 Level-2 courtesy of the U.S. Geological Survey. Municipal summaries derived from © City of Melbourne open data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The separate 3D study uses the Greater Melbourne LiDAR 2017–18 sample, © State of Victoria. [Sources and interpretation](evidence.html#sources).

[Summer coverage by scene](summer-coverage.csv) includes rejected dates. Coverage is a fraction of the 9,541 land-dominant cells. n1 and n2 refer to central Melbourne and the inner west. Median and P90 are in °C.

