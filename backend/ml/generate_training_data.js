/**
 * Generates synthetic training data for the medical cost prediction model.
 * Uses the same transparent pricing engine that powers /estimate, then adds
 * realistic ±7% noise so the ML model learns a smooth approximation.
 *
 * Output: ml/training_data.csv
 */
const fs = require('fs');
const path = require('path');
const pricing = require('../src/services/pricingService');
const { TREATMENTS, CITIES, HOSPITALS, ROOM_CATEGORIES } = require('../src/data/navigatorData');

const FEATURES = [
  'base_cost', 'price_index', 'cost_index', 'price_x_city', 'room_rate', 'stay_days', 'icu_days',
  'room_total_base', 'icu_total_base', 'diag_base', 'medicines_base', 'followups', 'consults', 'age', 'comorbidities',
];

function randInt(n) { return Math.floor(Math.random() * n); }
function gauss() {
  // Box-Muller
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const N = 6000;
const rows = [['target', ...FEATURES].join(',')];

for (let i = 0; i < N; i += 1) {
  const t = TREATMENTS[randInt(TREATMENTS.length)];
  const useHospital = Math.random() < 0.55;
  const h = useHospital ? HOSPITALS[randInt(HOSPITALS.length)] : null;
  const city = h ? null : CITIES[randInt(CITIES.length)];
  const category = ['govt', 'trust', 'private', 'premium'][randInt(4)];
  const room = ROOM_CATEGORIES[randInt(ROOM_CATEGORIES.length)];
  const age = 18 + randInt(63);
  const comorbidities = randInt(4);

  const input = h
    ? { treatmentId: t.id, hospitalId: h.id, roomCategory: room.id, age, comorbidities }
    : { treatmentId: t.id, cityId: city.id, hospitalCategory: category, roomCategory: room.id, age, comorbidities };

  const est = pricing.estimate(input);
  const { featureMap } = pricing.buildFeatures(input);
  const noise = Math.max(-0.15, Math.min(0.15, gauss() * 0.06));
  const target = Math.round(est.range.mid * (1 + noise));

  rows.push([target, ...FEATURES.map((f) => featureMap[f])].join(','));
}

const outDir = path.join(__dirname);
fs.writeFileSync(path.join(outDir, 'training_data.csv'), rows.join('\n'));
console.log(`Wrote ${N} synthetic samples -> ${path.join(outDir, 'training_data.csv')}`);
