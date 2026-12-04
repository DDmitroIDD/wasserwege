// Waterways module: loads and renders kayak-navigable canal/river polylines from OSM data.
// Модуль водных путей: загружает и отрисовывает линии каналов/рек, проходимые
// на каяке, из данных OSM.
let navigableLayer = null;
let nonNavigableLayer = null;

// Some real-world navigable Alster canals are not tagged with boat=yes/canoe=yes
// in OSM, but are commonly paddled. Force them to be treated as navigable by name.
// Некоторые реальные судоходные каналы Альстера не подписаны в OSM как
// boat=yes/canoe=yes, но на них реально катаются. Вынуждаем считать их
// судоходными по названию.
const NAVIGABLE_NAME_OVERRIDES = [
  'brabandkanal',
  'skagerrakkanal',
  'skagerrak-kanal',
  'inselkanal',
  'leinpfadkanal',
  'werftkanal'
];

// Check if a waterway's name matches one of the manual override names.
// Проверяет, совпадает ли название водного пути с одним из ручных исключений.
function isNameOverriddenNavigable(name) {
  if (!name) return false;
  const normalized = name.toLowerCase();
  return NAVIGABLE_NAME_OVERRIDES.some((n) => normalized.includes(n));
}

// Fetch a GeoJSON waterway source, build a polyline per feature, and
// place it into the navigable or non-navigable layer based on tags.
// Загружает источник GeoJSON, строит линию для каждого объекта и помещает
// её в судоходный или несудоходный слой на основе тегов.
async function loadWaterwaySource(url) {
  const response = await fetch(url);
  const data = await response.json();

  data.features.forEach((feature) => {
    if (!feature.geometry || feature.geometry.type !== 'LineString') return;

    const props = feature.properties || {};
    const name = props.name || props['name:en'] || props['@id'] || 'Waterway';
    const boatAllowed =
      props.boat === 'yes' ||
      props.boat === 'canoe' ||
      props.canoe === 'yes' ||
      isNameOverriddenNavigable(name);

    // GeoJSON stores coordinates as [lng, lat]; Leaflet expects [lat, lng].
    // GeoJSON хранит координаты как [lng, lat]; Leaflet ожидает [lat, lng].
    const coords = feature.geometry.coordinates.map(([lng, lat]) => [lat, lng]);

    const line = L.polyline(coords, {
      color: boatAllowed ? '#0077b6' : '#999999',
      weight: boatAllowed ? 4 : 2,
      opacity: boatAllowed ? 0.8 : 0.4,
      dashArray: boatAllowed ? null : '4 4'
    }).bindPopup(name);

    if (boatAllowed) {
      navigableLayer.addLayer(line);
    } else {
      nonNavigableLayer.addLayer(line);
    }
  });
}

// Entry point: creates the two layer groups and loads both the main OSM
// waterway dataset and a supplementary "extra" dataset (manual additions).
// Точка входа: создаёт два слоя и загружает основной набор данных OSM
// и дополнительный набор "extra" (ручные добавления).
export async function loadWaterways(map) {
  navigableLayer = L.layerGroup().addTo(map);
  nonNavigableLayer = L.layerGroup().addTo(map);

  try {
    await loadWaterwaySource('data/waterways-raw-osm.json');
  } catch (err) {
    console.error('Failed to load waterways:', err);
  }
  try {
    await loadWaterwaySource('data/waterways-extra.json');
  } catch (err) {
    console.error('Failed to load extra waterways:', err);
  }
}

// Show or hide the non-navigable waterways layer (toggled by the legend checkbox).
// Показывает или скрывает слой несудоходных путей (через чекбокс в легенде).
export function setNonNavigableVisible(map, visible) {
  if (!nonNavigableLayer) return;
  if (visible) {
    if (!map.hasLayer(nonNavigableLayer)) map.addLayer(nonNavigableLayer);
  } else {
    if (map.hasLayer(nonNavigableLayer)) map.removeLayer(nonNavigableLayer);
  }
}
