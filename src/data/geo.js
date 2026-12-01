// Approximate coordinates [lat, lng] used to place coverage on the map.
// Cities are matched first; anything unknown falls back to its province.

export const PROVINCE_COORDS = {
  'aceh': [5.55, 95.32],
  'sumatera utara': [3.59, 98.67],
  'sumatera barat': [-0.95, 100.35],
  'riau': [0.51, 101.45],
  'kepulauan riau': [0.92, 104.45],
  'jambi': [-1.61, 103.61],
  'sumatera selatan': [-2.99, 104.76],
  'kepulauan bangka belitung': [-2.13, 106.11],
  'bangka belitung': [-2.13, 106.11],
  'bengkulu': [-3.8, 102.27],
  'lampung': [-5.43, 105.26],
  'jakarta': [-6.2, 106.83],
  'dki jakarta': [-6.2, 106.83],
  'jawa barat': [-6.91, 107.61],
  'banten': [-6.12, 106.15],
  'jawa tengah': [-6.99, 110.42],
  'di yogyakarta': [-7.8, 110.36],
  'yogyakarta': [-7.8, 110.36],
  'jawa timur': [-7.25, 112.75],
  'bali': [-8.65, 115.22],
  'nusa tenggara barat': [-8.58, 116.12],
  'nusa tenggara timur': [-10.18, 123.6],
  'kalimantan barat': [-0.03, 109.33],
  'kalimantan tengah': [-2.21, 113.92],
  'kalimantan selatan': [-3.32, 114.59],
  'kalimantan timur': [-0.5, 117.15],
  'kalimantan utara': [2.84, 117.37],
  'sulawesi utara': [1.47, 124.84],
  'gorontalo': [0.54, 123.06],
  'sulawesi tengah': [-0.9, 119.87],
  'sulawesi barat': [-2.68, 118.89],
  'sulawesi selatan': [-5.15, 119.43],
  'sulawesi tenggara': [-3.97, 122.51],
  'maluku': [-3.69, 128.18],
  'maluku utara': [0.79, 127.38],
  'papua': [-2.53, 140.72],
  'papua barat': [-0.86, 134.06],
  'papua barat daya': [-0.88, 131.25],
  'papua tengah': [-3.37, 135.5],
  'papua pegunungan': [-4.09, 138.95],
  'papua selatan': [-8.49, 140.4],
};

// Keys are lowercase. "kabupaten x" entries are kept separate from the city "x"
// when the two are in clearly different places.
export const CITY_COORDS = {
  // Jakarta
  'jakarta pusat': [-6.186, 106.834],
  'jakarta selatan': [-6.261, 106.81],
  'jakarta timur': [-6.225, 106.9],
  'jakarta utara': [-6.138, 106.863],
  'jakarta barat': [-6.168, 106.759],
  'kepulauan seribu': [-5.79, 106.5],
  // Jawa Barat
  'bandung': [-6.917, 107.619],
  'kabupaten bandung': [-7.02, 107.53],
  'kabupaten bandung barat': [-6.84, 107.49],
  'bogor': [-6.595, 106.816],
  'kabupaten bogor': [-6.48, 106.83],
  'sentul': [-6.56, 106.86],
  'depok': [-6.402, 106.794],
  'bekasi': [-6.238, 106.975],
  'kabupaten bekasi': [-6.26, 107.15],
  'karawang': [-6.3, 107.3],
  'purwakarta': [-6.556, 107.443],
  'plered': [-6.64, 107.38],
  'subang': [-6.571, 107.759],
  'sumedang': [-6.858, 107.92],
  'majalengka': [-6.836, 108.227],
  'cirebon': [-6.71, 108.55],
  'indramayu': [-6.33, 108.32],
  'kuningan': [-6.98, 108.48],
  'tasikmalaya': [-7.33, 108.22],
  'garut': [-7.21, 107.9],
  'sukabumi': [-6.92, 106.93],
  'cianjur': [-6.82, 107.14],
  'cimahi': [-6.87, 107.54],
  'jatiwangi': [-6.73, 108.26],
  // Banten
  'tangerang': [-6.178, 106.63],
  'kabupaten tangerang': [-6.26, 106.47],
  'tangerang selatan': [-6.29, 106.72],
  'serang': [-6.12, 106.15],
  'kabupaten serang': [-6.14, 106.03],
  'cilegon': [-6.0, 106.05],
  'lebak': [-6.36, 106.25],
  'pandeglang': [-6.31, 106.1],
  // Jawa Tengah & DIY
  'semarang': [-6.99, 110.42],
  'surakarta': [-7.57, 110.82],
  'solo': [-7.57, 110.82],
  'magelang': [-7.47, 110.22],
  'brebes': [-6.872, 109.041],
  'tegal': [-6.87, 109.14],
  'pekalongan': [-6.89, 109.67],
  'batang': [-6.906, 109.73],
  'kudus': [-6.8, 110.84],
  'purwokerto': [-7.42, 109.23],
  'banyumas': [-7.51, 109.29],
  'cilacap': [-7.73, 109.0],
  'yogyakarta': [-7.797, 110.37],
  'sleman': [-7.72, 110.36],
  'bantul': [-7.89, 110.33],
  // Jawa Timur
  'surabaya': [-7.257, 112.752],
  'malang': [-7.966, 112.633],
  'kabupaten malang': [-8.16, 112.57],
  'batu': [-7.87, 112.528],
  'blitar': [-8.098, 112.168],
  'kabupaten blitar': [-8.13, 112.22],
  'kediri': [-7.82, 112.01],
  'madiun': [-7.63, 111.52],
  'sidoarjo': [-7.45, 112.72],
  'gresik': [-7.16, 112.65],
  'pasuruan': [-7.64, 112.9],
  'probolinggo': [-7.75, 113.22],
  'jember': [-8.17, 113.7],
  'banyuwangi': [-8.22, 114.37],
  'tulungagung': [-8.07, 111.9],
  'trenggalek': [-8.05, 111.71],
  'jombang': [-7.55, 112.23],
  'mojokerto': [-7.47, 112.43],
  'ponorogo': [-7.87, 111.46],
  'bangkalan': [-7.045, 112.737],
  'lamongan': [-7.12, 112.42],
  'tuban': [-6.9, 112.05],
  'bojonegoro': [-7.15, 111.88],
  // Bali & Nusa Tenggara
  'denpasar': [-8.67, 115.212],
  'badung': [-8.58, 115.18],
  'gianyar': [-8.54, 115.33],
  'mataram': [-8.583, 116.116],
  'lombok': [-8.65, 116.32],
  'kupang': [-10.18, 123.6],
  'labuan bajo': [-8.49, 119.88],
  // Sumatera
  'medan': [3.59, 98.67],
  'tomok': [2.65, 98.85],
  'porsea': [2.45, 99.15],
  'balige': [2.333, 99.067],
  'adiankoting': [2.13, 98.94],
  'lintong nihuta': [2.26, 98.85],
  'tapanuli utara': [2.02, 98.97],
  'tapanuli tengah': [1.85, 98.75],
  'tapanuli selatan': [1.51, 99.27],
  'sibolga': [1.74, 98.78],
  'toba': [2.35, 99.1],
  'samosir': [2.6, 98.7],
  'banda aceh': [5.55, 95.32],
  'padang': [-0.95, 100.35],
  'pekanbaru': [0.51, 101.45],
  'batam': [1.13, 104.05],
  'tanjung pinang': [0.92, 104.45],
  'jambi': [-1.61, 103.61],
  'palembang': [-2.99, 104.76],
  'pangkal pinang': [-2.13, 106.11],
  'bengkulu': [-3.8, 102.27],
  'bandar lampung': [-5.43, 105.26],
  // Kalimantan
  'pontianak': [-0.026, 109.342],
  'singkawang': [0.906, 108.985],
  'balikpapan': [-1.237, 116.852],
  'samarinda': [-0.5, 117.15],
  'ibu kota nusantara': [-0.97, 116.7],
  'ikn': [-0.97, 116.7],
  'banjarmasin': [-3.32, 114.59],
  'banjarbaru': [-3.44, 114.83],
  'palangka raya': [-2.21, 113.92],
  'palangkaraya': [-2.21, 113.92],
  'tarakan': [3.3, 117.63],
  // Sulawesi
  'manado': [1.474, 124.842],
  'minahasa': [1.3, 124.91],
  'tomohon': [1.325, 124.838],
  'bitung': [1.44, 125.19],
  'kep siau tagulandang biaro': [2.7, 125.4],
  'kepulauan siau tagulandang biaro': [2.7, 125.4],
  'makassar': [-5.15, 119.43],
  'kendari': [-3.97, 122.51],
  'palu': [-0.9, 119.87],
  'gorontalo': [0.54, 123.06],
  'mamuju': [-2.68, 118.89],
  // Maluku & Papua
  'ambon': [-3.69, 128.18],
  'ternate': [0.79, 127.38],
  'sorong': [-0.876, 131.255],
  'jayapura': [-2.533, 140.718],
  'manokwari': [-0.86, 134.06],
  'merauke': [-8.49, 140.4],
  'nabire': [-3.37, 135.5],
  'wamena': [-4.09, 138.95],
  'timika': [-4.55, 136.89],
};

const PREFIX = /^(kota|kabupaten|kab\.?|kec\.?|kecamatan)\s+/;

const lookupCity = (name) => {
  if (!name) return null;
  const key = name.toLowerCase().replace(/\s+/g, ' ').trim();
  if (CITY_COORDS[key]) return CITY_COORDS[key];
  const stripped = key.replace(PREFIX, '');
  if (CITY_COORDS[stripped]) return CITY_COORDS[stripped];
  if (PROVINCE_COORDS[stripped]) return PROVINCE_COORDS[stripped];
  // tolerate small typos/truncation, e.g. "Kabupaten Tangeran"
  if (stripped.length >= 5) {
    const hit = Object.keys(CITY_COORDS).find(k => k.startsWith(stripped) || stripped.startsWith(k));
    if (hit) return CITY_COORDS[hit];
  }
  return null;
};

// Returns { coords, label, precise } or null when the location can't be placed.
export const resolveLocation = (kota, provinsi) => {
  const cityCoords = lookupCity(kota);
  if (cityCoords) return { coords: cityCoords, label: kota, precise: true };
  const prov = (provinsi || '').toLowerCase().trim();
  if (PROVINCE_COORDS[prov]) return { coords: PROVINCE_COORDS[prov], label: provinsi, precise: false };
  return null;
};
