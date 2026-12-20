'use strict';

// Keep the scientific exports untouched. Localise only their display metadata.
const layerLabels = {
  lst_jan: 'Land surface temperature · 4 January',
  lst_fev: 'Land surface temperature · 21 February',
  variation: 'LST change · February − January',
  ndvi_jan: 'NDVI · 4 January',
  ndvi_fev: 'NDVI · 21 February',
  rural_jan: 'Rural difference · 4 January',
  rural_fev: 'Rural difference · 21 February',
  local_jan: 'Local rural difference · 4 January',
  local_fev: 'Local rural difference · 21 February',
  local_variation: 'Change in local rural difference · February − January',
  validite: 'Land observation coverage',
  qa_jan: 'Pixel quality · 4 January',
  qa_fev: 'Pixel quality · 21 February'
};
const qaClasses = {
  1: 'Outside footprint or fill pixel',
  2: 'Cloud, shadow or other QA exclusion',
  3: 'Missing temperature or quality flag',
  4: 'Thermal threshold or nearby cloud',
  5: 'Valid LST, missing NDVI',
  6: 'Valid LST and NDVI'
};
const classLabels = {
  points_chauds: {1:'4 January only', 2:'21 February only', 3:'Both dates', 4:'Below both thresholds', 5:'Insufficient coverage'},
  points_chauds_sensibilite: {1:'Hot on both dates at P95', 2:'Hot at P90 but below P95', 3:'Hot only at P85', 4:'Other comparable cells', 5:'Insufficient coverage'},
  parcs_contrastes: {0:'Insufficient coverage', 1:'Cooler on both dates', 2:'Small or variable difference', 3:'Warmer on both dates'},
  couverture_sa2: {1:'Under 30%', 2:'30% to under 60%', 3:'60% to under 80%', 4:'80% or more'}
};
const landCover = {
  'Semi-naturelle':'Semi-natural land', 'Mixte ou indéterminée':'Mixed or undetermined land cover',
  'Artificielle':'Artificial surfaces', 'Sol nu':'Bare ground', 'Cultivée':'Cropland',
  'Végétation aquatique':'Aquatic vegetation'
};
function localiseClasses(classes,labels) {
  return Object.fromEntries(Object.entries(classes).map(([id,[colour]])=>[id,[colour,labels[id]]]));
}
function localiseLayer(item) {
  return {...item, label:layerLabels[item.key],
    classes:item.classes ? localiseClasses(item.classes,qaClasses) : item.classes};
}
const sourceData=window.MELBOURNE, sourceSummary=window.MELBOURNE_SYNTHESE;
const data={...sourceData,masks:sourceData.masks.map(localiseLayer)};
const synthesis={...sourceSummary,masks:sourceSummary.masks.map(localiseLayer),
  styles:{...sourceSummary.styles,...Object.fromEntries(Object.entries(classLabels).map(
    ([key,labels])=>[key,localiseClasses(sourceSummary.styles[key],labels)]
  ))}
};
const element = id => document.getElementById(id);
const canvas = element('canvas');
const ctx = canvas.getContext('2d');
const layer = element('layer');
const newLayers = [
  {key:'points_chauds', label:'Hotspots on both dates · 500 m'},
  {key:'points_chauds_sensibilite', label:'Hotspot sensitivity · P85, P90, P95', vector:true},
  {key:'parcs_contrastes', label:'Parks and surrounding areas', vector:true},
  {key:'couverture_sa2', label:'Coverage on both dates by SA2', vector:true},
].map(item => ({...item, classes:synthesis.styles[item.key]}));
const options = new Map([...newLayers, ...synthesis.masks, ...data.masks].map(item => [item.key, item]));
const comparisons = {
  lst: {keys:['lst_jan', 'lst_fev'], label:'LST'},
  ndvi: {keys:['ndvi_jan', 'ndvi_fev'], label:'NDVI'},
  local: {keys:['local_jan', 'local_fev'], label:'local rural difference'},
};
const state = {
  x: 0, y: 0, scale: 0, w: 0, h: 0, floor: 0, selection: null, polygon: null,
  compare: '', swipe: 50, pendingCamera: null,
};
const grid = new Map();
const cache = new Map();
const radius = 6378137;
const fmt = (value, digits = 1) => value == null ? '—' : value.toLocaleString('en-AU', {
  minimumFractionDigits: digits, maximumFractionDigits: digits
});
const bin = (x, y) => `${x},${y}`;
const polygon = coordinates => ({type:'Polygon', coordinates});
const activePair = () => comparisons[state.compare] || null;
let hotRows,sensitivityRows;
function makeCells(){
 if(hotRows)return;
 hotRows = synthesis.cells.map(([coordinates, ...values]) => [polygon(coordinates), values]);
sensitivityRows = synthesis.cells.map(row => [polygon(row[0]), {
  id: row[1], robustesse: row[12], coverage: row[3], pixels: row[4],
  jan: row[5], fev: row[6], occupation: row[11],
}]);
}
const featureLayers = {
  get points_chauds(){makeCells();return hotRows},get points_chauds_sensibilite(){makeCells();return sensitivityRows},
  parcs_contrastes: synthesis.parks, couverture_sa2: synthesis.sectors
};
const featureGrids = new Map();
const featureStep = 3000;

function makeGrid(){
if(grid.size)return;
for (const row of data.hexagons) {
  const key = bin(Math.floor(row[0] / 1000), Math.floor(row[1] / 1000));
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push(row);
}
}
for (const [name, items] of [
  ['Overview', newLayers],
  ['Land surface temperature and NDVI', data.masks.filter(item => /^(lst_|ndvi_|variation$)/.test(item.key))],
  ['Differences from rural reference areas', [...synthesis.masks.filter(item => item.key.startsWith('local_')),
    ...data.masks.filter(item => item.key.startsWith('rural_'))]],
  ['Observation quality', [options.get('validite'), ...synthesis.masks.filter(item => item.key.startsWith('qa_'))]],
]) {
  const group = document.createElement('optgroup');
  group.label = name;
  for (const item of items) group.append(new Option(item.label, item.key));
  layer.append(group);
}
layer.add(new Option('Satellite imagery only', 'satellite'));

const {q90, percentiles} = synthesis.summary.points_chauds;
const {parks, rural, sa4} = synthesis.summary;
element('support').textContent = `Of ${fmt(q90.n_mailles, 0)} comparable urban cells, ${fmt(q90.chaudes_deux, 0)} were hot on both dates. Valid observations cover ${fmt(data.common)}% of the land on both dates.`;
const method = element('method');
for (const copy of [
  `Hotspots. The 90th percentile for comparable urban cells was ${fmt(q90.seuil_jan_c)} °C in January and ${fmt(q90.seuil_fev_c)} °C in February. Raising the threshold from P85 to P95 reduces the number of cells classified as hot on both dates from ${fmt(percentiles[0].chaudes_deux, 0)} to ${fmt(percentiles[2].chaudes_deux, 0)}.`,
  `Threshold sensitivity. The QGIS vector layer groups cells by the highest threshold they meet on both dates. ${fmt(percentiles[2].chaudes_deux, 0)} cells reach P95, ${fmt(percentiles[1].chaudes_deux - percentiles[2].chaudes_deux, 0)} reach P90 but fall short of P95 and ${fmt(percentiles[0].chaudes_deux - percentiles[1].chaudes_deux, 0)} reach P85 only.`,
  `Coverage. In Melbourne – West, ${fmt(sa4.find(row => row.sa4 === 'Melbourne - West').commun_pct)}% of land has valid observations on both dates. SA2 and SA4 are Australian statistical areas. The quality assurance (QA) layers show why pixels were excluded.`,
  `Parks. At ${fmt(parks.n_valides, 0)} sites we can compare the park with an urban ring 100–300 m beyond its boundary. At ${fmt(parks.n_plus_frais, 0)} of these sites, the park surface was at least 0.5 °C cooler on both dates. These observations cannot establish causation.`,
  `Rural reference. Local comparisons match elevation and distance from the coast. In February the mean urban difference was +${fmt(rural.scenarios[1].ecart_fev_c, 2)} °C relative to cropland and +${fmt(rural.scenarios[2].ecart_fev_c, 2)} °C relative to semi-natural land.`,
  'Land surface temperature (LST) describes the surface at the time of the satellite overpass. Air temperature can differ. These observations cover two dates in the same Australian summer.',
]) {
  const paragraph = document.createElement('p');
  paragraph.textContent = copy;
  method.append(paragraph);
}

let refreshId=0;
function image(key, suffix) {
  if (!cache.has(key)) {
    const im = new Image();
    im.onload = () => { if(!refreshId)refreshId=requestAnimationFrame(()=>{refreshId=0;draw()}); };
    im.onerror = () => {
      if (key !== layer.value && !activePair()?.keys.includes(key) && !['satellite','validite','hachure_validite','hachure_points_chauds'].includes(key))return;
      const message = element('map-message');
      message.textContent = 'This layer could not load. Refresh the page to try again.';
      message.hidden = false;
    };
    // Images are created only when their layer is first shown or compared.
    im.decoding = 'async';
    im.src = `${key}.${suffix}`;
    cache.set(key, im);
  }
  const im = cache.get(key);
  return im.complete && im.naturalWidth ? im : null;
}

const screen = (x, y) => [state.w / 2 + (x - state.x) * state.scale, state.h / 2 - (y - state.y) * state.scale];
const ground = (x, y) => [state.x + (x - state.w / 2) / state.scale, state.y - (y - state.h / 2) / state.scale];

function trace(points, close) {
  if (!points.length) return;
  ctx.moveTo(...screen(...points[0]));
  for (const point of points.slice(1)) ctx.lineTo(...screen(...point));
  if (close) ctx.closePath();
}

function path(geometry) {
  ctx.beginPath();
  const { type, coordinates } = geometry;
  if (type === 'MultiPolygon') for (const poly of coordinates) for (const ring of poly) trace(ring, true);
  if (type === 'Polygon') for (const ring of coordinates) trace(ring, true);
  if (type === 'LineString') trace(coordinates, false);
  if (type === 'MultiLineString') for (const line of coordinates) trace(line, false);
}

function sectorClass(coverage) {
  if (coverage < 30) return 1;
  if (coverage < 60) return 2;
  return coverage < 80 ? 3 : 4;
}

function categoryFor(key, attributes) {
  if (key === 'points_chauds' || key === 'parcs_contrastes') return attributes.classe;
  if (key === 'points_chauds_sensibilite') return attributes.robustesse;
  return sectorClass(attributes.commun_pct);
}

function fillVector(key) {
  for (const [geometry, attributes] of featureLayers[key]) {
    const category = categoryFor(key, attributes);
    path(geometry);
    ctx.fillStyle = (key==='parcs_contrastes'&&category===0)||(key==='points_chauds_sensibilite'&&category===5)?hatch:synthesis.styles[key][category][0];
    ctx.fill('evenodd');
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = '#294957';
    ctx.stroke();
  }
}

function rings(geometry) {
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
}

function featureIndex(key) {
  if (featureGrids.has(key)) return featureGrids.get(key);
  const index = new Map();
  for (const row of featureLayers[key]) {
    for (const [outside] of rings(row[0])) {
      const xs = outside.map(([x]) => x);
      const ys = outside.map(([,y]) => y);
      for (let i = Math.floor(Math.min(...xs) / featureStep); i <= Math.floor(Math.max(...xs) / featureStep); i++) {
        for (let j = Math.floor(Math.min(...ys) / featureStep); j <= Math.floor(Math.max(...ys) / featureStep); j++) {
          const tile = bin(i, j);
          if (!index.has(tile)) index.set(tile, new Set());
          index.get(tile).add(row);
        }
      }
    }
  }
  featureGrids.set(key, index);
  return index;
}

function withinRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

function featureAt(key, x, y) {
  const candidates = featureIndex(key).get(bin(Math.floor(x / featureStep), Math.floor(y / featureStep)));
  for (const row of candidates || []) {
    if (rings(row[0]).some(([outside, ...holes]) =>
      withinRing(x, y, outside) && !holes.some(hole => withinRing(x, y, hole)))) return row;
  }
}

function draw() {
  if(window.Lens?.active)return Lens.render();
  if (!state.scale) return;
  const [w, s, e, n] = data.extent;
  ctx.clearRect(0, 0, state.w, state.h);
  ctx.fillStyle = '#c9d8da';
  ctx.fillRect(0, 0, state.w, state.h);

  const [x, y] = screen(w, n);
  const dw = (e - w) * state.scale;
  const dh = (n - s) * state.scale;
  const terrain=image('terrain','jpg');
  if(terrain)ctx.drawImage(terrain,x,y,dw,dh);
  const cityZoom=state.scale>.012;
  if (element('satellite').checked || layer.value === 'satellite') {
    const sat = image('satellite', 'jpg');
    if(sat){ctx.save();ctx.globalAlpha=layer.value==='satellite'?1:cityZoom?.32:.15;ctx.drawImage(sat,x,y,dw,dh);ctx.restore()}
    if(cityZoom && layer.value!=='satellite' && window.Lens)Lens.context();

  }
  if(layer.value==='parcs_contrastes' && state.scale>.012 && element('places').checked){
    ctx.save();ctx.lineWidth=1;ctx.strokeStyle='#7d96947d';ctx.fillStyle='#fffcf61f';
    for (const [g] of synthesis.sectors){path(g);ctx.fill('evenodd');ctx.stroke()}
    ctx.restore()
  }
  const pair = activePair();
  if (pair) {
    const split = state.w * state.swipe / 100;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, split, state.h);
    ctx.clip();
    drawRaster(pair.keys[0], x, y, dw, dh);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(split, 0, state.w - split, state.h);
    ctx.clip();
    drawRaster(pair.keys[1], x, y, dw, dh);
    ctx.restore();
  } else {
    const current = options.get(layer.value);
    if (current) {
      ctx.globalAlpha = +element('opacity').value / 100;
      if (current.vector) fillVector(layer.value);
      else drawRaster(layer.value,x,y,dw,dh);
      ctx.globalAlpha = 1;
    }
  }
  path(data.boundary);
  ctx.lineWidth = .95;
  ctx.strokeStyle = '#466365';
  ctx.stroke();
  if (element('parks').checked && layer.value !== 'parcs_contrastes') {
    ctx.strokeStyle = '#e1f0ae';
    ctx.fillStyle = '#79ab5266';
    for (const feature of data.parks) {
      path(feature);
      ctx.fill('evenodd');
      ctx.stroke();
    }
  }
  if (element('scenes').checked) {
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    for (const [geometry, attributes] of synthesis.scenes) {
      path(geometry);
      ctx.strokeStyle = synthesis.styles.scenes[attributes.jour];
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  if (state.polygon) {
    path(state.polygon);
    ctx.lineWidth = currentPark!==null?6:3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.lineWidth = currentPark!==null?2.5:1.2;
    ctx.strokeStyle = '#173344';
    ctx.stroke();
  }
  if (element('transects').checked) {
    for (const feature of data.transects) {
      path(feature);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#f7efff';
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#7745a7';
      ctx.stroke();
    }
  }
  names();
  if (currentPark!==null && state.polygon) parkMarker();
  if (state.selection) {
    const [sx, sy] = screen(...state.selection);
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, 2 * Math.PI);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, 9, 0, 2 * Math.PI);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#173344';
    ctx.stroke();
  }
  window.Trail?.locate();
  const cosine = 1 / Math.cosh(state.y / radius);
  const km = [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02].find(k => k * 1000 * state.scale / cosine < (state.w<620?72:105)) || 0.1;
  element('scale').innerHTML = `${km < 1 ? `${km * 1000} m` : `${km} km`}<span style="width:${Math.round(km * 1000 * state.scale / cosine)}px"></span>`;
}

function project(lon, lat) {
  return [radius * lon * Math.PI / 180, radius * Math.asinh(Math.tan(lat * Math.PI / 180))];
}

function applyPendingCamera() {
  if (!state.pendingCamera) return;
  const camera = state.pendingCamera;
  state.pendingCamera = null;
  state.x = camera.x;
  state.y = camera.y;
  state.scale = Math.min(Math.max(camera.scale, state.floor || 0), .45);
  draw();
}

function fit() {
  const presets = {
    west: [144.815,-37.839,144.902,-37.784],
    centre: [144.935,-37.856,145.014,-37.802],
    outer: [144.59,-37.815,144.75,-37.715],
  };
  const bounds = presets[element('view').value];
  const [w, s, e, n] = bounds ? [...project(bounds[0],bounds[1]), ...project(bounds[2],bounds[3])] : data.extent;
  state.x = (w + e) / 2;
  state.y = (s + n) / 2;
  state.scale = Math.min(state.w / (e - w), state.h / (n - s)) * (bounds ? .91 : state.w < 475 ? .813 : state.w < 610 ? .946 : .958);
  state.floor = Math.min(state.w / (data.extent[2] - data.extent[0]), state.h / (data.extent[3] - data.extent[1])) * 0.56;
  resetSelection();
  draw();
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (state.w === width && state.h === height && canvas.width === pixelWidth && canvas.height === pixelHeight) {
    applyPendingCamera();
    return;
  }
  state.w = width;
  state.h = height;
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!state.scale||!state.custom&&!state.selection&&!state.polygon){
    fit();
    applyPendingCamera();
    return;
  }
  const [west, south, east, north] = data.extent;
  state.floor = Math.min(width / (east - west), height / (north - south)) * 0.56;
  state.scale = Math.max(state.floor, state.scale);
  if (state.pendingCamera) {
    applyPendingCamera();
    return;
  }
  draw();
}

function zoom(px, py, factor) {
  state.custom=true;
  const [x, y] = ground(px, py);
  state.scale = Math.max(state.floor, Math.min(state.scale * factor, window.Lens?.active?1.7:.45));
  state.x = x - (px - state.w / 2) / state.scale;
  state.y = y + (py - state.h / 2) / state.scale;
  draw();
}

function addDetail(title, text, rows = []) {
  const info = element('result');
  const heading = document.createElement('strong');
  heading.textContent = title;
  const description = document.createElement('div');
  description.textContent = text;
  info.replaceChildren(heading, description);
  if (!rows.length) return;
  const table = document.createElement('table');
  const header = table.createTHead().insertRow();
  for (const content of ['', '4 Jan', '21 Feb']) {
    const cell = document.createElement('th');cell.scope='col';
    cell.textContent = content;
    header.append(cell);
  }
  for (const [label, jan, fev, digits] of rows) {
    const row = table.insertRow();
    for (const content of [label, fmt(jan, digits), fmt(fev, digits)]) row.insertCell().textContent = content;
  }
  info.append(table);
}

function describeFeature(key, values) {
  if (key === 'points_chauds') {
    const [id, category, coverage, pixels, jan, fev, ndviJan, ndviFev, localJan, localFev, occupation] = values;
    const status = synthesis.styles[key][category][1];
    const rows = category === 5 ? [] : [
      ['LST (°C)', jan, fev, 1], ['NDVI', ndviJan, ndviFev, 2], ['Local rural difference (°C)', localJan, localFev, 1]];
    addDetail(`Cell ${id}`, `${status}. ${fmt(pixels, 0)} pixels valid on both dates (${fmt(coverage)}%). ${landCover[occupation]}.`, rows);
  } else if (key === 'points_chauds_sensibilite') {
    const p = values;
    const status = synthesis.styles[key][p.robustesse][1];
    const rows = p.robustesse === 5 ? [] : [['LST (°C)', p.jan, p.fev, 1]];
    addDetail(`Cell ${p.id}`, `${status}. ${fmt(p.pixels, 0)} pixels valid on both dates (${fmt(p.coverage)}%). ${landCover[p.occupation]}.`, rows);
  } else if (key === 'parcs_contrastes') {
    const p = values;
    const status = synthesis.styles[key][p.classe][1];
    const rows = p.classe === 0 ? [] : [
      ['Park (°C)', p.interieur_jan_c, p.interieur_fev_c, 1],
      ['Ring (°C)', p.couronne_jan_c, p.couronne_fev_c, 1],
      ['Park − ring (°C)', p.ecart_jan_c, p.ecart_fev_c, 1]];
    addDetail(p.nom, `${p.commune} · ${fmt(p.surface_ha)} ha. ${status}.`, rows);
  } else {
    const s = values;
    addDetail(s.nom, `${s.sa4} · ${fmt(s.commun_pct)}% of land observed on both dates.`, [
      ['Outside footprint (%)', s.hors_scene_jan_pct, s.hors_scene_fev_pct, 1],
      ['Excluded by QA (%)', s.qa_jan_pct, s.qa_fev_pct, 1]]);
  }
}

function identify(px, py) {
  const [x, y] = ground(px, py);
  const key = layer.value;
  if (featureLayers[key]) {
    const feature = featureAt(key, x, y);
    state.polygon = feature ? feature[0] : null;
    state.selection = feature ? [x, y] : null;
    if (feature) describeFeature(key, feature[1]);
    else element('result').textContent = 'No feature here on this layer.';
    draw();
    return;
  }
  makeGrid();
  const i = Math.floor(x / 1000);
  const j = Math.floor(y / 1000);
  let nearest;
  let limit = 340 ** 2;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
    for (const row of grid.get(bin(a, b)) || []) {
      const distance = (x - row[0]) ** 2 + (y - row[1]) ** 2;
      if (distance < limit) { limit = distance; nearest = row; }
    }
  }
  const info = element('result');
  state.selection = nearest || null;
  if (!nearest) info.textContent = 'Insufficient coverage at this location for comparison.';
  else {
    const [, , id, jan, fev, vegJan, vegFev, pixels, coverage] = nearest;
    addDetail(`Cell ${id}`, `${pixels} pixels valid on both dates · ${fmt(coverage)}%`, [
      ['LST (°C)', jan, fev, 1], ['NDVI', vegJan, vegFev, 2]]);
  }
  draw();
}

function buildShareURL() {
  if(window.Journey?.activeView)return Journey.url();
  const params = new URLSearchParams();
  params.set('layer', layer.value);
  params.set('compare', state.compare || '');
  params.set('swipe', String(+state.swipe.toFixed(3)));
  params.set('x', state.x.toFixed(2));
  params.set('y', state.y.toFixed(2));
  params.set('z', state.scale.toFixed(6));
  params.set('sat', element('satellite').checked ? '1' : '0');
  params.set('parks', element('parks').checked ? '1' : '0');
  params.set('transects', element('transects').checked ? '1' : '0');
  params.set('scenes', element('scenes').checked ? '1' : '0');
  params.set('opacity', element('opacity').value);
  params.set('view', element('view').value);
  params.set('places',element('places').checked?'1':'0');
  if(currentPark!==null)params.set('park',currentPark);
  else if(currentSector!==null)params.set('sector',currentSector);
  else if(hit){params.set('px',hit[0].toFixed(3));params.set('py',hit[1].toFixed(3))}
  return `${location.href.split('#')[0]}#${params.toString()}`;
}

async function shareView() {
  const url = buildShareURL();
  try{history.replaceState(null,'',url)}catch{}
  const field = element('share-url');
  const status = element('share-status');
  field.value = url;
  field.hidden = false;
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('clipboard');
    await navigator.clipboard.writeText(url);
    status.textContent = 'Link copied. It restores the layer, slider position, location, zoom and settings.';
  } catch {
    status.textContent = 'Your link is ready. Copy it below.';
    field.focus();
    field.select();
  }
}


// Clip the on-screen hatching to each layer’s land mask.
const surface=document.createElement('canvas'), mask=surface.getContext('2d');
const tile=document.createElement('canvas');tile.width=tile.height=7;
const pen=tile.getContext('2d');
pen.fillStyle='rgba(226,233,238,.36)';pen.fillRect(0,0,7,7);
pen.strokeStyle='rgba(66,80,92,.53)';pen.lineWidth=1.1;pen.beginPath();
for(let x=-7;x<=7;x+=7){pen.moveTo(x,7);pen.lineTo(x+7,0)}pen.stroke();
const hatch=ctx.createPattern(tile,'repeat');
function stripes(base,cut,x,y,w,h){
  if(!base)return;
  if(surface.width!==canvas.width||surface.height!==canvas.height){surface.width=canvas.width;surface.height=canvas.height}
  mask.setTransform(ctx.getTransform());mask.clearRect(0,0,state.w,state.h);
  mask.imageSmoothingEnabled=false;
  mask.globalCompositeOperation='source-over';mask.drawImage(base,x,y,w,h);
  if(cut){mask.globalCompositeOperation='destination-out';mask.drawImage(cut,x,y,w,h)}
  mask.globalCompositeOperation='source-in';mask.fillStyle=hatch;mask.fillRect(0,0,state.w,state.h);
  ctx.drawImage(surface,0,0,state.w,state.h)
}
function drawRaster(key,x,y,w,h){
  const item=options.get(key), im=image(key,'png');
  const land=Array.isArray(item.colors)?image('validite','png'):null;
  if(!im)return;
  ctx.save();
  ctx.imageSmoothingEnabled=false;ctx.globalAlpha=1;
  if(land)stripes(land,im,x,y,w,h);
  ctx.globalAlpha=Number(element('opacity').value)/100*(element('satellite').checked&&['validite','qa_jan','qa_fev'].includes(key)?.75:1);
  ctx.drawImage(im,x,y,w,h);
  ctx.globalAlpha=1;
  if(key==='validite'||key==='points_chauds')stripes(image('hachure_'+key,'png'),null,x,y,w,h);
  ctx.restore()
}
function gridlines(){
  const delta=[.005,.01,.02,.05,.1,.2,.25,.5,1,2].find(s=>s*111319*state.scale>state.w/9)||2;
  const [west,north]=ground(0,0),[east,south]=ground(state.w,state.h);
  const x0=west*180/Math.PI/radius,y0=Math.atan(Math.sinh(south/radius))*180/Math.PI;
  ctx.save();ctx.strokeStyle='#9fb7b950';ctx.lineWidth=.8;ctx.fillStyle='#566f75';ctx.font='11px Segoe UI, sans-serif';
  ctx.beginPath();
  for(let lon=Math.ceil(x0/delta)*delta;project(lon,0)[0]<east;lon+=delta){
    const x=screen(project(lon,0)[0],0)[0];ctx.moveTo(x,0);ctx.lineTo(x,state.h);
    if(state.w>740&&x>190&&x<state.w-205&&(!activePair()||Math.abs(x+25-state.w*state.swipe/100)>38))ctx.fillText(fmt(lon,delta<.01?3:2)+'° E',x+5,16)
  }
  for(let lat=Math.ceil(y0/delta)*delta;lat<85&&project(0,lat)[1]<north;lat+=delta){
    const y=screen(0,project(0,lat)[1])[1];ctx.moveTo(0,y);ctx.lineTo(state.w,y);
    if(state.w>740&&y>95&&y<state.h-70)ctx.fillText(fmt(-lat,delta<.01?3:2)+'° S',8,y-6)
  }
  ctx.stroke();ctx.restore()
}
function midpoint(geometry){
  const ring=rings(geometry).map(p=>p[0]).sort((a,b)=>b.length-a.length)[0];
  const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);
  const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
  if(withinRing(x,y,ring))return [x,y];
  for(let k=1;k<10;k++)for(let j=1;j<10;j++){
    const u=Math.min(...xs)+(Math.max(...xs)-Math.min(...xs))*k/10,
    v=Math.min(...ys)+(Math.max(...ys)-Math.min(...ys))*j/10;
    if(withinRing(u,v,ring))return [u,v]
  }
  return ring[0]
}
// Place labels use points inside the supplied SA2 boundaries.
const anchors=['Melbourne CBD - East','Frankston','Sunbury','Ringwood','Werribee - East','Whittlesea','Dandenong - North','Melton','Cranbourne','Gisborne','Craigieburn - Central','Pakenham - North East','Footscray','Box Hill','Carlton','Fitzroy','Docklands','South Yarra - West','East Melbourne','Southbank - East','South Melbourne','Richmond - North','Albert Park','Collingwood','Yarraville','West Footscray - Tottenham'].map(name=>{
  const sector=synthesis.sectors.find(p=>p[1].nom===name);
  if(sector)return [midpoint(sector[0]),name.split(' - ')[0].replace('Melbourne CBD','Melbourne')];
}).filter(Boolean);
function parkMarker(){
  const [x,y]=screen(...midpoint(state.polygon));
  if(x<0||y<0||x>state.w||y>state.h)return;
  const title=synthesis.parks[currentPark][1].nom.split(' - ')[0];
  const compact=state.w<620||state.h<450;
  const short=title.length>28?title.slice(0,26)+'…':title;
  ctx.save();ctx.font=(compact?'600 12':'600 14')+'px Segoe UI, sans-serif';
  const w=ctx.measureText(short).width+26,h=compact?30:36;
  const tx=Math.max(w/2+6,Math.min(state.w-w/2-6,x)),ty=y>115?Math.max(56+h/2,y-state.h*.20):y+60;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.strokeStyle='#162e32';ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.strokeStyle='white';ctx.fillStyle='#162e32';ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.roundRect(tx-w/2,ty-h/2,w,h,6);ctx.fill();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='white';ctx.fillText(short,tx,ty);ctx.restore()
}
function names(){
  if(!element('places').checked)return;
  const compact=state.w<620||state.h<450;
  const used=[],limit=compact?4:9;
  const sx=state.w*state.swipe/100;
  ctx.save();ctx.textBaseline='middle';ctx.lineJoin='round';
  for(let i=0;i<anchors.length;i++){
    if(used.length>=limit)break;
    const [pt,name]=anchors[i],[x,y]=screen(...pt);
    if(x<12||x>state.w-12||y<(compact?42:62)||y>state.h-(compact?45:61))continue;
    ctx.font='700 '+(compact?10:i?11.8:13.6)+'px Manrope,Arial';
    const width=ctx.measureText(name).width, left=x+width+22>state.w||(activePair()&&x<sx&&x+width+13>sx);
    const start=left?x-8-width:x+8,end=start+width;
    if(currentPark!==null&&Math.abs(x-state.w/2)<135&&Math.abs(y-state.h*.36)<95)continue;
    if(start<9||end>state.w-9||end>state.w-64&&y<310||used.some(([a,b,c])=>Math.abs(c-y)<(compact?26:37)&&start<b+18&&a<end+18))continue;
    if(i&&activePair()&&Math.abs(x-sx)<26&&Math.abs(y-state.h*.43)<32)continue;
    ctx.strokeStyle='#fffef4';ctx.lineWidth=compact?2.8:3.5;ctx.fillStyle='#182f32';
    ctx.beginPath();ctx.arc(x,y,i?2.4:3.7,0,2*Math.PI);ctx.stroke();ctx.fill();
    ctx.fillStyle=i?'#143137d9':'#162e47';ctx.beginPath();ctx.roundRect(start-5,y-(compact?9:11),width+10,compact?18:22,5);ctx.fill();
    ctx.fillStyle='#fff';ctx.fillText(name,start,y+.4);used.push([start,end,y])
  }
  const [bx,by]=screen(...project(144.86,-38.13));
  if(layer.value!=='satellite'&&state.scale>.0027&&state.scale<.018&&bx>65&&bx<state.w-66&&by>80&&by<state.h-60){
    ctx.font='italic 15px Georgia';ctx.fillStyle='#edf8ff';ctx.textAlign='center';ctx.fillText('Port Phillip',bx,by)
  }
  ctx.restore()
}
const parkList=element('park-list'),sectorList=element('sector-list');
const royal=synthesis.parks.findIndex(p=>p[1].nom==='Royal Botanic Gardens - Melbourne');
let currentPark=null,currentSector=null,hit=null;
function populate(list,rows,empty){
  list.add(new Option(empty,''));
  rows.map(([,p],i)=>[p.nom,i,p.commune]).sort((a,b)=>a[0].localeCompare(b[0],'en-AU')).forEach(([name,i,city])=>list.add(new Option(name+(city&&!name.toUpperCase().includes(city)?' · '+city:''),i)))
}

function isCoverage(){return ['validite','couverture_sa2','qa_jan','qa_fev'].includes(layer.value)}
function press(el,flag){el.setAttribute('aria-pressed',String(!!flag))}
function controls(){
  const pair=activePair(),key=layer.value,cover=isCoverage(),park=currentPark!==null||key==='parcs_contrastes';
  press(element('gardens'),park);press(element('coverage'),cover);press(element('dates'),pair&&!park);
  press(element('settings'),!cover&&!park&&!pair);
  element('compare').value=state.compare;
  element('compare-controls').hidden=!pair;
  element('handle').hidden=!pair;
  element('pair-options').hidden=!pair||park;
  element('park-options').hidden=!park;
  element('cover-options').hidden=!cover;
  element('routes').hidden=!cover&&!park&&!pair;
  document.querySelector('aside').classList.toggle('park',park);
  if(park&&!parkList.length)populate(parkList,synthesis.parks,'Choose a park…');
  if(cover&&!sectorList.length)populate(sectorList,synthesis.sectors,'Zoom to a statistical area (SA2)…');
  parkList.value=currentPark??'';sectorList.value=currentSector??'';
  document.querySelectorAll('[data-pair]').forEach(b=>press(b,b.dataset.pair===state.compare));
  document.querySelectorAll('[data-cover]').forEach(b=>press(b,b.dataset.cover===key));
  press(element('contrast'),key==='parcs_contrastes');press(element('vegetation'),state.compare==='ndvi');press(element('park-lst'),state.compare==='lst');
  const left=element('swipe-left-label'),right=element('swipe-right-label');
  left.parentElement.classList.toggle('single',!pair);
  left.innerHTML=pair?'<i></i>4 January 2025':key.endsWith('_jan')||key==='satellite'?'4 January 2025':key.endsWith('_fev')?'21 February 2025':'4 January and 21 February 2025';
  right.innerHTML='<i></i>21 February 2025';right.hidden=!pair;
  element('scene-key').hidden=!element('scenes').checked;
  element('percent').value=element('opacity').value+'%';
  updateSwipe(state.swipe);
}
function updateSwipe(v){
  state.swipe=Math.max(0,Math.min(100,v));
  const pct=Math.round(state.swipe);
  element('swipe-left-label').classList.toggle('inactive',!!activePair()&&state.swipe===0);
  element('swipe-right-label').classList.toggle('inactive',!!activePair()&&state.swipe===100);
  element('handle').style.left=state.swipe+'%';
  element('swipe').value=pct;element('swipe-value').value=pct+'%';
  if(window.Lens?.active){Lens.updateDivider();return}
  element('swipe').setAttribute('aria-valuetext','4 January on the left '+pct+'%, 21 February on the right '+(100-pct)+'%')
}
function legend(){
  const item=options.get(layer.value),key=layer.value,pair=activePair(),out=element('legend');
  const titles={lst:'Land surface temperature (°C)',ndvi:'Vegetation · NDVI',local:'Local rural difference (°C)'};
  const singles={validite:'Land observation coverage',couverture_sa2:'Coverage on both dates · SA2',parcs_contrastes:'Parks and urban rings · 100–300 m',points_chauds:'Hotspots · P90',points_chauds_sensibilite:'Hotspot sensitivity',satellite:'Satellite imagery'};
  element('subtitle').textContent=pair?titles[state.compare]:(singles[key]||item.label+(item.unit?' ('+item.unit+')':''));
  if(!item)out.textContent='Sentinel-2B and Landsat 9 · natural colour';
  else if(Array.isArray(item.colors)){
    const low=item.colors[0][0],high=item.colors.at(-1)[0],pos=v=>(v-low)*100/(high-low);
    const gradient=item.colors.map(([v,c])=>c+' '+pos(v)+'%').join(',');
    const ticks=item.colors.filter((t,i)=>item.colors.length===7||i%2===0);
    out.innerHTML='<div class="legend-scale" style="background:linear-gradient(90deg,'+gradient+')"></div><div class="legend-labels">'+ticks.map(([v],i)=>'<span style="left:'+pos(v)+'%">'+(i===0?'≤ ':i===ticks.length-1?'≥ ':'')+v.toLocaleString('en-AU')+'</span>').join('')+'</div><div class="no-data"><b class="swatch hatch"></b>No data over land'+(pair?' on this date':'')+'</div>';
  }else{
    const classes=item.classes||['Neither date','4 January only','21 February only','Both dates'].map((name,i)=>[item.colors[i],name]);
    out.innerHTML='<div class="legend-keys">'+Object.values(classes).map(([color,label])=>'<span><b class="swatch '+(/Insufficient|Neither date/.test(label)?'hatch':'')+'" style="background:'+color+'"></b>'+label+'</span>').join('')+'</div>'
  }
  element('lead').textContent=key==='parcs_contrastes'?'Mean park surface temperature minus the mean in the surrounding urban ring. This comparison is descriptive.':isCoverage()?'Coverage varies by date. The pixel map shows where land observations were valid on both dates, one date or neither.':key.startsWith('ndvi')?'NDVI is a unitless vegetation index. Higher values usually indicate denser vegetation.':key.startsWith('local')?'Surface temperature minus the rural mean for the same elevation and distance from the coast.':'Landsat 9 measures land surface temperature. Air temperature can differ.';
  element('map-message').hidden=true
}

function distribution(){
  const box=element('chart');
  if(box.childElementCount)return;
  const rows=synthesis.cells.filter(c=>c[2]!==5);
  const a=[5,6].map(k=>{const counts=Array(35).fill(0);for(const r of rows)counts[Math.floor(r[k]-18)]++;return counts});
  const max=Math.ceil(Math.max(...a.flat())/500)*500, colors=['#b84322','#196e79'];
  let chart='<svg viewBox="0 0 310 94" role="img" aria-label="Urban cell counts in 1 °C intervals for January and February"><path d="M25 6H303M25 72H303" stroke="#bdc9c6"/>';
  a.forEach((v,k)=>{
    const line=v.map((n,i)=>'H'+(25+i*278/35)+'V'+(72-66*n/max)).join('')+'H303';
    chart+='<path d="M25 72'+line+'V72Z" fill="'+colors[k]+'" fill-opacity=".12"/><path d="M25 72'+line+'" stroke="'+colors[k]+'" fill="none" stroke-width="1.6"/>'
  });
  chart+='<g font-size="10" fill="#435b59" text-anchor="end"><text x="21" y="9">'+max+'</text><text x="21" y="75">0</text></g><g font-size="11" fill="#435b59" text-anchor="middle">'+[20,30,40,50].map(n=>'<text x="'+(25+(n-18)*278/35)+'" y="89">'+n+'</text>').join('')+'</g></svg>';
  box.innerHTML='<strong>Temperature distribution</strong>'+fmt(rows.length,0)+' urban cells · 500 m grid · count per °C'+chart+'<div class="chart-keys"><span>4 January</span><span>21 February</span></div><p class="hint">Select a cell on the map to compare its two temperatures.</p>'
}
function resetSelection(){
  state.selection=null;state.polygon=null;hit=null;
  element('chart').hidden=true;element('clear').hidden=true;
  const copy={points_chauds:'Select an urban cell to see its temperatures and hotspot class at P90.',points_chauds_sensibilite:'Select a cell to check its classification at P85, P90 and P95.',parcs_contrastes:'Choose from 670 parks. Of these, 509 have sufficient coverage for a comparison on both dates.',couverture_sa2:'Choose an area to see coverage on both dates and exclusions for each overpass.'};
  const info=element('result');
  info.textContent=copy[layer.value]||(isCoverage()?'Choose an area to view its statistics. Quality is assessed separately for each date.':'Select a 500 m cell to compare the two dates.');
  if(state.compare==='lst'){distribution();element('chart').hidden=false;info.textContent=''}
}
function readPark(index){
  currentPark=index;
  const [geometry,p]=synthesis.parks[index];
  state.polygon=geometry;state.selection=null;
  const diffs=['jan','fev'].map(t=>p['interieur_'+t+'_c']-p['couronne_'+t+'_c']);
  window.Journey?.parkProof(p,diffs);
  const rows=p.classe===0?[]:[['Park (°C)',p.interieur_jan_c,p.interieur_fev_c,2],['Ring (°C)',p.couronne_jan_c,p.couronne_fev_c,2],['Difference (°C)',...diffs,2]];
  addDetail(p.nom,fmt(p.surface_ha)+' ha · '+(p.classe===0?'Insufficient coverage.':'Park minus the 100–300 m urban ring.')+' Coverage on both dates was '+fmt(p.couverture_int_pct)+'% inside the park and '+fmt(p.couverture_cour_pct)+'% in the ring.',rows);
  element('chart').hidden=true;element('clear').hidden=false
}
function reveal(){
  const aside=document.querySelector('aside');
  aside.scrollTop=0;
  if(element('reading').getBoundingClientRect().bottom>aside.getBoundingClientRect().bottom)
    aside.scrollTop+=element('reading').getBoundingClientRect().bottom-aside.getBoundingClientRect().bottom+10
}
function inspectAt(x,y){
  if(window.Lens?.active)return Lens.pick(x,y);
  const key=layer.value;
  if(currentPark!==null)Journey.clearPark();
  currentPark=null;currentSector=null;
  resetSelection();
  if(key==='parcs_contrastes'||isCoverage()){
    const k=key==='parcs_contrastes'?key:'couverture_sa2',feature=featureAt(k,x,y);
    if(feature){
      if(k==='parcs_contrastes')readPark(synthesis.parks.indexOf(feature));
      else{currentSector=synthesis.sectors.indexOf(feature);state.polygon=feature[0];describeFeature(k,feature[1])}
    }else element('result').textContent=key==='parcs_contrastes'?'No study park here. Tap a park boundary or choose a park from the list.':'No statistical area here.';
  }else{
    identify(...screen(x,y));
    if(state.selection&&!featureLayers[key]){
      const cell=state.selection;
      const title=element('result').querySelector('strong');
      if(title)title.textContent+=' · 500 m';
      if(key.startsWith('local')){
        const r=synthesis.cells.find(r=>r[1]===cell[2]&&r[2]!==5);
        if(r)addDetail('Cell '+cell[2]+' · 500 m',fmt(cell[7],0)+' pixels valid on both dates · '+fmt(cell[8])+'%',[['LST (°C)',cell[3],cell[4],1],['NDVI',cell[5],cell[6],2],['Local difference (°C)',r[9],r[10],1]])
      }
    }
  }
  hit=[x,y];element('clear').hidden=false;element('chart').hidden=true;
  controls();draw();reveal()
}
function chooseArea(index,park,move){
  const collection=park?synthesis.parks:synthesis.sectors;
  if(!collection[index])return;
  const feature=collection[index];
  currentPark=park?index:null;currentSector=park?null:index;
  state.polygon=feature[0];state.selection=null;hit=null;
  if(park)readPark(index);else describeFeature('couverture_sa2',feature[1]);
  if(move){
    const pts=rings(feature[0]).flat(2),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const w=Math.min(...xs),e=Math.max(...xs),s=Math.min(...ys),n=Math.max(...ys);
    state.x=(w+e)/2;state.y=(s+n)/2;state.scale=Math.max(state.floor,Math.min(.45,state.w/(e-w+(park?2200:400))*.68,state.h/(n-s+(park?2200:400))*.66));
    element('view').value='detail';state.custom=true
  }
  element('clear').hidden=false;element('chart').hidden=true;controls();draw();reveal()
}
function change(pair,key,keep=false){
  if(window.Journey)Journey.beforeBase(pair,key,keep);
  const p=currentPark,s=currentSector,previous=hit,prevType=!!activePair();
  state.compare=Object.hasOwn(comparisons,pair)?pair:'';
  layer.value=activePair()?activePair().keys[0]:key;
  currentPark=null;currentSector=null;
  resetSelection();legend();controls();
  if(keep&&p!==null)chooseArea(p,true,false);
  else if(keep&&s!==null&&isCoverage())chooseArea(s,false,false);
  else if(keep&&previous&&prevType&&activePair())inspectAt(...previous);
  else document.querySelector('aside').scrollTop=0;
  draw()
}
function linkState(raw){
  if(window.Journey?.restore(raw))return true;
  const u=new URLSearchParams(raw.replace(/^.*?#/,''));
  if(!['layer','compare'].some(k=>u.has(k)))return false;
  const pair=Object.hasOwn(comparisons,u.get('compare'))?u.get('compare'):'';
  const key=u.get('layer')||'points_chauds';
  if(!pair&&!options.has(key)&&key!=='satellite')return false;
  if(window.Journey?.activeView)Journey.go(0);
  const num=(k,fallback)=>u.has(k)&&u.get(k)!==''&&Number.isFinite(+u.get(k))?+u.get(k):fallback;
  for(const name of ['satellite','parks','transects','scenes','places'])
    element(name).checked=u.has(name)?u.get(name)==='1':name==='satellite'||name==='places';
  element('opacity').value=Math.min(100,Math.max(0,num('opacity',84)));
  if(u.has('sat'))element('satellite').checked=u.get('sat')==='1';
  const view=element('view');
  view.value=Array.from(view.options).some(o=>o.value===u.get('view'))?u.get('view'):'metro';
  state.swipe=num('swipe',50);
  change(pair,key);fit();
  const x=num('x',null),y=num('y',null),z=num('z',null);
  if(x!==null&&y!==null&&z>0&&Math.abs(x-16150000)<900000&&Math.abs(y+4550000)<900000){
    state.x=x;state.y=y;state.scale=Math.min(.45,Math.max(state.floor,z));state.custom=true
  }
  const p=num('park',-1),s=num('sector',-1),px=num('px',null),py=num('py',null);
  if((pair||key==='parcs_contrastes')&&synthesis.parks[p])chooseArea(p,true,false);
  else if(isCoverage()&&synthesis.sectors[s])chooseArea(s,false,false);
  else if(px!==null&&py!==null&&Math.abs(px-16150000)<900000&&Math.abs(py+4550000)<900000)inspectAt(px,py);
  draw();return true
}
function resetCamera(){
  currentPark=null;currentSector=null;
  state.custom=false;fit();controls();document.querySelector('aside').scrollTop=0
}
function moveTo(pct){updateSwipe(pct);draw()}
const detailOpt=new Option('Detailed view','detail');detailOpt.hidden=true;element('view').add(detailOpt);
element('share').onclick=()=>{element('link-error').textContent='';element('paste').value='';element('local-note').hidden=location.protocol!=='file:';element('sharing').showModal();shareView()};
element('restore').onclick=()=>{
  const text=element('paste').value.trim();
  if(linkState(text)){element('sharing').close();try{history.replaceState(null,'',buildShareURL())}catch{}}
  else element('link-error').textContent='View not recognised. Check the atlas link.'
};
window.addEventListener('hashchange',()=>linkState(location.hash));
document.querySelectorAll('dialog .close,#layers .apply').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{
  if(e.target!==d)return;const rect=d.getBoundingClientRect();
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)d.close()
}));
element('settings').onclick=element('indicator').onclick=()=>element('layers').showModal();
element('info').onclick=()=>element('about').showModal();
element('dates').onclick=()=>{
  const reset=currentPark!==null||isCoverage()||layer.value==='parcs_contrastes';
  change('lst','lst_jan');moveTo(50);if(reset){element('view').value='metro';resetCamera()}
};
element('gardens').onclick=()=>{change('','parcs_contrastes');if(royal>=0)chooseArea(royal,true,true)};
element('coverage').onclick=element('common').onclick=()=>{change('','validite');element('view').value='metro';resetCamera()};
element('contrast').onclick=()=>change('','parcs_contrastes',true);
element('vegetation').onclick=()=>change('ndvi','ndvi_jan',true);
element('park-lst').onclick=()=>change('lst','lst_jan',true);
element('clear').onclick=()=>{if(currentPark!==null)Journey.clearPark();currentPark=null;currentSector=null;resetSelection();controls();draw();document.querySelector('aside').scrollTop=0};
document.querySelectorAll('[data-pair]').forEach(b=>b.onclick=()=>change(b.dataset.pair,'',true));
document.querySelectorAll('[data-cover]').forEach(b=>b.onclick=()=>change('',b.dataset.cover,true));
parkList.onchange=()=>{if(parkList.value!=='')chooseArea(+parkList.value,true,true);else element('clear').click()};
sectorList.onchange=()=>{if(sectorList.value!=='')chooseArea(+sectorList.value,false,true);else element('clear').click()};
layer.onchange=()=>change('',layer.value);
element('compare').onchange=e=>change(e.target.value,layer.value);
element('view').onchange=()=>{if(window.Lens?.active){Lens.fit(element('view').value);return}resetCamera()};
element('home').onclick=()=>{if(window.Lens?.active)return Lens.fit('both');element('view').value='metro';resetCamera()};
for(const id of ['satellite','parks','transects','scenes','places'])element(id).onchange=()=>{if(!window.Lens?.active)controls();draw()};
element('opacity').oninput=e=>{element('percent').value=e.target.value+'%';draw()};
element('swipe').oninput=e=>moveTo(+e.target.value);
element('balance').onclick=()=>moveTo(50);
element('show-jan').onclick=()=>moveTo(100);
element('show-feb').onclick=()=>moveTo(0);
element('plus').onclick=()=>zoom(state.w/2,state.h/2,1.45);
element('minus').onclick=()=>zoom(state.w/2,state.h/2,1/1.45);
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.offsetX,e.offsetY,Math.exp(-e.deltaY/430))},{passive:false});
let drag=null;
const touches=new Map();
function locationOf(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function pinch(){
  const [[x,y],[a,b]]=[...touches.values()];
  return {x:(x+a)/2,y:(y+b)/2,d:Math.max(1,Math.hypot(x-a,y-b))}
}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  const [x,y]=locationOf(e);touches.set(e.pointerId,[x,y]);
  if(touches.size>1){drag={pinch:pinch()};return}
  const sw=(window.Lens?.active?Lens.paired:!!activePair())&&Math.abs(x-state.w*state.swipe/100)<(Math.abs(y-state.h*.43)<28?26:14);
  drag={id:e.pointerId,x,y,sw,moved:false}
});
canvas.addEventListener('pointermove',e=>{
  if(!touches.has(e.pointerId)||!drag)return;
  const [x,y]=locationOf(e);touches.set(e.pointerId,[x,y]);
  if(drag.pinch&&touches.size>=2){
    const p=pinch(),a=drag.pinch;drag.pinch=p;
    state.x-=(p.x-a.x)/state.scale;state.y+=(p.y-a.y)/state.scale;zoom(p.x,p.y,p.d/a.d);return
  }
  if(e.pointerId!==drag.id)return;
  const dx=x-drag.x,dy=y-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<(e.pointerType==='touch'?6:3))return;
  drag.moved=true;drag.x=x;drag.y=y;
  if(drag.sw)moveTo(100*x/state.w);
  else{state.custom=true;state.x-=dx/state.scale;state.y+=dy/state.scale;draw()}
});
function endGesture(e){
  const last=drag;touches.delete(e.pointerId);drag=null;
  if(e.type==='pointerup'&&last&&last.id===e.pointerId){
    const [x,y]=locationOf(e);
    if(last.moved&&last.sw)moveTo(x*100/state.w);
    else if(!last.moved){
      const xy=ground(x,y);
      if(currentPark!==null&&state.compare&&!window.Lens?.active){
        const found=featureAt('parcs_contrastes',...xy);
        if(found){chooseArea(synthesis.parks.indexOf(found),true,false);return}
      }
      inspectAt(...xy)
    }
  }
}
canvas.addEventListener('pointerup',endGesture);
canvas.addEventListener('pointercancel',endGesture);
canvas.addEventListener('lostpointercapture',e=>{if(touches.has(e.pointerId))endGesture(e)});
canvas.addEventListener('keydown',e=>{
  const step=70/state.scale;
  const keys={ArrowUp:[0,step],ArrowDown:[0,-step],ArrowLeft:[-step,0],ArrowRight:[step,0]};
  if(['+','=','-'].includes(e.key))zoom(state.w/2,state.h/2,e.key==='-'?1/1.45:1.45);
  else if(e.key==='Enter')inspectAt(state.x,state.y);
  else if(Object.hasOwn(keys,e.key)){const [x,y]=keys[e.key];state.x+=x;state.y+=y;state.custom=true;draw()}
  else return;
  e.preventDefault()
});
element('common').querySelector('b').textContent=fmt(data.common)+'%';
layer.value='lst_jan';state.compare='lst';
resize();
change('lst','lst_jan');
new ResizeObserver(resize).observe(element('map'));

