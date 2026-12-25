export const GEOAPIFY_API_KEY = '0ba696ac57a540998eaf45172d7c26f5';
export const DEFAULT_MAP_STYLE_ID = 'mono-dark';

export const MAP_STYLES = [
  {
    id: 'mono-dark',
    name: 'Mono Dark',
    description: 'Ciemna mapa Geoapify bez nazw ulic',
    url: `https://maps.geoapify.com/v1/styles/dark-matter/style.json?apiKey=${GEOAPIFY_API_KEY}`,
  },
  {
    id: 'mono-light',
    name: 'Mono Light',
    description: 'Jasna mapa Geoapify bez nazw ulic',
    url: `https://maps.geoapify.com/v1/styles/toner/style.json?apiKey=${GEOAPIFY_API_KEY}`,
  },
  {
    id: 'dark',
    name: 'Dark',
    description: 'Ciemna mapa bez nazw ulic',
    url: 'https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
  },
  {
    id: 'light',
    name: 'Light',
    description: 'Jasna mapa bez nazw ulic',
    url: 'https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
  },
  {
    id: 'voyager',
    name: 'Voyager',
    description: 'Czytelna mapa terenowa bez nazw ulic',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'Bardziej kontrastowy tryb nocny bez nazw ulic',
    url: 'https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
  },
  {
    id: 'satellite',
    name: 'Satelitarna',
    description: 'Zdjęcia satelitarne bez nazw ulic',
    // Esri World Imagery provides satellite tiles without road labels for fair gameplay
    style: {
      version: 8,
      sources: {
        satellite: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 19,
          attribution: 'Tiles &copy; Esri',
        },
      },
      layers: [
        {
          id: 'satellite-tiles',
          type: 'raster',
          source: 'satellite',
          minzoom: 0,
          maxzoom: 22,
        },
      ],
    },
  },
];

export function getMapStyle(styleId) {
  return MAP_STYLES.find(style => style.id === styleId) || MAP_STYLES[0];
}
