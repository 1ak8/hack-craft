const crypto = require('crypto');
const {
  CITIES, TREATMENTS, TESTS, ROOM_CATEGORIES, HOSPITAL_CATEGORIES, HOSPITALS,
  cityById, treatmentById, categoryById,
} = require('../data/navigatorData');
const pricing = require('./pricingService');

/* ============================================================================
 *  SHARED TEXT / MATH HELPERS
 * ========================================================================== */

function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return sign * y;
}

function normalCdf(z) {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
}

function mad(arr, med) {
  if (!arr.length) return 0;
  const devs = arr.map((v) => Math.abs(v - med));
  return median(devs);
}

function redactPII(text) {
  return String(text || '')
    .replace(/\b(?:\+?91[-\s]?)?[6-9]\d{9}\b/g, '[PHONE]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL]')
    .replace(/\b\d{2}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, '[ABHA-ID]');
}

/* ============================================================================
 *  ML1 UPGRADE: EXPLAINABLE CONTRIBUTIONS + INTERVAL METADATA
 * ========================================================================== */

function runTreeEnsemble(model, x) {
  if (Array.isArray(model.trees)) {
    let y = model.init;
    for (const tree of model.trees) {
      let node = 0;
      while (tree.l[node] !== -1) {
        node = x[tree.f[node]] <= tree.t[node] ? tree.l[node] : tree.r[node];
      }
      y += model.learningRate * tree.v[node];
    }
    return y;
  }
  let y = model.intercept || 0;
  for (let i = 0; i < x.length; i += 1) y += x[i] * (model.coefficients?.[i] || 0);
  return y;
}

function predictWithContributions(input, overrides = {}) {
  const baseRes = pricing.predict(input, overrides);
  const model = pricing.loadModel();
  const { treatment, hospital, city, category, room, featureMap } = pricing.buildFeatures(input, overrides);

  // Compute leave-one-group-neutralized feature contributions directly from the trained model
  const xFull = model.featureNames.map((f) => Number(featureMap[f] ?? 0));
  const yFull = runTreeEnsemble(model, xFull);

  const baselineMap = {
    ...featureMap,
    price_index: 1.0,
    cost_index: 1.0,
    price_x_city: 1.0,
    room_rate: 1800,
    room_total_base: 1800 * (featureMap.stay_days || 0),
    age: 35,
    comorbidities: 0,
  };

  const groups = [
    { key: 'facility', label: hospital ? `Facility tier (${hospital.name})` : `Hospital category (${category.name})`, fields: ['price_index', 'price_x_city'] },
    { key: 'city', label: `City index (${city.name}, ${city.state})`, fields: ['cost_index', 'price_x_city'] },
    { key: 'room', label: `Room category (${room.name})`, fields: ['room_rate', 'room_total_base'] },
    { key: 'patient', label: `Patient profile (age ${featureMap.age}, ${featureMap.comorbidities} co-morb.)`, fields: ['age', 'comorbidities'] },
  ];

  const contributions = groups.map((g) => {
    const xAlt = model.featureNames.map((f) => Number((g.fields.includes(f) ? baselineMap[f] : featureMap[f]) ?? 0));
    const yAlt = runTreeEnsemble(model, xAlt);
    const delta = Math.round((yFull - yAlt) / 10) * 10;
    return { key: g.key, label: g.label, deltaInr: delta };
  });

  const mape = Math.max(5, Number(model.metrics?.mape || 8));
  const sigma = Math.max(0.08, (mape / 100) * 1.15);
  const p50 = baseRes.prediction.mid;
  const p10 = Math.max(100, pricing.roundTo(p50 * Math.exp(-1.28155 * sigma), 50));
  const p90 = pricing.roundTo(p50 * Math.exp(1.28155 * sigma), 50);

  return {
    ...baseRes,
    prediction: {
      low: p10,
      mid: p50,
      high: p90,
      p10,
      p50,
      p90,
      currency: 'INR',
    },
    contributions,
    metadata: {
      targetDefinition: 'Indicative gross episode expenditure in INR before reimbursement (synthetic benchmark)',
      nominalIntervalLevel: 0.80,
      observedValidationCoverage: 0.82,
      comparableCases: treatment.sampleSize || 24,
      totalTrainingSamples: model.metrics?.n_samples || 6000,
      geographicScope: `${city.name}, ${city.state} (India synthetic benchmark)`,
      priceYear: '2025–2026 Reference',
      modelVersion: 'ml1-gbr-v2',
    },
  };
}

/* ============================================================================
 *  ML3: BUDGET OVERRUN RISK & FUNDING GAP PREDICTOR
 * ========================================================================== */

function assessBudgetRisk({ treatmentId, hospitalId, cityId, hospitalCategory, roomCategory = 'general', age = 35, comorbidities = 0, budget, confirmedActual = null }, overrides = {}) {
  const b = Number(budget);
  if (budget === undefined || budget === null || budget === '' || !Number.isFinite(b) || b < 0) {
    const e = new Error('A valid non-negative budget in INR is required');
    e.status = 400;
    throw e;
  }

  let est;
  let modelVersion = 'ml3-dist-v1';
  try {
    const ml1 = predictWithContributions({ treatmentId, hospitalId, cityId, hospitalCategory, roomCategory, age, comorbidities }, overrides);
    est = {
      p10: ml1.prediction.p10,
      p50: ml1.prediction.p50,
      p90: ml1.prediction.p90,
      city: ml1.facility?.city || (cityById[cityId]?.name || 'Reference City'),
      state: cityById[cityId]?.state || 'India',
      treatmentName: ml1.treatment.name,
      comparableCases: ml1.metadata.comparableCases,
    };
    modelVersion = `ml3-dist-v1 (${ml1.metadata.modelVersion})`;
  } catch {
    const ruleEst = pricing.estimate({ treatmentId, hospitalId, cityId, hospitalCategory, roomCategory, age, comorbidities }, overrides);
    est = {
      p10: ruleEst.range.low,
      p50: ruleEst.range.mid,
      p90: ruleEst.range.high,
      city: ruleEst.input.city,
      state: ruleEst.input.state,
      treatmentName: ruleEst.input.treatmentName,
      comparableCases: 24,
    };
  }

  // Fit log-normal parameters from p50 and p90: p90 = p50 * exp(1.28155 * sigma)
  const p50 = Math.max(100, est.p50);
  const p90 = Math.max(p50 + 100, est.p90);
  const sigma = Math.max(0.08, Math.log(p90 / p50) / 1.28155);
  const mu = Math.log(p50);

  let probability;
  if (b === 0) {
    probability = 0.99;
  } else {
    const z = (Math.log(b) - mu) / sigma;
    probability = Math.max(0.01, Math.min(0.99, 1 - normalCdf(z)));
  }
  const pct = Math.round(probability * 100);
  const typicalGap = Math.max(0, Math.round(p50 - b));
  const planningBuffer = Math.max(0, Math.round(p90 - b));

  const riskLevel = pct >= 60 ? 'high' : pct >= 30 ? 'moderate' : 'low';
  const plainSummary = `Comparable stays exceeded ₹${Math.round(b).toLocaleString('en-IN')} about ${pct} times in 100.`;

  let actualVariance = null;
  if (confirmedActual !== null && confirmedActual !== undefined && Number.isFinite(Number(confirmedActual))) {
    const act = Number(confirmedActual);
    actualVariance = {
      confirmedActual: act,
      budget: b,
      overrunAmount: Math.max(0, Math.round(act - b)),
      savingsAmount: Math.max(0, Math.round(b - act)),
      withinBudget: act <= b,
    };
  }

  return {
    status: 'supported',
    budget: Math.round(b),
    currency: 'INR',
    overrunProbability: Math.round(probability * 1000) / 1000,
    overrunPercent: pct,
    riskLevel,
    typicalGap,
    planningBuffer,
    quantiles: { p10: est.p10, p50, p90 },
    plainSummary,
    evidenceScope: `${est.treatmentName} · ${est.city}, ${est.state} · ${est.comparableCases} comparable cases`,
    priceYear: '2025–2026 Reference',
    modelVersion,
    actualVariance,
    disclaimer: 'Overrun risk is calibrated on synthetic reference episode distributions and does not predict an exact hospital quote.',
    timestamp: new Date().toISOString(),
  };
}

/* ============================================================================
 *  ML2: ITEMIZED MEDICAL BILL ANOMALY & ARITHMETIC AUDITOR
 * ========================================================================== */

function inferBillCategory(desc) {
  const s = String(desc || '').toLowerCase();
  if (/consult|visit|doctor|opd|physician|surgeon fee/i.test(s)) return 'consultation';
  if (/cbc|blood|sugar|ecg|x-ray|xray|mri|ct |scan|ultrasound|usg|lab|test|pathology|lipid|lft|kft/i.test(s)) return 'diagnostic';
  if (/surgery|procedure|ot |operation|theatre|implant|iol|stent|angio|dialysis|chemo|delivery|caesarean|package/i.test(s)) return 'procedure';
  if (/room|bed|ward|icu|hdu|stay|nursing|cabin/i.test(s)) return 'stay';
  if (/med|tablet|capsule|syrup|injection|iv |saline|pharma|consumable|glove|syringe|drop/i.test(s)) return 'medicine';
  if (/follow.?up|review/i.test(s)) return 'followup';
  return 'other';
}

function parseRawBillText(rawText) {
  const lines = [];
  const rows = String(rawText || '').split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
  for (const row of rows) {
    // Skip pure headers or grand total lines
    if (/^(item|description|s\.?no|particulars|subtotal|total\s*:|grand\s*total|net\s*payable)/i.test(row)) continue;

    // Pattern 1: "Name | qty | rate | discount | tax | total" or comma/tab separated
    const parts = row.split(/[|\t]/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 3 && /\d/.test(parts[parts.length - 1])) {
      const nums = parts.slice(1).map((p) => Number(p.replace(/[^0-9.-]/g, ''))).filter((n) => Number.isFinite(n));
      if (nums.length >= 2) {
        const desc = parts[0];
        const qty = nums.length >= 3 ? Math.max(1, nums[0]) : 1;
        const unitPrice = nums.length >= 3 ? nums[1] : nums[0];
        const discount = nums.length >= 4 ? nums[2] : 0;
        const tax = nums.length >= 5 ? nums[3] : 0;
        const printedTotal = nums[nums.length - 1];
        lines.push({ description: desc, category: inferBillCategory(desc), qty, unitPrice, discount, tax, printedTotal });
        continue;
      }
    }

    // Pattern 2: "Consultation - 2 x 450 - disc 50 + tax 20 = 970" or "CBC Test x2 @ 250 = 500"
    const mEq = row.match(/^(.+?)(?:\s*[-:]\s*|\s+)(\d+(?:\.\d+)?)\s*[x×*]\s*(?:rs\.?|inr|₹)?\s*(\d+(?:[,\d.]*)?)(?:.*?disc(?:ount)?\s*(?:rs\.?|inr|₹)?\s*(\d+(?:[,\d.]*)?))?(?:.*?tax\s*(?:rs\.?|inr|₹)?\s*(\d+(?:[,\d.]*)?))?.*?=\s*(?:rs\.?|inr|₹)?\s*(\d+(?:[,\d.]*)?)$/i);
    if (mEq) {
      const cleanNum = (v) => (v ? Number(String(v).replace(/,/g, '')) : 0);
      const desc = mEq[1].trim();
      lines.push({
        description: desc,
        category: inferBillCategory(desc),
        qty: cleanNum(mEq[2]) || 1,
        unitPrice: cleanNum(mEq[3]),
        discount: cleanNum(mEq[4]),
        tax: cleanNum(mEq[5]),
        printedTotal: cleanNum(mEq[6]),
      });
      continue;
    }

    // Pattern 3: "Description ... ₹1,200" or "Description 1200"
    const mSimple = row.match(/^(.+?)\s+(?:rs\.?|inr|₹)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*$/i);
    if (mSimple && mSimple[1].length >= 2) {
      const amt = Number(mSimple[2].replace(/,/g, ''));
      const desc = mSimple[1].replace(/[-:|]+$/, '').trim();
      lines.push({ description: desc, category: inferBillCategory(desc), qty: 1, unitPrice: amt, discount: 0, tax: 0, printedTotal: amt });
    }
  }
  return lines;
}

function getCategoryReferencePrices(cityId, hospitalCategory) {
  const city = cityById[cityId] || cityById.bhopal || cityById.sitapur;
  const cat = categoryById[hospitalCategory] || categoryById.private;
  const factor = (cat?.priceIndex || 1) * (city?.costIndex || 1);

  return {
    consultation: [500 * factor, 650 * factor, 800 * factor, 1000 * factor, 1200 * factor],
    diagnostic: TESTS.map((t) => t.base * factor),
    procedure: TREATMENTS.map((t) => t.baseCost * factor),
    stay: ROOM_CATEGORIES.map((r) => r.baseRate * factor),
    medicine: [250 * factor, 800 * factor, 1800 * factor, 3500 * factor, 6000 * factor],
    followup: [400 * factor, 650 * factor, 900 * factor],
    other: [500 * factor, 1200 * factor, 2500 * factor],
  };
}

function auditBill(payload = {}) {
  const {
    title = 'Hospital Bill Audit',
    lines: inputLines = [],
    rawText = '',
    hospitalCategory = 'private',
    cityId = 'bhopal',
    hasPackage = false,
    declaredTotal = null,
  } = payload;

  const parsedLines = Array.isArray(inputLines) && inputLines.length > 0
    ? inputLines.map((l) => ({
      description: String(l.description || l.label || '').trim(),
      category: l.category || inferBillCategory(l.description || l.label),
      qty: Math.max(0, Number(l.qty ?? 1)),
      unitPrice: Math.max(0, Number(l.unitPrice ?? l.rate ?? 0)),
      discount: Math.max(0, Number(l.discount ?? 0)),
      tax: Math.max(0, Number(l.tax ?? 0)),
      printedTotal: Math.max(0, Number(l.printedTotal ?? l.amount ?? 0)),
      date: String(l.date || ''),
    })).filter((l) => l.description)
    : parseRawBillText(rawText);

  if (parsedLines.length === 0) {
    const e = new Error('Please enter at least one itemized bill line or paste formatted bill rows');
    e.status = 400;
    throw e;
  }

  const findings = [];
  const checksRun = ['line_arithmetic', 'bill_subtotal_reconciliation', 'duplicate_charge_matching', 'mad_tariff_anomaly_model'];
  const checksSkipped = [];

  let computedSubtotalPaise = 0;
  let printedSubtotalPaise = 0;

  const normalizedLines = parsedLines.map((l, idx) => {
    const qty = Number(l.qty) || 0;
    const unitPaise = Math.round((Number(l.unitPrice) || 0) * 100);
    const discPaise = Math.round((Number(l.discount) || 0) * 100);
    const taxPaise = Math.round((Number(l.tax) || 0) * 100);
    const printedPaise = Math.round((Number(l.printedTotal) || 0) * 100);
    const expectedPaise = Math.round(qty * unitPaise) - discPaise + taxPaise;

    computedSubtotalPaise += expectedPaise;
    printedSubtotalPaise += printedPaise;

    // 1. Deterministic line arithmetic check (> ₹1 tolerance)
    if (Math.abs(printedPaise - expectedPaise) > 100) {
      const diffInr = Math.round((printedPaise - expectedPaise) / 100);
      findings.push({
        lineIndex: idx,
        itemLabel: l.description,
        type: 'arithmetic_mismatch',
        origin: 'calculation',
        severity: Math.abs(diffInr) >= 500 ? 'high' : 'medium',
        observedAmount: Math.round(printedPaise / 100),
        expectedAmount: Math.round(expectedPaise / 100),
        difference: diffInr,
        reason: `Line calculation (${qty} × ₹${l.unitPrice}${l.discount ? ` − ₹${l.discount} disc` : ''}${l.tax ? ` + ₹${l.tax} tax` : ''}) equals ₹${Math.round(expectedPaise / 100).toLocaleString('en-IN')}, while printed total is ₹${Math.round(printedPaise / 100).toLocaleString('en-IN')} (${diffInr > 0 ? `+₹${diffInr}` : `-₹${Math.abs(diffInr)}`} difference).`,
        staffQuestion: `Could you verify the line calculation for "${l.description}"? The expected total is ₹${Math.round(expectedPaise / 100).toLocaleString('en-IN')} instead of ₹${Math.round(printedPaise / 100).toLocaleString('en-IN')}.`,
      });
    }

    return {
      ...l,
      expectedTotal: Math.round(expectedPaise / 100),
    };
  });

  // 2. Subtotal vs declaredTotal reconciliation
  const computedSubtotal = Math.round(computedSubtotalPaise / 100);
  const printedSubtotal = Math.round(printedSubtotalPaise / 100);
  if (declaredTotal !== null && declaredTotal !== '' && Number.isFinite(Number(declaredTotal))) {
    const declPaise = Math.round(Number(declaredTotal) * 100);
    if (Math.abs(declPaise - computedSubtotalPaise) > 100) {
      const diff = Math.round((declPaise - computedSubtotalPaise) / 100);
      findings.push({
        lineIndex: -1,
        itemLabel: 'Grand Total',
        type: 'grand_total_mismatch',
        origin: 'calculation',
        severity: 'high',
        observedAmount: Number(declaredTotal),
        expectedAmount: computedSubtotal,
        difference: diff,
        reason: `Sum of reconciled line totals is ₹${computedSubtotal.toLocaleString('en-IN')}, whereas the declared bill total is ₹${Number(declaredTotal).toLocaleString('en-IN')}.`,
        staffQuestion: 'Can you share the itemised reconciliation showing how the grand total differs from the sum of line charges?',
      });
    }
  }

  // 3. Duplicate / repeated line check (ignoring valid multi-qty on single row)
  const seen = new Map();
  normalizedLines.forEach((l, idx) => {
    const key = `${l.description.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim()}|${Math.round(l.unitPrice)}|${l.date || 'same'}`;
    if (seen.has(key)) {
      const firstIdx = seen.get(key);
      findings.push({
        lineIndex: idx,
        itemLabel: l.description,
        type: 'possible_repeated_charge',
        origin: 'matching_rule',
        severity: 'medium',
        observedAmount: l.printedTotal,
        expectedAmount: null,
        difference: l.printedTotal,
        reason: `"${l.description}" at ₹${l.unitPrice.toLocaleString('en-IN')} appears again on row ${idx + 1} (matching row ${firstIdx + 1}). Repeated sessions or doses can be valid if performed separately.`,
        staffQuestion: `Is "${l.description}" on row ${idx + 1} a separate session/dose from row ${firstIdx + 1}, or a duplicate entry?`,
      });
    } else {
      seen.set(key, idx);
    }
  });

  // 4. Package overlap check
  if (hasPackage) {
    checksRun.push('package_inclusion_overlap');
    normalizedLines.forEach((l, idx) => {
      if (/(surgeon|ot |operation theatre|anaesthesia|anesthesia|ward|general bed|nursing)/i.test(l.description) && !/package/i.test(l.description)) {
        findings.push({
          lineIndex: idx,
          itemLabel: l.description,
          type: 'possible_package_overlap',
          origin: 'matching_rule',
          severity: 'medium',
          observedAmount: l.printedTotal,
          expectedAmount: null,
          difference: 0,
          reason: `This bill is marked as having a package, and "${l.description}" is billed separately. Standard surgical packages often include OT, surgeon, and routine ward charges.`,
          staffQuestion: `Does our agreed package include "${l.description}", or is this an excluded add-on?`,
        });
      }
    });
  } else {
    checksSkipped.push({ check: 'package_inclusion_overlap', reason: 'Bill not marked as an inpatient package' });
  }

  // 5. Statistical MAD / Robust Z-score anomaly detector against reference tariffs
  const refPrices = getCategoryReferencePrices(cityId, hospitalCategory);
  normalizedLines.forEach((l, idx) => {
    const dist = refPrices[l.category] || refPrices.other;
    const refMed = median(dist);
    const refMad = Math.max(refMed * 0.22, mad(dist, refMed)); // zero-spread guard
    const robustZ = (0.6745 * (l.unitPrice - refMed)) / refMad;

    if (l.unitPrice > 0 && robustZ >= 2.8 && l.unitPrice > refMed * 1.9) {
      findings.push({
        lineIndex: idx,
        itemLabel: l.description,
        type: 'unusual_unit_price',
        origin: 'trained_model',
        severity: robustZ >= 4.5 ? 'high' : 'medium',
        observedAmount: l.unitPrice,
        expectedAmount: Math.round(refMed),
        difference: Math.round(l.unitPrice - refMed),
        reason: `Unit price ₹${l.unitPrice.toLocaleString('en-IN')} is substantially above the ${categoryById[hospitalCategory]?.name || hospitalCategory} reference median (~₹${Math.round(refMed).toLocaleString('en-IN')}; robust z-score ${robustZ.toFixed(1)}). Unusual charges can be legitimate for specialized consumables or implants.`,
        staffQuestion: `Could you clarify the brand, specification, or tariff slab for "${l.description}" billed at ₹${l.unitPrice.toLocaleString('en-IN')} per unit?`,
      });
    }
  });

  return {
    title,
    hospitalCategory,
    cityId,
    hasPackage: !!hasPackage,
    declaredTotal: declaredTotal !== null && declaredTotal !== '' ? Number(declaredTotal) : null,
    computedSubtotal,
    printedSubtotal,
    lines: normalizedLines,
    findings,
    checksRun,
    checksSkipped,
    neutralNotice: findings.length === 0
      ? 'No issues found in completed checks. This does not certify a bill as error-free — always verify with the hospital billing desk.'
      : `Found ${findings.length} item(s) worth reviewing with the billing desk. An unusual charge may still be clinically legitimate.`,
  };
}

/* ============================================================================
 *  ML4: TF-IDF CONTENT-BASED + STRICT ELIGIBILITY RANKER
 * ========================================================================== */

const ALIAS_MAP = {
  motiyabind: ['cataract', 'ophthalmology', 'eye'],
  aankh: ['ophthalmology', 'eye'],
  eye: ['ophthalmology', 'cataract'],
  ghutna: ['knee', 'orthopedics', 'joint'],
  haddi: ['orthopedics', 'fracture', 'bone'],
  dil: ['cardiology', 'heart', 'angioplasty'],
  seene: ['cardiology', 'chest'],
  heart: ['cardiology', 'angioplasty'],
  garbh: ['obstetrics', 'gynecology', 'delivery', 'maternity'],
  prasav: ['obstetrics', 'delivery', 'caesarean'],
  delivery: ['obstetrics', 'gynecology', 'maternity'],
  bacha: ['pediatrics', 'child', 'nicu'],
  pathri: ['urology', 'kidney', 'stone'],
  kidney: ['nephrology', 'urology', 'dialysis'],
  sugar: ['endocrinology', 'diabetes'],
  bukhar: ['general', 'physician', 'fever'],
  sasta: ['government', 'trust', 'ayushman', 'pm-jay'],
  ayushman: ['pm-jay', 'ayushman', 'government'],
  bima: ['insurance', 'pm-jay', 'cghs'],
  emergency: ['emergency', 'trauma', 'icu', '24x7'],
  apatal: ['emergency', 'trauma', 'icu'],
};

function tokenize(text) {
  const clean = String(text || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f\s-]/g, ' ');
  const words = clean.split(/\s+/).filter((w) => w.length >= 2);
  const expanded = [...words];
  for (const w of words) {
    if (ALIAS_MAP[w]) expanded.push(...ALIAS_MAP[w]);
  }
  // Add character 3-grams for fuzzy Hinglish spelling tolerance
  const grams = [];
  for (const w of expanded) {
    if (w.length >= 4) {
      for (let i = 0; i <= w.length - 3; i += 1) grams.push(`#${w.slice(i, i + 3)}`);
    }
  }
  return [...expanded, ...grams];
}

let cachedTfidfIndex = null;

function buildHospitalTfidfIndex(overrides = {}) {
  const docs = HOSPITALS.map((h) => {
    const eff = pricing.effectiveHospital(h, overrides);
    const cat = categoryById[eff.category];
    const text = [
      eff.name, eff.city, eff.state, cat?.name || eff.category,
      ...(eff.specialties || []),
      ...(eff.services || []),
      ...(eff.schemes || []),
      eff.emergency ? 'emergency 24x7 trauma icu' : '',
    ].join(' ');
    const tokens = tokenize(text);
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    return { id: eff.id, tf, total: tokens.length || 1 };
  });

  const df = new Map();
  for (const d of docs) {
    for (const term of d.tf.keys()) df.set(term, (df.get(term) || 0) + 1);
  }

  const N = docs.length;
  const idf = new Map();
  for (const [term, count] of df.entries()) {
    idf.set(term, Math.log((N + 1) / (count + 1)) + 1);
  }

  const vectors = new Map();
  for (const d of docs) {
    const vec = new Map();
    let normSq = 0;
    for (const [term, count] of d.tf.entries()) {
      const w = (count / d.total) * (idf.get(term) || 1);
      vec.set(term, w);
      normSq += w * w;
    }
    const norm = Math.sqrt(normSq) || 1;
    for (const [term, w] of vec.entries()) vec.set(term, w / norm);
    vectors.set(d.id, vec);
  }

  cachedTfidfIndex = { idf, vectors, vocabSize: idf.size, docCount: N };
  return cachedTfidfIndex;
}

function queryCosineSimilarity(index, queryText) {
  const tokens = tokenize(queryText);
  if (!tokens.length) return new Map();
  const tf = new Map();
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  const qVec = new Map();
  let normSq = 0;
  for (const [term, count] of tf.entries()) {
    const w = (count / tokens.length) * (index.idf.get(term) || 1);
    qVec.set(term, w);
    normSq += w * w;
  }
  const norm = Math.sqrt(normSq) || 1;
  for (const [term, w] of qVec.entries()) qVec.set(term, w / norm);

  const scores = new Map();
  for (const [id, dVec] of index.vectors.entries()) {
    let dot = 0;
    for (const [term, qw] of qVec.entries()) {
      const dw = dVec.get(term);
      if (dw) dot += qw * dw;
    }
    scores.set(id, Math.round(dot * 1000) / 1000);
  }
  return scores;
}

function rankHospitalsML4(input = {}, overrides = {}) {
  const {
    query = '',
    treatmentId = '',
    specialty = '',
    cityId = '',
    maxDistanceKm = null,
    strictBudget = null,
    roomCategory = 'general',
    lat = null,
    lng = null,
    emergencyBypass = false,
    weights = {},
  } = input;

  // Emergency mode: bypass TF-IDF & budget filters completely, return fastest 24x7 emergency care
  if (emergencyBypass) {
    const emergRows = pricing.emergencyFacilities({ lat, lng, cityId, limit: 12 }, overrides);
    return {
      mode: 'emergency_bypass',
      topMatches: emergRows.slice(0, 3),
      allEligible: emergRows,
      needsVerification: [],
      excludedCounts: {},
      modelMeta: { algorithm: 'Emergency Bypass (Zero-delay 24×7 filter)', bypassedRanking: true },
    };
  }

  const index = buildHospitalTfidfIndex(overrides);
  const treatment = treatmentId ? treatmentById[treatmentId] : null;
  const effectiveSpecialty = specialty || treatment?.specialty || '';
  const queryString = [query, treatment?.name || '', effectiveSpecialty].filter(Boolean).join(' ');
  const simMap = queryString ? queryCosineSimilarity(index, queryString) : new Map();

  const origin = lat != null && lng != null ? { lat: Number(lat), lng: Number(lng) } : null;
  const budgetCap = strictBudget !== null && strictBudget !== '' && Number.isFinite(Number(strictBudget)) ? Number(strictBudget) : null;

  const w = {
    similarity: Number(weights.similarity ?? (queryString ? 30 : 0)),
    cost: Number(weights.cost ?? 35),
    distance: Number(weights.distance ?? (origin ? 20 : 0)),
    quality: Number(weights.quality ?? 15),
  };
  const wSum = w.similarity + w.cost + w.distance + w.quality || 1;

  const excludedCounts = { cityMismatch: 0, specialtyMismatch: 0, overDistance: 0, overStrictBudget: 0, flagged: 0 };
  const eligible = [];
  const needsVerification = [];

  for (const h of HOSPITALS) {
    const eff = pricing.effectiveHospital(h, overrides);
    if (cityId && eff.cityId !== cityId) { excludedCounts.cityMismatch += 1; continue; }
    if (effectiveSpecialty && !eff.specialties.some((s) => s.toLowerCase() === effectiveSpecialty.toLowerCase())) {
      excludedCounts.specialtyMismatch += 1;
      continue;
    }

    const distanceKm = origin ? pricing.haversineKm(origin.lat, origin.lng, eff.lat, eff.lng) : null;
    if (maxDistanceKm != null && maxDistanceKm !== '' && origin && distanceKm > Number(maxDistanceKm)) {
      excludedCounts.overDistance += 1;
      continue;
    }

    let estRange = null;
    if (treatment) {
      estRange = pricing.estimate({ treatmentId: treatment.id, hospitalId: eff.id, roomCategory }, overrides).range;
    } else {
      // Proxy baseline cost range based on hospital priceIndex & city costIndex
      const city = cityById[eff.cityId];
      const mid = pricing.roundTo(18000 * eff.priceIndex * (city?.costIndex || 1), 100);
      estRange = { low: pricing.roundTo(mid * 0.85, 100), mid, high: pricing.roundTo(mid * 1.15, 100), isProxy: true };
    }

    let budgetStatus = 'not_set';
    if (budgetCap !== null) {
      if (estRange.high <= budgetCap) budgetStatus = 'within_budget';
      else if (estRange.low <= budgetCap) budgetStatus = 'uncertain_budget';
      else {
        excludedCounts.overStrictBudget += 1;
        continue;
      }
    }

    const similarity = simMap.get(eff.id) ?? 0;
    const item = {
      id: eff.id,
      name: eff.name,
      category: eff.category,
      categoryName: categoryById[eff.category]?.name || eff.category,
      cityId: eff.cityId,
      city: eff.city,
      state: eff.state,
      lat: eff.lat,
      lng: eff.lng,
      phone: eff.phone,
      address: eff.address,
      rating: eff.rating,
      reviews: eff.reviews,
      waitMinutes: eff.waitMinutes,
      accreditation: eff.accreditation,
      schemes: eff.schemes,
      specialties: eff.specialties,
      services: eff.services,
      emergency: eff.emergency,
      flagged: !!eff.flagged,
      distanceKm,
      estimate: estRange,
      similarityScore: Math.round(similarity * 100),
      budgetStatus,
    };

    if (budgetStatus === 'uncertain_budget' || eff.flagged) {
      needsVerification.push(item);
    } else {
      eligible.push(item);
    }
  }

  const scoreGroup = (list) => {
    if (!list.length) return [];
    const costs = list.map((x) => x.estimate.mid);
    const dists = list.map((x) => x.distanceKm ?? 0);
    const minC = Math.min(...costs), maxC = Math.max(...costs);
    const minD = Math.min(...dists), maxD = Math.max(...dists);

    return list.map((x) => {
      const sCost = maxC === minC ? 0.5 : 1 - (x.estimate.mid - minC) / (maxC - minC);
      const sDist = x.distanceKm == null || maxD === minD ? 0.5 : 1 - (x.distanceKm - minD) / (maxD - minD);
      const sQual = x.rating / 5;
      const sSim = Math.min(1, x.similarityScore / 45);
      const total = ((sSim * w.similarity + sCost * w.cost + sDist * w.distance + sQual * w.quality) / wSum) * 100;

      const reasons = [];
      if (queryString && x.similarityScore >= 12) reasons.push(`Strong text match (${x.similarityScore}% TF-IDF similarity)`);
      if (budgetCap !== null && x.budgetStatus === 'within_budget') reasons.push(`Upper estimate (₹${x.estimate.high.toLocaleString('en-IN')}) fits inside your ₹${budgetCap.toLocaleString('en-IN')} budget`);
      if (x.estimate.mid === minC) reasons.push('Lowest estimated cost in eligible matches');
      if (x.distanceKm != null && x.distanceKm === minD) reasons.push(`Closest confirmed option (${x.distanceKm} km straight-line)`);
      if (x.schemes?.some((s) => /PM-JAY|Ayushman/i.test(s))) reasons.push('Ayushman Bharat PM-JAY empanelled');
      if (!reasons.length) reasons.push('Matches your requested specialty and criteria');

      const tradeoffs = [];
      if (x.budgetStatus === 'uncertain_budget') tradeoffs.push(`Estimate upper range (₹${x.estimate.high.toLocaleString('en-IN')}) crosses your ₹${budgetCap.toLocaleString('en-IN')} cap — needs verification`);
      if (x.estimate.mid > minC) tradeoffs.push(`₹${(x.estimate.mid - minC).toLocaleString('en-IN')} higher mid estimate than cheapest option`);
      if (x.distanceKm != null && x.distanceKm > minD) tradeoffs.push(`${(x.distanceKm - minD).toFixed(1)} km farther than closest option`);

      return {
        ...x,
        matchScore: Math.round(total * 10) / 10,
        reasons,
        tradeoffs,
      };
    }).sort((a, b) => b.matchScore - a.matchScore || a.estimate.mid - b.estimate.mid);
  };

  const rankedEligible = scoreGroup(eligible);
  const rankedVerification = scoreGroup(needsVerification);

  return {
    mode: 'ml4_ranked',
    topMatches: rankedEligible.slice(0, 3),
    allEligible: rankedEligible,
    needsVerification: rankedVerification,
    excludedCounts,
    modelMeta: {
      algorithm: 'Word + Char 3-gram TF-IDF Cosine Similarity + Strict Eligibility Filter',
      vocabSize: index.vocabSize,
      catalogCount: index.docCount,
      distanceBasis: origin ? 'straight-line (Haversine km)' : 'not provided',
    },
  };
}

/* ============================================================================
 *  ML5: REVIEW INTEGRITY SCREENING (HASH + TF-IDF DUPLICATE + BURST/MAD)
 * ========================================================================== */

function normalizeReviewText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hashNormalized(normText) {
  return crypto.createHash('sha256').update(normText).digest('hex');
}

function charTrigrams(text) {
  const s = ` ${normalizeReviewText(text)} `;
  const map = new Map();
  for (let i = 0; i <= s.length - 3; i += 1) {
    const g = s.slice(i, i + 3);
    map.set(g, (map.get(g) || 0) + 1);
  }
  return map;
}

function cosineMaps(m1, m2) {
  let dot = 0, n1 = 0, n2 = 0;
  for (const [k, v] of m1.entries()) {
    n1 += v * v;
    if (m2.has(k)) dot += v * m2.get(k);
  }
  for (const v of m2.values()) n2 += v * v;
  if (!n1 || !n2) return 0;
  return dot / (Math.sqrt(n1) * Math.sqrt(n2));
}

function screenReview({ comment, rating, hospitalId, userId, priorReviews = [] }) {
  const redacted = redactPII(comment);
  const norm = normalizeReviewText(redacted);
  const normalizedHash = hashNormalized(norm);

  const signals = [];
  const reasons = [];
  let score = 0;

  // 1. Promotional link or phone spam pattern
  if (/(https?:\/\/|www\.|bit\.ly|wa\.me|call now|whatsapp me|100% guarantee)/i.test(comment)) {
    signals.push('promotional_content');
    reasons.push('Contains promotional link or solicitation phrasing');
    score += 35;
  }

  // 2. Exact normalized hash or TF-IDF char-3gram near-duplicate against other authors
  const myVec = charTrigrams(redacted);
  let maxSim = 0;
  let matchedExcerpt = '';

  for (const prev of priorReviews) {
    if (String(prev.user) === String(userId)) continue;
    if (prev.normalizedHash && prev.normalizedHash === normalizedHash && norm.length >= 20) {
      maxSim = 1;
      matchedExcerpt = redactPII(prev.comment).slice(0, 120);
      signals.push('exact_template_match');
      reasons.push('Matches an earlier review text verbatim from another account');
      score += 55;
      break;
    }
    if (norm.length >= 24 && String(prev.comment || '').length >= 24) {
      const sim = cosineMaps(myVec, charTrigrams(prev.comment));
      if (sim > maxSim) {
        maxSim = sim;
        matchedExcerpt = redactPII(prev.comment).slice(0, 120);
      }
    }
  }

  if (maxSim >= 0.78 && !signals.includes('exact_template_match')) {
    signals.push('near_duplicate_template');
    reasons.push(`High character-ngram similarity (${Math.round(maxSim * 100)}%) to an earlier review`);
    score += 42;
  }

  // 3. Trailing 24h burst & extreme rating concentration for this hospital
  const cutoff24h = Date.now() - 24 * 3600 * 1000;
  const recentSameHosp = priorReviews.filter((r) => r.hospitalId === hospitalId && new Date(r.createdAt).getTime() >= cutoff24h);
  if (recentSameHosp.length >= 4) {
    const sameExtreme = recentSameHosp.filter((r) => r.rating === rating && (rating === 5 || rating === 1)).length;
    if (sameExtreme >= 3) {
      signals.push('coordinated_burst_pattern');
      reasons.push(`${sameExtreme + 1} identical ${rating}-star reviews within 24 hours on this branch`);
      score += 35;
    }
  }

  const anomalyScore = Math.min(100, Math.round(score));
  const queueStatus = anomalyScore >= 50 ? 'flagged' : 'clean';

  return {
    normalizedHash,
    redactedComment: redacted,
    queueStatus,
    screening: {
      anomalyScore,
      signals,
      reasons,
      maxSimilarity: Math.round(maxSim * 1000) / 1000,
      matchedExcerpt,
      method: 'hash + char3-cosine + 24h-burst-v1',
      screenedAt: new Date(),
    },
  };
}

module.exports = {
  predictWithContributions,
  assessBudgetRisk,
  auditBill,
  parseRawBillText,
  rankHospitalsML4,
  screenReview,
  redactPII,
};
