'use strict';

const data = window.MELBOURNE;
const synthesis = window.MELBOURNE_SYNTHESE;
const element = id => document.getElementById(id);
const canvas = element('canvas');
const ctx = canvas.getContext('2d');
const layer = element('layer');
const newLayers = [
  {key:'points_chauds', label:'Points chauds communs · 500 m'},
  {key:'parcs_contrastes', label:'Contraste des parcs et de leurs abords', vector:true},
  {key:'couverture_sa2', label:'Couverture commune par secteur SA2', vector:true},
].map(item => ({...item, classes:synthesis.styles[item.key]}));
const options = new Map([...newLayers, ...synthesis.masks, ...data.masks].map(item => [item.key, item]));
const state = { x: 0, y: 0, scale: 0, w: 0, h: 0, floor: 0, selection: null, polygon: null };
const grid = new Map();
const cache = new Map();
const radius = 6378137;
const fmt = (value, digits = 1) => value == null ? '—' : value.toLocaleString('fr-FR', {
  minimumFractionDigits: digits, maximumFractionDigits: digits
});
const bin = (x, y) => `${x},${y}`;
const polygon = coordinates => ({type:'Polygon', coordinates});
const hotRows = synthesis.cells.map(([coordinates, ...values]) => [polygon(coordinates), values]);
const featureLayers = {
  points_chauds: hotRows, parcs_contrastes: synthesis.parks, couverture_sa2: synthesis.sectors
};
const featureGrids = new Map();
const featureStep = 3000;

for (const row of data.hexagons) {
  const key = bin(Math.floor(row[0] / 1000), Math.floor(row[1] / 1000));
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push(row);
}
for (const [name, items] of [
  ['Synthèse', newLayers],
  ['Température de surface et NDVI', data.masks.filter(item => /^(lst_|ndvi_|variation$)/.test(item.key))],
  ['Écarts aux références rurales', [...synthesis.masks.filter(item => item.key.startsWith('local_')),
    ...data.masks.filter(item => item.key.startsWith('rural_'))]],
  ['Qualité des observations', [options.get('validite'), ...synthesis.masks.filter(item => item.key.startsWith('qa_'))]],
]) {
  const group = document.createElement('optgroup');
  group.label = name;
  for (const item of items) group.append(new Option(item.label, item.key));
  layer.append(group);
}
layer.add(new Option('Fond satellite seul', 'satellite'));

const {q90, percentiles} = synthesis.summary.points_chauds;
const {parks, rural, sa4} = synthesis.summary;
element('support').textContent = `${fmt(q90.chaudes_deux, 0)} mailles chaudes aux deux passages sur ${fmt(q90.n_mailles, 0)} comparables. Couverture terrestre commune de ${fmt(data.common)} %.`;
const method = element('method');
for (const copy of [
  `Points chauds. Les seuils P90 des mailles urbaines comparables sont de ${fmt(q90.seuil_jan_c)} °C en janvier et ${fmt(q90.seuil_fev_c)} °C en février. Le nombre de mailles chaudes aux deux dates varie avec le seuil, de ${fmt(percentiles[0].chaudes_deux, 0)} au P85 à ${fmt(percentiles[2].chaudes_deux, 0)} au P95.`,
  `Couverture. Melbourne–West présente ${fmt(sa4.find(row => row.sa4 === 'Melbourne - West').commun_pct)} % de couverture terrestre commune.`,
  `Parcs. ${fmt(parks.n_valides, 0)} sites permettent de comparer le parc à une couronne urbaine de 100 à 300 m. ${fmt(parks.n_plus_frais, 0)} sont au moins 0,5 °C plus frais aux deux passages.`,
  `Référence rurale. Le calcul local compare des classes d’altitude et de distance à la côte comparables. En février, le contraste urbain moyen est de +${fmt(rural.scenarios[1].ecart_fev_c, 2)} °C avec les cultures et de +${fmt(rural.scenarios[2].ecart_fev_c, 2)} °C avec les milieux semi-naturels.`,
  'La température représentée est celle de la surface au passage du satellite. Les résultats décrivent deux dates du même été austral.',
]) {
  const paragraph = document.createElement('p');
  paragraph.textContent = copy;
  method.append(paragraph);
}

function image(key, suffix) {
  if (!cache.has(key)) {
    const im = new Image();
    im.onload = () => { if (key === layer.value) element('map-message').hidden = true; draw(); };
    im.onerror = () => {
      if (key !== layer.value) return;
      const message = element('map-message');
      message.textContent = 'La couche ne s’est pas chargée. Actualisez la page pour réessayer.';
      message.hidden = false;
    };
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

function fillVector(key) {
  for (const [geometry, attributes] of featureLayers[key]) {
    const category = key === 'parcs_contrastes' ? attributes.classe : sectorClass(attributes.commun_pct);
    path(geometry);
    ctx.fillStyle = synthesis.styles[key][category][0];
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
  if (!state.scale) return;
  const [w, s, e, n] = data.extent;
  ctx.clearRect(0, 0, state.w, state.h);
  ctx.fillStyle = '#e7eff0';
  ctx.fillRect(0, 0, state.w, state.h);
  const [x, y] = screen(w, n);
  const dw = (e - w) * state.scale;
  const dh = (n - s) * state.scale;
  if (element('satellite').checked || layer.value === 'satellite') {
    const sat = image('satellite', 'jpg');
    if (sat) ctx.drawImage(sat, x, y, dw, dh);
  }
  const current = options.get(layer.value);
  if (current) {
    ctx.globalAlpha = +element('opacity').value / 100;
    if (current.vector) fillVector(layer.value);
    else {
      const over = image(layer.value, 'png');
      ctx.imageSmoothingEnabled = !current.classes && layer.value !== 'validite';
      if (over) ctx.drawImage(over, x, y, dw, dh);
      ctx.imageSmoothingEnabled = true;
    }
    ctx.globalAlpha = 1;
  }
  path(data.boundary);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#324956';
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
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.lineWidth = 1.2;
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
  const cosine = 1 / Math.cosh(state.y / radius);
  const km = [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1].find(k => k * 1000 * state.scale / cosine < 105) || 0.1;
  element('scale').innerHTML = `${km < 1 ? `${km * 1000} m` : `${km} km`}<span style="width:${Math.round(km * 1000 * state.scale / cosine)}px"></span>`;
}

function legend() {
  const item = options.get(layer.value);
  const out = element('legend');
  if (!item) {
    out.textContent = 'Sentinel-2B et Landsat 9 · couleurs naturelles';
  } else if (item.classes) {
    const classes = Object.values(item.classes);
    out.innerHTML = `<div class="legend-keys${classes.length > 4 ? ' long' : ''}">${classes.map(([color, name]) => `<span><b class="swatch" style="background:${color}"></b>${name}</span>`).join('')}</div>`;
  } else if (Array.isArray(item.colors)) {
    const low = item.colors[0][0];
    const high = item.colors.at(-1)[0];
    const mid = item.colors[Math.floor(item.colors.length / 2)][0];
    const style = item.colors.map(([x, c]) => `${c} ${(x - low) * 100 / (high - low)}%`).join(',');
    const show = value => `${value.toLocaleString('fr-FR')} ${item.unit}`;
    out.innerHTML = `<div class="legend-scale" style="background:linear-gradient(90deg,${style})"></div><div class="legend-labels"><span>≤ ${show(low)}</span><span>${show(mid)}</span><span>≥ ${show(high)}</span></div>`;
  } else {
    const names = ['Aucune date', '4 janvier seul', '21 février seul', 'Deux dates'];
    out.innerHTML = `<div class="legend-keys">${names.map((name, i) => `<span><b class="swatch" style="background:${item.colors[i]}"></b>${name}</span>`).join('')}</div>`;
  }
  resetSelection();
  element('map-message').hidden = true;
  draw();
}

function project(lon, lat) {
  return [radius * lon * Math.PI / 180, radius * Math.asinh(Math.tan(lat * Math.PI / 180))];
}

function resetSelection() {
  const prompts = {
    points_chauds:'Cliquez sur une maille urbaine pour afficher son classement et ses températures.',
    parcs_contrastes:'Cliquez sur un parc pour le comparer à ses abords entre 100 et 300 m.',
    couverture_sa2:'Cliquez sur un secteur pour consulter le diagnostic de couverture.',
  };
  state.selection = null;
  state.polygon = null;
  element('result').textContent = prompts[layer.value] ||
    'Cliquez sur une maille de 500 m pour comparer les deux dates.';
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
  state.scale = Math.min(state.w / (e - w), state.h / (n - s)) * 0.92;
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
  if (state.w === width && state.h === height && canvas.width === pixelWidth && canvas.height === pixelHeight) return;
  state.w = width;
  state.h = height;
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!state.scale) {
    fit();
    return;
  }
  const [west, south, east, north] = data.extent;
  state.floor = Math.min(width / (east - west), height / (north - south)) * 0.56;
  state.scale = Math.max(state.floor, state.scale);
  draw();
}

function zoom(px, py, factor) {
  const [x, y] = ground(px, py);
  state.scale = Math.max(state.floor, Math.min(state.scale * factor, .45));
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
  for (const content of ['', '4 jan.', '21 fév.']) {
    const cell = document.createElement('th');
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
      ['LST (°C)', jan, fev, 1], ['NDVI', ndviJan, ndviFev, 2], ['Écart rural local (°C)', localJan, localFev, 1]];
    addDetail(`Maille ${id}`, `${status}. ${fmt(pixels, 0)} pixels communs (${fmt(coverage)} %). ${occupation}.`, rows);
  } else if (key === 'parcs_contrastes') {
    const p = values;
    const status = synthesis.styles[key][p.classe][1];
    const rows = p.classe === 0 ? [] : [
      ['Parc (°C)', p.interieur_jan_c, p.interieur_fev_c, 1],
      ['Abords (°C)', p.couronne_jan_c, p.couronne_fev_c, 1],
      ['Parc − abords (°C)', p.ecart_jan_c, p.ecart_fev_c, 1]];
    addDetail(p.nom, `${p.commune} · ${fmt(p.surface_ha)} ha. ${status}.`, rows);
  } else {
    const s = values;
    addDetail(s.nom, `${s.sa4} · ${fmt(s.commun_pct)} % de couverture commune.`, [
      ['Hors scène (%)', s.hors_scene_jan_pct, s.hors_scene_fev_pct, 1],
      ['Rejet QA (%)', s.qa_jan_pct, s.qa_fev_pct, 1]]);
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
    else element('result').textContent = 'Aucun objet de cette couche à cet endroit.';
    draw();
    return;
  }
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
  if (!nearest) info.textContent = 'Couverture commune insuffisante à cet endroit.';
  else {
    const [, , id, jan, fev, vegJan, vegFev, pixels, coverage] = nearest;
    addDetail(`Maille ${id}`, `${pixels} pixels communs · ${fmt(coverage)} %`, [
      ['LST (°C)', jan, fev, 1], ['NDVI', vegJan, vegFev, 2]]);
  }
  draw();
}

new ResizeObserver(resize).observe(element('map'));
layer.addEventListener('change', legend);
element('view').addEventListener('change', fit);
for (const id of ['satellite','parks','transects']) element(id).addEventListener('change',draw);
element('scenes').addEventListener('change', event => {
  element('scene-key').hidden = !event.target.checked;
  draw();
});
element('opacity').addEventListener('input', event => { element('percent').value = `${event.target.value} %`; draw(); });
element('plus').addEventListener('click', () => zoom(state.w / 2, state.h / 2, 1.45));
element('minus').addEventListener('click', () => zoom(state.w / 2, state.h / 2, 1 / 1.45));
canvas.addEventListener('wheel', event => { event.preventDefault(); zoom(event.offsetX,event.offsetY, Math.exp(-event.deltaY / 430)); }, { passive:false });
let drag;
canvas.addEventListener('pointerdown', event => {
  canvas.setPointerCapture(event.pointerId);
  drag = { id:event.pointerId, x:event.clientX, y:event.clientY, moved:false };
});
canvas.addEventListener('pointermove', event => {
  if (!drag || event.pointerId !== drag.id) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx,dy) < 3) return;
  state.x -= dx / state.scale;
  state.y += dy / state.scale;
  drag.x = event.clientX;
  drag.y = event.clientY;
  drag.moved = true;
  draw();
});
canvas.addEventListener('pointerup', event => {
  if (drag && !drag.moved) identify(event.offsetX,event.offsetY);
  drag = null;
});
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('keydown', event => {
  const step = 70 / state.scale;
  const keys = { ArrowUp:[0,step], ArrowDown:[0,-step], ArrowLeft:[-step,0], ArrowRight:[step,0] };
  if (event.key === '+' || event.key === '-') zoom(state.w/2,state.h/2,event.key === '+' ? 1.45 : 1/1.45);
  else if (event.key === 'Enter') identify(state.w/2,state.h/2);
  else if (event.key in keys) { const [x,y] = keys[event.key]; state.x += x; state.y += y; draw(); }
  else return;
  event.preventDefault();
});
legend();

