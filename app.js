mapboxgl.accessToken = 'pk.your_token'; // pk.... token from your Mapbox account

const DATA_URL = 'data/nairobi_health_facilities.geojson';

const map = new mapboxgl.Map({
    container: 'map',
    style: 'mapbox://styles/mapbox/streets-v12',
    center: [36.82, -1.29],
    zoom: 11
});

map.addControl(new mapboxgl.NavigationControl(), 'top-right');
map.addControl(new mapboxgl.ScaleControl({ unit: 'metric' }), 'bottom-left');

const LEVELS = {
    6: { label: 'Level 6 - Tertiary', color: '#bd0026' },
    5: { label: 'Level 5 - Secondary', color: '#f03b20' },
    4: { label: 'Level 4 - Primary hospital', color: '#fd8d3c' },
    3: { label: 'Level 3 - Health centre', color: '#fecc5c' },
};

function colorFor(feature) {
    return LEVELS[feature.properties.level].color;
}


const CIRCLE_COLOR = ['match', ['get', 'level'],
    6, LEVELS[6].color,
    5, LEVELS[5].color,
    4, LEVELS[4].color,
    3, LEVELS[3].color,
    '#999999'];

const CIRCLE_RADIUS = ['+', 3, ['*', ['get', 'level'], 1.5]];

function showDetails(feature) {
    const p = feature.properties;
    const [lng, lat] = feature.geometry.coordinates;

    document.querySelector('#details').innerHTML = `
    <h2>${p.name}</h2>
    <p>${LEVELS[p.level].label}</p>
    <p>Ownership: ${p.owner}</p>
    <p>Area: ${p.area}</p>
    <p>Location (lat, lng): ${lat.toFixed(4)}, ${lng.toFixed(4)}</p>
  `;
}

function popupFor(feature) {
    const p = feature.properties;
    return `<strong>${p.name}</strong><br>${LEVELS[p.level].label}<br>Ownership: ${p.owner}<br>Area: ${p.area}`;
}

let popup = null;
function openPopup(feature) {
    if (popup) popup.remove();
    popup = new mapboxgl.Popup({ offset: 12 })
        .setLngLat(feature.geometry.coordinates)
        .setHTML(popupFor(feature))
        .addTo(map);
}

function renderList(features) {
    const list = document.querySelector('#facility-list');
    list.innerHTML = '';
    for (const feature of features) {
        const item = document.createElement('li');
        item.innerHTML = `
            <span class="badge" style="background-color: ${colorFor(feature)}">
            </span>
            <span class="facility-name">${feature.properties.name}</span>
            <span class="facility-level">L${feature.properties.level}</span>`;
        item.addEventListener('click', () => {
            showDetails(feature);
            map.flyTo({ center: feature.geometry.coordinates, zoom: 15 });
            openPopup(feature);
        });
        list.append(item);
    }
}

async function loadData() {
    const response = await fetch(DATA_URL);
    if (!response.ok) {
        throw new Error(`Could not load ${DATA_URL} (HTTP ${response.status})`);
    }
    return response.json();
}


const mapReady = new Promise((resolve) => map.on('load', resolve));

let allFeatures = [];

function applyFilter() {
    const value = document.querySelector('#level-filter').value;
    let visible = allFeatures;
    if (value !== 'all') {
        visible = allFeatures.filter((f) => f.properties.level === Number(value));
    }

    map.setFilter('facilities-layer',
        value === 'all' ? null : ['==', ['get', 'level'], Number(value)]);
    if (popup) popup.remove();
    renderList(visible);
    document.querySelector('#status')
        .textContent = `Showing ${visible.length} of ${allFeatures.length} facilities`;
}

async function init() {

    const [data] = await Promise.all([loadData(), mapReady]);
    allFeatures = data.features;
    console.log('Loaded', data.features.length, 'features');
    document.querySelector('#status').textContent = `${data.features.length} facilities`;

    map.addSource('facilities', { type: 'geojson', data });

    map.addLayer({
        id: 'facilities-layer',
        type: 'circle',
        source: 'facilities',
        paint: {
            'circle-radius': CIRCLE_RADIUS,
            'circle-color': CIRCLE_COLOR,
            'circle-opacity': 0.85,
            'circle-stroke-color': '#333333',
            'circle-stroke-width': 1,
        },
    });


    map.on('click', 'facilities-layer', (e) => {
        const feature = e.features[0];
        openPopup(feature);
        showDetails(feature);
    });

    map.on('mouseenter', 'facilities-layer', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'facilities-layer', () => { map.getCanvas().style.cursor = ''; });


    const bounds = new mapboxgl.LngLatBounds();
    data.features.forEach((f) => bounds.extend(f.geometry.coordinates));
    map.fitBounds(bounds, { padding: 30 });

    renderList(data.features);
    document.querySelector('#level-filter').addEventListener('change', applyFilter);
}

init().catch((error) => {
    console.error(error);
    document.querySelector('#status').textContent = 'Could not load the data';
});
