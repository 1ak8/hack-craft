const fs = require('fs');
const path = require('path');
const {
  CITIES, TREATMENTS, TESTS, ROOM_CATEGORIES, HOSPITAL_CATEGORIES, HOSPITALS, DOCTORS,
  DATA_SOURCES, DATASET_META, cityById, treatmentById, testById, hospitalById, roomById, categoryById,
} = require('../data/navigatorData');

/* ----------------------------- geo helpers ----------------------------- */
function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)) * 10) / 10;
}

/* --------------------------- override helpers -------------------------- */
function applyOverride(h, ov) {
  if (!ov) return h;
  return {
    ...h,
    priceIndex: typeof ov.priceIndex === 'number' ? ov.priceIndex : h.priceIndex,
    emergency: typeof ov.emergency === 'boolean' ? ov.emergency : h.emergency,
    flagged: !!ov.flagged,
    flagReason: ov.flagReason || '',
    verified: typeof ov.verified === 'boolean' ? ov.verified : h.verified,
    overrideUpdatedAt: ov.updatedAt,
  };
}

function effectiveHospital(h, overrides = {}) {
  return applyOverride(h, overrides[h.id]);
}

/* ------------------------------- estimate ------------------------------ */
function roundTo(n, step = 10) { return Math.round(n / step) * step; }

/**
 * Core transparent pricing engine (used by /estimate, /compare, ML training & analytics).
 */
function estimate(input, overrides = {}) {
  const {
    treatmentId, hospitalId, cityId, hospitalCategory,
    roomCategory = 'general', age = 35, comorbidities = 0,
  } = input || {};

  const treatment = treatmentById[treatmentId];
  if (!treatment) { const e = new Error('Unknown treatmentId'); e.status = 400; throw e; }

  let hospital = hospitalId ? hospitalById[hospitalId] : null;
  if (hospital) hospital = effectiveHospital(hospital, overrides);

  let category;
  let city;
  let priceIndex;
  let facility = null;

  if (hospital) {
    category = categoryById[hospital.category];
    city = cityById[hospital.cityId];
    priceIndex = hospital.priceIndex;
    facility = {
      id: hospital.id, name: hospital.name, category: hospital.category, categoryName: category?.name || hospital.category,
      city: hospital.city, state: hospital.state, rating: hospital.rating, accreditation: hospital.accreditation,
      schemes: hospital.schemes, flagged: !!hospital.flagged, priceIndex,
    };
  } else {
    category = categoryById[hospitalCategory || 'private'];
    city = cityById[cityId] || cityById.sitapur;
    if (!category) { const e = new Error('Unknown hospitalCategory'); e.status = 400; throw e; }
    priceIndex = category.priceIndex;
  }

  const room = roomById[roomCategory] || roomById.general;
  const cityFactor = city.costIndex;
  const factor = priceIndex * cityFactor;

  const stayDays = treatment.stayDays;
  const icuDays = treatment.icuDays;

  // 1. Consultation
  const consultFee = Math.max(100, roundTo(650 * factor, 10));
  const consultTotal = consultFee * treatment.consults;

  // 2. Diagnostics
  const diagnostics = treatment.diagnostics.map((id) => {
    const t = testById[id];
    return { id: t.id, name: t.name, amount: Math.max(50, roundTo(t.base * factor, 10)) };
  });
  const diagTotal = diagnostics.reduce((s, d) => s + d.amount, 0);

  // 3. Procedure / surgery / package
  const procedureTotal = Math.max(500, roundTo(treatment.baseCost * factor, 50));

  // 4. Room / stay
  const roomRate = Math.max(0, roundTo(room.baseRate * factor, 10));
  const roomTotal = roomRate * stayDays;
  const icuRate = Math.max(0, roundTo(roomById.icu.baseRate * factor, 10));
  const icuTotal = icuRate * icuDays;

  // 5. Medicines & consumables
  const medicinesTotal = roundTo(treatment.medicines * factor, 10);

  // 6. Follow-ups
  const followUpTotal = consultFee * treatment.followUps;

  // 7. Attendant / transport / contingency buffer
  const attendant = stayDays > 0 ? roundTo(700 * stayDays * (0.8 + 0.2 * cityFactor), 10) : 0;

  // Age / comorbidity risk loading (applies to procedure + stay components only)
  const riskLoadingRate = Math.min(0.18, Math.max(0, (age - 55) * 0.003) + Math.min(4, comorbidities) * 0.025);
  const riskLoading = roundTo((procedureTotal + roomTotal + icuTotal) * riskLoadingRate, 10);

  const subtotal = consultTotal + diagTotal + procedureTotal + roomTotal + icuTotal + medicinesTotal + followUpTotal + attendant + riskLoading;
  const contingency = roundTo(subtotal * 0.04, 10);
  const mid = subtotal + contingency;

  // Confidence: more observed data points + known facility => tighter band
  let score = 0.7;
  if (treatment.sampleSize >= 25) score += 0.1; else if (treatment.sampleSize >= 15) score += 0.07; else score += 0.04;
  score += hospital ? 0.06 : 0.03;
  score += city.tier === 2 ? 0.04 : 0.02;
  score += category.id === 'govt' ? 0.02 : 0.03;
  score = Math.min(0.93, Math.round(score * 100) / 100);

  const spread = 0.1 + (1 - score) * 0.55; // ~0.14 – 0.26
  const low = roundTo(mid * (1 - spread), 50);
  const high = roundTo(mid * (1 + spread), 50);

  const items = [];
  items.push({ category: 'Consultation', label: `${treatment.specialty} consultation × ${treatment.consults}`, amount: consultTotal, detail: `₹${consultFee.toLocaleString('en-IN')} per visit` });
  for (const d of diagnostics) items.push({ category: 'Diagnostics', label: d.name, amount: d.amount, detail: 'Pre-procedure / baseline test' });
  items.push({ category: 'Procedure', label: treatment.name, amount: procedureTotal, detail: treatment.kind === 'inpatient' ? 'Surgeon fee, OT, consumables & implants (as applicable)' : 'Package / professional fee' });
  if (roomTotal > 0) items.push({ category: 'Room & Stay', label: `${room.name} × ${stayDays} day${stayDays > 1 ? 's' : ''}`, amount: roomTotal, detail: `₹${roomRate.toLocaleString('en-IN')} per day` });
  if (icuTotal > 0) items.push({ category: 'Room & Stay', label: `ICU / HDU × ${icuDays} day${icuDays > 1 ? 's' : ''}`, amount: icuTotal, detail: `₹${icuRate.toLocaleString('en-IN')} per day` });
  if (medicinesTotal > 0) items.push({ category: 'Medicines & Consumables', label: 'Medicines, disposables & pharmacy', amount: medicinesTotal, detail: 'Estimated for the treatment episode' });
  if (followUpTotal > 0) items.push({ category: 'Follow-up', label: `Follow-up consultations × ${treatment.followUps}`, amount: followUpTotal, detail: 'Post-treatment review visits' });
  if (attendant > 0) items.push({ category: 'Other', label: 'Attendant food, local transport & misc.', amount: attendant, detail: `${stayDays} day(s) of admission` });
  if (riskLoading > 0) items.push({ category: 'Other', label: 'Age / co-morbidity risk loading', amount: riskLoading, detail: 'Higher monitoring or extended care likelihood' });
  items.push({ category: 'Other', label: 'Contingency buffer (4%)', amount: contingency, detail: 'For minor variations in consumables / stay' });

  const groupTotals = {};
  for (const it of items) groupTotals[it.category] = (groupTotals[it.category] || 0) + it.amount;

  const confidenceLevel = score >= 0.86 ? 'high' : score >= 0.79 ? 'medium' : 'moderate';
  const confidenceBasis = [
    `${treatment.sampleSize} reference price points for this treatment in the synthetic dataset`,
    hospital ? `Facility-level price index applied (${priceIndex.toFixed(2)}×)` : `Category price index applied (${category.name}, ${priceIndex.toFixed(2)}×)`,
    `City cost index ${city.name} (${cityFactor.toFixed(2)}×)`,
    `${treatment.diagnostics.length} diagnostic test(s) and ${treatment.stayDays} day(s) stay estimated`,
  ];

  const additionalExpenses = [
    { label: 'Complications / extended stay', note: 'Not included — keep a 10–15% buffer over the high estimate', est: roundTo(high * 0.1, 100) },
    { label: 'Medicines after discharge', note: 'Usually 1–4 weeks of medication is not part of the package', est: roundTo(medicinesTotal * 0.4, 100) },
    { label: 'Repeat tests / follow-up diagnostics', note: 'If advised during recovery', est: roundTo(diagTotal * 0.25, 100) },
    { label: 'Attendant & travel', note: stayDays > 0 ? 'Food, stay and transport for one attendant' : 'Local travel to facility', est: attendant || 600 },
  ];

  return {
    input: {
      treatmentId, treatmentName: treatment.name, group: treatment.group, specialty: treatment.specialty,
      hospitalId: hospital?.id || null, cityId: city.id, city: city.name, state: city.state,
      hospitalCategory: category.id, hospitalCategoryName: category.name, roomCategory: room.id, roomName: room.name,
      age, comorbidities,
    },
    facility,
    items,
    groupTotals,
    range: { low, mid, high, currency: 'INR' },
    confidence: { score, level: confidenceLevel, basis: confidenceBasis },
    additionalExpenses,
    sources: DATA_SOURCES,
    disclaimer: DATASET_META.disclaimer,
    indicative: true,
    generatedAt: new Date().toISOString(),
  };
}

/* -------------------------------- compare ------------------------------ */
function normalize(v, min, max, invert = false) {
  if (max === min) return 0.5;
  const x = (v - min) / (max - min);
  return invert ? 1 - x : x;
}

function compare(input, overrides = {}) {
  const { treatmentId, hospitalIds = [], roomCategory = 'general', age = 35, comorbidities = 0, weights = {}, origin = null } = input || {};
  const treatment = treatmentById[treatmentId];
  if (!treatment) { const e = new Error('Unknown treatmentId'); e.status = 400; throw e; }
  const ids = (hospitalIds || []).filter((id) => hospitalById[id]).slice(0, 6);
  if (ids.length < 1) { const e = new Error('Select at least one hospital to compare'); e.status = 400; throw e; }

  const w = {
    cost: Number(weights.cost ?? 35),
    quality: Number(weights.quality ?? 30),
    distance: Number(weights.distance ?? 20),
    speed: Number(weights.speed ?? 15),
  };
  const wSum = w.cost + w.quality + w.distance + w.speed || 1;

  const rows = ids.map((id) => {
    const h = effectiveHospital(hospitalById[id], overrides);
    const est = estimate({ treatmentId, hospitalId: id, roomCategory, age, comorbidities }, overrides);
    const distanceKm = origin ? haversineKm(origin.lat, origin.lng, h.lat, h.lng) : null;
    return {
      hospital: {
        id: h.id, name: h.name, category: h.category, categoryName: categoryById[h.category]?.name,
        city: h.city, state: h.state, lat: h.lat, lng: h.lng, phone: h.phone, address: h.address,
        rating: h.rating, reviews: h.reviews, accreditation: h.accreditation, schemes: h.schemes,
        specialties: h.specialties, services: h.services, emergency: h.emergency, waitMinutes: h.waitMinutes,
        beds: h.beds, icuBeds: h.icuBeds, priceIndex: h.priceIndex, flagged: !!h.flagged, flagReason: h.flagReason || '',
        timings: h.timings,
      },
      estimate: est.range,
      confidence: est.confidence,
      groupTotals: est.groupTotals,
      distanceKm,
    };
  });

  const costs = rows.map((r) => r.estimate.mid);
  const dists = rows.map((r) => r.distanceKm ?? 0);
  const waits = rows.map((r) => r.hospital.waitMinutes);
  const minCost = Math.min(...costs), maxCost = Math.max(...costs);
  const minDist = Math.min(...dists), maxDist = Math.max(...dists);
  const minWait = Math.min(...waits), maxWait = Math.max(...waits);

  const scored = rows.map((r) => {
    const sCost = normalize(r.estimate.mid, minCost, maxCost, true);
    const sQuality = r.hospital.rating / 5;
    const sDist = r.distanceKm == null ? 0.5 : normalize(r.distanceKm, minDist, maxDist, true);
    const sSpeed = normalize(r.hospital.waitMinutes, minWait, maxWait, true);
    const raw = (sCost * w.cost + sQuality * w.quality + sDist * w.distance + sSpeed * w.speed) / wSum;
    const score = Math.round(raw * 1000) / 10; // 0–100

    const reasons = [];
    if (r.estimate.mid === minCost) reasons.push(`Lowest estimated cost among the selected hospitals (₹${minCost.toLocaleString('en-IN')})`);
    if (r.hospital.rating >= 4.4) reasons.push(`High patient rating (${r.hospital.rating}★ from ${r.hospital.reviews} reviews)`);
    else if (r.hospital.rating >= 4.2) reasons.push(`Good patient rating (${r.hospital.rating}★)`);
    if (r.distanceKm != null && r.distanceKm === minDist) reasons.push(`Closest to your location (${r.distanceKm} km)`);
    if (r.hospital.waitMinutes === minWait) reasons.push(`Shortest average wait time (~${minWait} min)`);
    if (r.hospital.accreditation && r.hospital.accreditation !== '—') reasons.push(`${r.hospital.accreditation} accredited`);
    if (r.hospital.emergency) reasons.push('24×7 emergency support available');
    if ((r.hospital.schemes || []).some((s) => /PM-JAY|Ayushman/i.test(s))) reasons.push('Ayushman Bharat PM-JAY empanelled — scheme cover may apply');
    if (r.hospital.flagged) reasons.push(`⚠ Flagged by admin: ${r.hospital.flagReason || 'under review'}`);
    if (!reasons.length) reasons.push(`Balanced choice on cost, quality and proximity for ${treatment.name}`);

    const tradeoffs = [];
    if (r.estimate.mid > minCost) tradeoffs.push(`₹${(r.estimate.mid - minCost).toLocaleString('en-IN')} costlier than the cheapest option`);
    if (r.distanceKm != null && r.distanceKm > minDist) tradeoffs.push(`${(r.distanceKm - minDist).toFixed(1)} km farther than the nearest option`);
    if (r.hospital.rating < Math.max(...rows.map((x) => x.hospital.rating))) tradeoffs.push('Lower patient rating than the top-rated option');

    return {
      ...r,
      score,
      breakdown: {
        cost: Math.round(sCost * 100), quality: Math.round(sQuality * 100),
        distance: Math.round(sDist * 100), speed: Math.round(sSpeed * 100),
      },
      reasons,
      tradeoffs,
    };
  }).sort((a, b) => b.score - a.score);

  const recommended = scored[0];
  const cheapest = [...scored].sort((a, b) => a.estimate.mid - b.estimate.mid)[0];
  const bestRated = [...scored].sort((a, b) => b.hospital.rating - a.hospital.rating)[0];

  const summary = `${recommended.hospital.name} is recommended for ${treatment.name} with a match score of ${recommended.score}/100, based on your priorities (${Object.entries(w).map(([k, v]) => `${k} ${Math.round((v / wSum) * 100)}%`).join(', ')}). Estimated cost ₹${recommended.estimate.low.toLocaleString('en-IN')}–₹${recommended.estimate.high.toLocaleString('en-IN')} (indicative).` +
    (cheapest.hospital.id !== recommended.hospital.id ? ` Cheapest option: ${cheapest.hospital.name} (~₹${cheapest.estimate.mid.toLocaleString('en-IN')}).` : '');

  return {
    treatment: { id: treatment.id, name: treatment.name, group: treatment.group, specialty: treatment.specialty, kind: treatment.kind },
    weights: w,
    weightsNormalized: Object.fromEntries(Object.entries(w).map(([k, v]) => [k, Math.round((v / wSum) * 100)])),
    rows: scored,
    recommendedHospitalId: recommended.hospital.id,
    cheapestHospitalId: cheapest.hospital.id,
    bestRatedHospitalId: bestRated.hospital.id,
    summary,
    sources: DATA_SOURCES,
    disclaimer: DATASET_META.disclaimer,
    indicative: true,
  };
}

/* ------------------------------ ML predict ----------------------------- */
const MODEL_PATH = path.join(__dirname, '..', 'data', 'costModel.json');
let cachedModel = null;

function loadModel() {
  if (cachedModel) return cachedModel;
  if (!fs.existsSync(MODEL_PATH)) return null;
  cachedModel = JSON.parse(fs.readFileSync(MODEL_PATH, 'utf8'));
  return cachedModel;
}

function buildFeatures(input, overrides = {}) {
  const treatment = treatmentById[input.treatmentId];
  if (!treatment) { const e = new Error('Unknown treatmentId'); e.status = 400; throw e; }
  const hospital = input.hospitalId ? effectiveHospital(hospitalById[input.hospitalId], overrides) : null;
  const city = hospital ? cityById[hospital.cityId] : (cityById[input.cityId] || cityById.sitapur);
  const cat = hospital ? categoryById[hospital.category] : (categoryById[input.hospitalCategory || 'private'] || categoryById.private);
  const room = roomById[input.roomCategory || 'general'] || roomById.general;
  const priceIndex = hospital ? hospital.priceIndex : cat.priceIndex;
  const costIndex = city.costIndex;
  const diagBase = treatment.diagnostics.reduce((s, id) => s + (testById[id]?.base || 0), 0);

  return {
    treatment,
    hospital,
    city,
    category: cat,
    room,
    featureMap: {
      base_cost: treatment.baseCost,
      price_index: priceIndex,
      cost_index: costIndex,
      price_x_city: priceIndex * costIndex,
      room_rate: room.baseRate,
      stay_days: treatment.stayDays,
      icu_days: treatment.icuDays,
      room_total_base: room.baseRate * treatment.stayDays,
      icu_total_base: roomById.icu.baseRate * treatment.icuDays,
      diag_base: diagBase,
      medicines_base: treatment.medicines,
      followups: treatment.followUps,
      consults: treatment.consults,
      age: Number(input.age ?? 35),
      comorbidities: Number(input.comorbidities ?? 0),
    },
  };
}

function predict(input, overrides = {}) {
  const model = loadModel();
  if (!model) { const e = new Error('Cost prediction model not trained yet'); e.status = 503; throw e; }
  const { treatment, hospital, city, category, room, featureMap } = buildFeatures(input, overrides);
  const x = model.featureNames.map((f) => Number(featureMap[f] ?? 0));
  let y;
  if (Array.isArray(model.trees)) {
    // Gradient Boosting tree ensemble
    y = model.init;
    for (const tree of model.trees) {
      let node = 0;
      while (tree.l[node] !== -1) {
        node = x[tree.f[node]] <= tree.t[node] ? tree.l[node] : tree.r[node];
      }
      y += model.learningRate * tree.v[node];
    }
  } else {
    y = model.intercept;
    for (let i = 0; i < x.length; i += 1) y += x[i] * model.coefficients[i];
  }
  const predicted = Math.max(100, Math.round(y / 10) * 10);
  const band = Math.max(0.05, (model.metrics?.mape || 8) / 100);
  const low = Math.round((predicted * (1 - band)) / 50) * 50;
  const high = Math.round((predicted * (1 + band)) / 50) * 50;

  const factors = [
    { label: 'Treatment base complexity', value: `${treatment.name} — base ₹${treatment.baseCost.toLocaleString('en-IN')}`, impact: 'high' },
    { label: 'Facility price index', value: `${hospital ? hospital.name : category.name} (${(hospital ? hospital.priceIndex : category.priceIndex).toFixed(2)}×)`, impact: 'high' },
    { label: 'City cost index', value: `${city.name} (${city.costIndex.toFixed(2)}×)`, impact: 'medium' },
    { label: 'Room category', value: room.name, impact: treatment.stayDays > 0 ? 'medium' : 'low' },
    { label: 'Stay duration', value: `${treatment.stayDays} ward day(s), ${treatment.icuDays} ICU day(s)`, impact: 'medium' },
    { label: 'Age / co-morbidities', value: `${featureMap.age} yrs, ${featureMap.comorbidities} co-morbidity(ies)`, impact: 'low' },
  ];

  return {
    prediction: { low, mid: predicted, high, currency: 'INR' },
    factors,
    model: {
      algorithm: model.algorithm,
      trainedOn: model.trainedOn,
      samples: model.metrics?.n_samples,
      r2: model.metrics?.r2,
      mae: model.metrics?.mae,
      mape: model.metrics?.mape,
      trainedAt: model.trainedAt,
      features: model.featureNames,
    },
    treatment: { id: treatment.id, name: treatment.name },
    facility: hospital ? { id: hospital.id, name: hospital.name } : { categoryName: category.name },
    disclaimer: DATASET_META.disclaimer,
    indicative: true,
  };
}

/* ------------------------------ discovery ------------------------------ */
function listHospitals(query = {}, overrides = {}) {
  const { q, cityId, specialty, category, emergency, service, scheme, maxDistanceKm, lat, lng, sort = 'recommended', treatmentId } = query;
  const origin = lat != null && lng != null ? { lat: Number(lat), lng: Number(lng) } : null;

  let rows = HOSPITALS.map((h) => {
    const eff = effectiveHospital(h, overrides);
    const distanceKm = origin ? haversineKm(origin.lat, origin.lng, eff.lat, eff.lng) : null;
    return {
      id: eff.id, name: eff.name, category: eff.category, categoryName: categoryById[eff.category]?.name,
      cityId: eff.cityId, city: eff.city, state: eff.state, lat: eff.lat, lng: eff.lng,
      address: eff.address, phone: eff.phone, specialties: eff.specialties, services: eff.services,
      beds: eff.beds, icuBeds: eff.icuBeds, emergency: eff.emergency, rating: eff.rating, reviews: eff.reviews,
      waitMinutes: eff.waitMinutes, priceIndex: eff.priceIndex, accreditation: eff.accreditation,
      schemes: eff.schemes, verified: eff.verified, flagged: !!eff.flagged, flagReason: eff.flagReason || '',
      timings: eff.timings, distanceKm,
      doctorCount: eff.doctors.length,
    };
  });

  if (q) {
    const needle = String(q).toLowerCase();
    rows = rows.filter((h) => `${h.name} ${h.city} ${h.state} ${h.address} ${h.specialties.join(' ')} ${h.services.join(' ')}`.toLowerCase().includes(needle));
  }
  if (cityId) rows = rows.filter((h) => h.cityId === cityId);
  if (specialty) rows = rows.filter((h) => h.specialties.some((s) => s.toLowerCase() === String(specialty).toLowerCase()));
  if (category) rows = rows.filter((h) => h.category === category);
  if (emergency === 'true' || emergency === true) rows = rows.filter((h) => h.emergency);
  if (service) rows = rows.filter((h) => h.services.some((s) => s.toLowerCase().includes(String(service).toLowerCase())));
  if (scheme) rows = rows.filter((h) => h.schemes.some((s) => s.toLowerCase().includes(String(scheme).toLowerCase())));
  if (maxDistanceKm != null && origin) rows = rows.filter((h) => h.distanceKm <= Number(maxDistanceKm));

  if (treatmentId && treatmentById[treatmentId]) {
    rows = rows.map((h) => {
      const est = estimate({ treatmentId, hospitalId: h.id, roomCategory: query.roomCategory || 'general' }, overrides);
      return { ...h, estimate: est.range };
    });
  }

  const sorters = {
    recommended: (a, b) => (b.rating * 20 - b.waitMinutes * 0.1 + (b.emergency ? 5 : 0)) - (a.rating * 20 - a.waitMinutes * 0.1 + (a.emergency ? 5 : 0)),
    rating: (a, b) => b.rating - a.rating,
    cost_low: (a, b) => a.priceIndex - b.priceIndex,
    cost_high: (a, b) => b.priceIndex - a.priceIndex,
    distance: (a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999),
    wait: (a, b) => a.waitMinutes - b.waitMinutes,
  };
  rows.sort(sorters[sort] || sorters.recommended);

  return rows;
}

function listDoctors(query = {}, overrides = {}) {
  const { q, cityId, specialty, hospitalId, category, lat, lng } = query;
  const origin = lat != null && lng != null ? { lat: Number(lat), lng: Number(lng) } : null;
  let rows = DOCTORS.map((d) => {
    const h = effectiveHospital(hospitalById[d.hospitalId], overrides);
    return {
      ...d,
      hospitalCategory: h.category,
      hospitalCategoryName: categoryById[h.category]?.name,
      hospitalRating: h.rating,
      hospitalPriceIndex: h.priceIndex,
      hospitalFlagged: !!h.flagged,
      distanceKm: origin ? haversineKm(origin.lat, origin.lng, h.lat, h.lng) : null,
    };
  });
  if (q) {
    const needle = String(q).toLowerCase();
    rows = rows.filter((d) => `${d.name} ${d.specialty} ${d.hospitalName} ${d.city} ${d.qualification}`.toLowerCase().includes(needle));
  }
  if (cityId) rows = rows.filter((d) => d.cityId === cityId);
  if (specialty) rows = rows.filter((d) => d.specialty.toLowerCase() === String(specialty).toLowerCase());
  if (hospitalId) rows = rows.filter((d) => d.hospitalId === hospitalId);
  if (category) rows = rows.filter((d) => d.hospitalCategory === category);
  rows.sort((a, b) => b.rating - a.rating || a.fee - b.fee);
  return rows;
}

function mergeDoctorOverrides(doctors, ovs = {}) {
  return doctors.map((d) => {
    const o = ovs[d.id];
    if (!o) return d;
    return {
      ...d,
      fee: typeof o.fee === 'number' ? o.fee : d.fee,
      days: o.days || d.days,
      slots: Array.isArray(o.slots) && o.slots.length ? o.slots : d.slots,
      bio: o.bio || d.bio || '',
      teleconsult: typeof o.teleconsult === 'boolean' ? o.teleconsult : true,
    };
  });
}

function emergencyFacilities({ lat, lng, cityId, limit = 8 } = {}, overrides = {}) {
  let rows;
  if (lat != null && lng != null) {
    rows = HOSPITALS.map((h) => effectiveHospital(h, overrides))
      .filter((h) => h.emergency)
      .map((h) => ({
        id: h.id, name: h.name, category: h.category, categoryName: categoryById[h.category]?.name,
        city: h.city, state: h.state, address: h.address, phone: h.phone, lat: h.lat, lng: h.lng,
        emergency: h.emergency, beds: h.beds, icuBeds: h.icuBeds, rating: h.rating, timings: h.timings,
        services: h.services.filter((s) => /Emergency|ICU|Trauma|Blood Bank|Ambulance/i.test(s)),
        distanceKm: haversineKm(Number(lat), Number(lng), h.lat, h.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit);
  } else {
    const cid = cityId || 'sitapur';
    rows = HOSPITALS.filter((h) => h.cityId === cid && h.emergency).map((h) => {
      const eff = effectiveHospital(h, overrides);
      return {
        id: eff.id, name: eff.name, category: eff.category, categoryName: categoryById[eff.category]?.name,
        city: eff.city, state: eff.state, address: eff.address, phone: eff.phone, lat: eff.lat, lng: eff.lng,
        emergency: eff.emergency, beds: eff.beds, icuBeds: eff.icuBeds, rating: eff.rating, timings: eff.timings,
        services: eff.services.filter((s) => /Emergency|ICU|Trauma|Blood Bank|Ambulance/i.test(s)),
        distanceKm: null,
      };
    }).sort((a, b) => b.rating - a.rating).slice(0, limit);
  }
  return rows;
}

function meta() {
  return {
    cities: CITIES,
    treatments: TREATMENTS.map(({ id, name, group, specialty, baseCost, stayDays, kind, diagnostics, sampleSize }) => ({ id, name, group, specialty, baseCost, stayDays, kind, diagnostics, sampleSize })),
    treatmentGroups: Array.from(new Set(TREATMENTS.map((t) => t.group))),
    tests: TESTS,
    roomCategories: ROOM_CATEGORIES,
    hospitalCategories: HOSPITAL_CATEGORIES,
    specialties: Array.from(new Set([...HOSPITALS.flatMap((h) => h.specialties), ...DOCTORS.map((d) => d.specialty)])).sort(),
    services: Array.from(new Set(HOSPITALS.flatMap((h) => h.services))).sort(),
    schemes: Array.from(new Set(HOSPITALS.flatMap((h) => h.schemes))).sort(),
    stats: {
      hospitals: HOSPITALS.length, doctors: DOCTORS.length, treatments: TREATMENTS.length,
      tests: TESTS.length, cities: CITIES.length, states: new Set(CITIES.map((c) => c.state)).size,
    },
    sources: DATA_SOURCES,
    disclaimer: DATASET_META.disclaimer,
    dataset: DATASET_META,
  };
}

module.exports = {
  haversineKm, applyOverride, effectiveHospital, estimate, compare, predict,
  listHospitals, listDoctors, mergeDoctorOverrides, emergencyFacilities, meta, loadModel, buildFeatures, roundTo,
};
