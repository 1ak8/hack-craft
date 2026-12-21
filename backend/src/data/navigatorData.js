/**
 * SehatSaarthi Navigator — Synthetic Reference Dataset (v1)
 * ---------------------------------------------------------
 * Used for: hospital/doctor discovery, cost estimation, comparison, ML training
 * and demo seeding. All prices are INDICATIVE ONLY and modelled on publicly
 * available rate ranges (CGHS rate lists, PM-JAY package rates, Tier-2/3 market
 * surveys). They are NOT real quotes from any facility.
 */

const DATA_SOURCES = [
  {
    id: 'cghs',
    name: 'CGHS Rate List (public) — reference range',
    note: 'Empanelment rate ranges for common procedures, used to anchor base procedure costs.',
  },
  {
    id: 'pmjay',
    name: 'Ayushman Bharat PM-JAY package rates (public) — reference range',
    note: 'Government scheme package bands used for govt/trust facility estimates.',
  },
  {
    id: 'synthetic-v1',
    name: 'SehatSaarthi synthetic price dataset v1',
    note: '30+ treatments, 30+ diagnostics, 4 room categories, 32 facilities across Tier-2/3 cities. For demonstration only.',
  },
];

const DATASET_META = {
  version: '1.0',
  updated: '2026-12-21',
  disclaimer:
    'All cost figures are indicative estimates generated from a synthetic reference dataset modelled on public rate ranges. They are not medical advice, diagnosis, or a hospital quote. Confirm actual prices with the facility.',
};

/* ------------------------------------------------------------------ */
/* CITIES (Tier 2 / Tier 3 focus)                                      */
/* ------------------------------------------------------------------ */
const CITIES = [
  { id: 'sitapur', name: 'Sitapur', state: 'Uttar Pradesh', tier: 3, lat: 27.566, lng: 80.682, costIndex: 0.82 },
  { id: 'lucknow', name: 'Lucknow', state: 'Uttar Pradesh', tier: 2, lat: 26.8467, lng: 80.9462, costIndex: 1.0 },
  { id: 'kanpur', name: 'Kanpur', state: 'Uttar Pradesh', tier: 2, lat: 26.4499, lng: 80.3319, costIndex: 0.95 },
  { id: 'varanasi', name: 'Varanasi', state: 'Uttar Pradesh', tier: 2, lat: 25.3176, lng: 82.9739, costIndex: 0.92 },
  { id: 'prayagraj', name: 'Prayagraj', state: 'Uttar Pradesh', tier: 2, lat: 25.4358, lng: 81.8463, costIndex: 0.9 },
  { id: 'gorakhpur', name: 'Gorakhpur', state: 'Uttar Pradesh', tier: 2, lat: 26.7606, lng: 83.3732, costIndex: 0.88 },
  { id: 'agra', name: 'Agra', state: 'Uttar Pradesh', tier: 2, lat: 27.1767, lng: 78.0081, costIndex: 0.94 },
  { id: 'meerut', name: 'Meerut', state: 'Uttar Pradesh', tier: 2, lat: 28.9845, lng: 77.7064, costIndex: 0.97 },
  { id: 'bareilly', name: 'Bareilly', state: 'Uttar Pradesh', tier: 3, lat: 28.367, lng: 79.4304, costIndex: 0.85 },
  { id: 'jhansi', name: 'Jhansi', state: 'Uttar Pradesh', tier: 3, lat: 25.4484, lng: 78.5685, costIndex: 0.84 },
  { id: 'ayodhya', name: 'Ayodhya', state: 'Uttar Pradesh', tier: 3, lat: 26.7922, lng: 82.1998, costIndex: 0.8 },
  { id: 'patna', name: 'Patna', state: 'Bihar', tier: 2, lat: 25.5941, lng: 85.1376, costIndex: 0.93 },
  { id: 'indore', name: 'Indore', state: 'Madhya Pradesh', tier: 2, lat: 22.7196, lng: 75.8577, costIndex: 0.98 },
  { id: 'bhopal', name: 'Bhopal', state: 'Madhya Pradesh', tier: 2, lat: 23.2599, lng: 77.4126, costIndex: 0.93 },
  { id: 'nagpur', name: 'Nagpur', state: 'Maharashtra', tier: 2, lat: 21.1458, lng: 79.0882, costIndex: 0.96 },
  { id: 'nashik', name: 'Nashik', state: 'Maharashtra', tier: 2, lat: 19.9975, lng: 73.7898, costIndex: 0.95 },
  { id: 'jaipur', name: 'Jaipur', state: 'Rajasthan', tier: 2, lat: 26.9124, lng: 75.7873, costIndex: 1.02 },
  { id: 'jodhpur', name: 'Jodhpur', state: 'Rajasthan', tier: 2, lat: 26.2389, lng: 73.0243, costIndex: 0.9 },
  { id: 'raipur', name: 'Raipur', state: 'Chhattisgarh', tier: 2, lat: 21.2514, lng: 81.6296, costIndex: 0.9 },
  { id: 'ranchi', name: 'Ranchi', state: 'Jharkhand', tier: 2, lat: 23.3441, lng: 85.3096, costIndex: 0.89 },
  { id: 'guwahati', name: 'Guwahati', state: 'Assam', tier: 2, lat: 26.1445, lng: 91.7362, costIndex: 1.0 },
  { id: 'dehradun', name: 'Dehradun', state: 'Uttarakhand', tier: 2, lat: 30.3165, lng: 78.0322, costIndex: 1.0 },
  { id: 'coimbatore', name: 'Coimbatore', state: 'Tamil Nadu', tier: 2, lat: 11.0168, lng: 76.9558, costIndex: 1.04 },
  { id: 'mysuru', name: 'Mysuru', state: 'Karnataka', tier: 2, lat: 12.2958, lng: 76.6394, costIndex: 0.96 },
  { id: 'vijayawada', name: 'Vijayawada', state: 'Andhra Pradesh', tier: 2, lat: 16.5062, lng: 80.648, costIndex: 0.95 },
];

/* ------------------------------------------------------------------ */
/* DIAGNOSTIC TESTS (base price at private Tier-2 reference)           */
/* ------------------------------------------------------------------ */
const TESTS = [
  { id: 'cbc', name: 'Complete Blood Count (CBC)', base: 350 },
  { id: 'blood_sugar', name: 'Blood Sugar (Fasting/Random)', base: 150 },
  { id: 'hba1c', name: 'HbA1c', base: 600 },
  { id: 'lipid', name: 'Lipid Profile', base: 700 },
  { id: 'lft', name: 'Liver Function Test (LFT)', base: 800 },
  { id: 'kft', name: 'Kidney Function Test (KFT)', base: 750 },
  { id: 'urine', name: 'Urine Routine', base: 250 },
  { id: 'ecg', name: 'ECG (12-lead)', base: 400 },
  { id: 'echo', name: 'Echocardiography', base: 2500 },
  { id: 'tmt', name: 'Treadmill Test (TMT)', base: 1800 },
  { id: 'xray_chest', name: 'X-Ray Chest', base: 500 },
  { id: 'xray_joint', name: 'X-Ray (Joint)', base: 550 },
  { id: 'usg_abdomen', name: 'Ultrasound Abdomen', base: 1200 },
  { id: 'usg_pelvis', name: 'Ultrasound Pelvis / Obstetric', base: 1000 },
  { id: 'ct_head', name: 'CT Scan Head', base: 4500 },
  { id: 'ct_abdomen', name: 'CT Scan Abdomen', base: 5500 },
  { id: 'mri_brain', name: 'MRI Brain', base: 7500 },
  { id: 'mri_knee', name: 'MRI Knee', base: 8500 },
  { id: 'mri_spine', name: 'MRI Spine', base: 8000 },
  { id: 'angio', name: 'Coronary Angiography', base: 18000 },
  { id: 'biopsy', name: 'Biopsy (Histopathology)', base: 3500 },
  { id: 'culture', name: 'Blood/Urine Culture', base: 900 },
  { id: 'thyroid', name: 'Thyroid Profile (T3/T4/TSH)', base: 700 },
  { id: 'psa', name: 'PSA (Prostate)', base: 800 },
  { id: 'vitd', name: 'Vitamin D', base: 1200 },
  { id: 'pft', name: 'Pulmonary Function Test', base: 1500 },
  { id: 'eeg', name: 'EEG', base: 2500 },
  { id: 'mammography', name: 'Mammography', base: 2200 },
  { id: 'pap', name: 'Pap Smear', base: 900 },
  { id: 'dengue', name: 'Dengue NS1 / IgM', base: 700 },
  { id: 'hiv', name: 'HIV Screening', base: 400 },
  { id: 'hbsag', name: 'HBsAg', base: 350 },
  { id: 'coag', name: 'Coagulation Profile (PT/INR)', base: 650 },
  { id: 'blood_group', name: 'Blood Group & Cross-match', base: 300 },
];

/* ------------------------------------------------------------------ */
/* ROOM CATEGORIES (base rate per day at private Tier-2 reference)     */
/* ------------------------------------------------------------------ */
const ROOM_CATEGORIES = [
  { id: 'general', name: 'General Ward', baseRate: 1800, note: 'Shared ward, nursing included' },
  { id: 'semi_private', name: 'Semi-Private Room', baseRate: 3200, note: '2-bed room' },
  { id: 'private', name: 'Private Room', baseRate: 5200, note: 'Single room with attendant bed' },
  { id: 'icu', name: 'ICU / HDU', baseRate: 11000, note: 'Intensive care, per day' },
];

/* ------------------------------------------------------------------ */
/* HOSPITAL CATEGORIES                                                 */
/* ------------------------------------------------------------------ */
const HOSPITAL_CATEGORIES = [
  { id: 'govt', name: 'Government', priceIndex: 0.28, note: 'Subsidised / scheme-covered; may be free or low-cost' },
  { id: 'trust', name: 'Trust / Charitable', priceIndex: 0.62, note: 'Non-profit hospitals, moderate charges' },
  { id: 'private', name: 'Private', priceIndex: 1.0, note: 'Standard private hospital pricing' },
  { id: 'premium', name: 'Premium / Corporate', priceIndex: 1.55, note: 'Multi-speciality corporate hospitals' },
];

/* ------------------------------------------------------------------ */
/* TREATMENTS / PROCEDURES                                             */
/* ------------------------------------------------------------------ */
const T = (id, name, group, specialty, baseCost, stayDays, diagnostics, followUps, medicines, extra = {}) => ({
  id, name, group, specialty, baseCost, stayDays, diagnostics, followUps, medicines,
  consults: extra.consults ?? 1, icuDays: extra.icuDays ?? 0, kind: extra.kind || (stayDays > 0 ? 'inpatient' : 'opd'),
  sampleSize: extra.sampleSize ?? 18,
});

const TREATMENTS = [
  // Eye
  T('cataract', 'Cataract Surgery (Phaco + IOL)', 'Eye', 'Ophthalmology', 28000, 1, ['cbc', 'blood_sugar', 'ecg'], 2, 2500, { sampleSize: 42 }),
  T('glaucoma', 'Glaucoma Management (Annual Package)', 'Eye', 'Ophthalmology', 12000, 0, ['cbc'], 3, 3500, { sampleSize: 16 }),
  // Cardiac
  T('angioplasty', 'Coronary Angioplasty (1 Stent)', 'Cardiac', 'Cardiology', 220000, 4, ['cbc', 'kft', 'ecg', 'echo', 'angio', 'lipid'], 3, 18000, { icuDays: 1, sampleSize: 24 }),
  T('cabg', 'Coronary Bypass Surgery (CABG)', 'Cardiac', 'Cardiology', 350000, 7, ['cbc', 'kft', 'lft', 'ecg', 'echo', 'angio', 'coag'], 4, 26000, { icuDays: 2, sampleSize: 19 }),
  T('pacemaker', 'Pacemaker Implantation', 'Cardiac', 'Cardiology', 190000, 3, ['cbc', 'ecg', 'echo', 'coag'], 2, 9000, { icuDays: 1, sampleSize: 14 }),
  T('angiography', 'Coronary Angiography (Diagnostic)', 'Cardiac', 'Cardiology', 18000, 1, ['cbc', 'kft', 'ecg', 'coag'], 1, 3000, { sampleSize: 27 }),
  // Maternity
  T('normal_delivery', 'Normal Delivery (Maternity Package)', 'Maternity', 'Obstetrics & Gynecology', 28000, 2, ['cbc', 'blood_group', 'usg_pelvis', 'hiv', 'hbsag'], 2, 5000, { sampleSize: 38 }),
  T('c_section', 'Cesarean Section (C-Section)', 'Maternity', 'Obstetrics & Gynecology', 55000, 4, ['cbc', 'blood_group', 'usg_pelvis', 'hiv', 'hbsag', 'coag'], 2, 9000, { sampleSize: 31 }),
  T('antenatal', 'Antenatal Care Package (9 months)', 'Maternity', 'Obstetrics & Gynecology', 9000, 0, ['cbc', 'blood_sugar', 'usg_pelvis', 'urine', 'hiv'], 6, 6000, { consults: 6, sampleSize: 22 }),
  // Orthopedics
  T('tkr', 'Total Knee Replacement', 'Orthopedics', 'Orthopedics', 280000, 6, ['cbc', 'kft', 'ecg', 'xray_joint', 'coag'], 4, 15000, { icuDays: 1, sampleSize: 26 }),
  T('thr', 'Total Hip Replacement', 'Orthopedics', 'Orthopedics', 300000, 6, ['cbc', 'kft', 'ecg', 'xray_joint', 'coag'], 4, 16000, { icuDays: 1, sampleSize: 17 }),
  T('acl', 'ACL Reconstruction (Arthroscopy)', 'Orthopedics', 'Orthopedics', 120000, 3, ['cbc', 'mri_knee', 'coag'], 4, 7000, { sampleSize: 20 }),
  T('fracture', 'Fracture Fixation (ORIF)', 'Orthopedics', 'Orthopedics', 75000, 3, ['cbc', 'xray_joint', 'coag'], 3, 6000, { sampleSize: 29 }),
  // General Surgery
  T('appendectomy', 'Appendectomy (Laparoscopic)', 'General Surgery', 'General Surgery', 45000, 2, ['cbc', 'usg_abdomen', 'urine'], 2, 5000, { sampleSize: 34 }),
  T('gallbladder', 'Gallbladder Removal (Cholecystectomy)', 'General Surgery', 'General Surgery', 60000, 2, ['cbc', 'lft', 'usg_abdomen'], 2, 6000, { sampleSize: 28 }),
  T('hernia', 'Hernia Repair (Mesh)', 'General Surgery', 'General Surgery', 48000, 2, ['cbc', 'blood_sugar', 'ecg'], 2, 4500, { sampleSize: 25 }),
  T('piles', 'Piles Surgery (Hemorrhoidectomy)', 'General Surgery', 'General Surgery', 35000, 1, ['cbc', 'coag'], 2, 3500, { sampleSize: 21 }),
  T('thyroid_surgery', 'Thyroid Surgery (Thyroidectomy)', 'General Surgery', 'General Surgery', 70000, 2, ['cbc', 'thyroid', 'lft', 'coag'], 2, 5000, { sampleSize: 15 }),
  // Urology / Nephrology
  T('kidney_stone', 'Kidney Stone Removal (PCNL)', 'Urology', 'Urology', 65000, 3, ['cbc', 'kft', 'urine', 'ct_abdomen'], 2, 6000, { sampleSize: 23 }),
  T('turp', 'Prostate Surgery (TURP)', 'Urology', 'Urology', 70000, 3, ['cbc', 'kft', 'psa', 'urine'], 2, 6000, { sampleSize: 18 }),
  T('dialysis', 'Dialysis Session (per sitting)', 'Urology', 'Nephrology', 2200, 0, ['kft', 'cbc'], 0, 800, { kind: 'session', sampleSize: 40 }),
  // Oncology
  T('chemo', 'Chemotherapy Cycle', 'Oncology', 'Oncology', 35000, 1, ['cbc', 'lft', 'kft'], 2, 12000, { sampleSize: 20 }),
  T('breast_surgery', 'Breast Cancer Surgery', 'Oncology', 'Oncology', 180000, 5, ['cbc', 'biopsy', 'mammography', 'ct_abdomen'], 3, 14000, { icuDays: 1, sampleSize: 13 }),
  T('radiation', 'Radiation Therapy Course (External Beam)', 'Oncology', 'Oncology', 160000, 0, ['cbc', 'ct_abdomen'], 4, 8000, { consults: 2, sampleSize: 12 }),
  // Neurology
  T('brain_tumor', 'Brain Tumor Surgery (Craniotomy)', 'Neurology', 'Neurology', 450000, 8, ['cbc', 'mri_brain', 'ct_head', 'coag'], 4, 22000, { icuDays: 3, sampleSize: 11 }),
  T('stroke', 'Stroke Management (Admission)', 'Neurology', 'Neurology', 95000, 6, ['ct_head', 'mri_brain', 'lipid', 'ecg'], 3, 12000, { icuDays: 2, sampleSize: 22 }),
  T('epilepsy', 'Epilepsy Management (Annual Package)', 'Neurology', 'Neurology', 15000, 0, ['eeg', 'mri_brain'], 4, 6000, { consults: 4, sampleSize: 17 }),
  // ENT
  T('tonsillectomy', 'Tonsillectomy', 'ENT', 'ENT', 32000, 1, ['cbc', 'coag'], 2, 3000, { sampleSize: 26 }),
  T('septoplasty', 'Septoplasty (Deviated Nasal Septum)', 'ENT', 'ENT', 45000, 1, ['cbc', 'ct_head'], 2, 3500, { sampleSize: 19 }),
  T('cochlear', 'Cochlear Implant (Single Ear)', 'ENT', 'ENT', 650000, 3, ['ct_head', 'mri_brain'], 6, 10000, { sampleSize: 9 }),
  // Dental
  T('rct', 'Root Canal Treatment (Single Tooth)', 'Dental', 'Dentistry', 6000, 0, ['xray_joint'], 2, 1500, { kind: 'daycare', sampleSize: 30 }),
  T('dental_implant', 'Dental Implant (Single Tooth)', 'Dental', 'Dentistry', 32000, 0, ['xray_joint', 'ct_head'], 2, 2000, { kind: 'daycare', sampleSize: 16 }),
  // General Medicine / Pediatrics
  T('diabetes_pkg', 'Diabetes Management Package (Annual)', 'General Medicine', 'General Physician', 8000, 0, ['hba1c', 'blood_sugar', 'lipid', 'kft'], 4, 5000, { consults: 4, sampleSize: 36 }),
  T('hypertension_pkg', 'Hypertension Management Package (Annual)', 'General Medicine', 'General Physician', 7000, 0, ['lipid', 'ecg', 'kft'], 4, 4000, { consults: 4, sampleSize: 33 }),
  T('pneumonia', 'Pneumonia Admission', 'General Medicine', 'General Physician', 38000, 4, ['cbc', 'xray_chest', 'culture'], 2, 8000, { sampleSize: 27 }),
  T('dengue', 'Dengue Management (Admission)', 'General Medicine', 'General Physician', 25000, 3, ['cbc', 'dengue', 'lft'], 2, 5000, { sampleSize: 24 }),
  T('nicu', 'Neonatal ICU Care (per day)', 'Pediatrics', 'Pediatrics', 9000, 1, ['cbc', 'blood_sugar'], 0, 2500, { kind: 'per_day', sampleSize: 21 }),
  T('vaccination', 'Child Vaccination Package (0–5 yrs)', 'Pediatrics', 'Pediatrics', 4500, 0, [], 3, 3000, { consults: 3, sampleSize: 35 }),
  T('health_checkup', 'Full Body Health Checkup', 'Diagnostics', 'General Physician', 6500, 0, ['cbc', 'blood_sugar', 'lipid', 'lft', 'kft', 'urine', 'ecg', 'xray_chest', 'thyroid'], 1, 0, { kind: 'daycare', sampleSize: 30 }),
];

/* ------------------------------------------------------------------ */
/* HOSPITALS + DOCTORS                                                 */
/* ------------------------------------------------------------------ */
let docSeq = 0;
const D = (name, specialty, qualification, experience, fee, rating, days, slots, accountEmail) => ({
  id: `doc-${++docSeq}`,
  name, specialty, qualification, experience, fee, rating, days, slots,
  accountEmail: accountEmail || null,
});

const H = (id, name, category, cityId, lat, lng, address, phone, specialties, services, beds, icuBeds, emergency, rating, reviews, waitMinutes, priceIndex, accreditation, schemes, doctors, extra = {}) => {
  const city = CITIES.find((c) => c.id === cityId);
  return {
    id, name, category, cityId, city: city.name, state: city.state, lat, lng, address, phone,
    specialties, services, beds, icuBeds, emergency, rating, reviews, waitMinutes, priceIndex,
    accreditation, schemes, doctors, verified: extra.verified ?? true,
    timings: extra.timings || 'OPD 9:00 AM – 5:00 PM · Emergency 24×7',
  };
};

const HOSPITALS = [
  // ---------------- SITAPUR (demo home city) ----------------
  H('hosp-chc-sitapur', 'CHC Sitapur Central', 'govt', 'sitapur', 27.5682, 80.6842, 'Hospital Road, Sitapur, UP 261001', '05862-242108',
    ['General Physician', 'Pediatrics', 'Obstetrics & Gynecology', 'General Surgery', 'Orthopedics', 'Ophthalmology'],
    ['24x7 Emergency', 'Lab', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Immunization', 'Ayushman Bharat PM-JAY', 'Teleconsultation'],
    30, 4, true, 4.1, 412, 25, 0.3, 'NABH Entry Level', ['PM-JAY', 'State Schemes'],
    [
      D('Dr. Rajesh Sharma', 'General Physician', 'MD (General Medicine)', 14, 200, 4.6, 'Mon–Sat', ['09:00', '10:30', '12:00', '16:00'], 'doctor@test.com'),
      D('Dr. Ananya Gupta', 'Pediatrics', 'MD (Pediatrics)', 9, 250, 4.7, 'Mon, Wed, Fri', ['10:00', '11:30', '15:00'], 'ananya.gupta@sehatsaarthi.gov.in'),
      D('Dr. Priya Verma', 'Obstetrics & Gynecology', 'MS (OBG)', 11, 250, 4.5, 'Tue, Thu, Sat', ['10:00', '12:00', '15:30'], 'priya.verma@sehatsaarthi.gov.in'),
      D('Dr. S. K. Mishra', 'General Surgery', 'MS (General Surgery)', 18, 300, 4.4, 'Mon, Thu', ['09:30', '11:30'], null),
    ], { verified: true }),

  H('hosp-dist-sitapur', 'District Hospital Sitapur', 'govt', 'sitapur', 27.5628, 80.6779, 'Civil Lines, Sitapur, UP 261001', '05862-243108',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Neurology', 'Urology', 'Obstetrics & Gynecology', 'Pediatrics', 'Ophthalmology'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Pharmacy', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    120, 12, true, 4.2, 958, 35, 0.34, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. Vikramaditya Rathore', 'Cardiology', 'DM (Cardiology)', 16, 350, 4.6, 'Mon, Wed, Fri', ['10:00', '12:00', '16:30'], 'vikram.rathore@sehatsaarthi.gov.in'),
      D('Dr. A. K. Srivastava', 'Orthopedics', 'MS (Orthopedics)', 20, 300, 4.3, 'Tue, Thu, Sat', ['09:30', '11:30', '15:00'], null),
      D('Dr. Meena Tiwari', 'Ophthalmology', 'MS (Ophthalmology)', 12, 250, 4.5, 'Mon–Fri', ['09:00', '11:00', '14:30'], null),
      D('Dr. R. P. Yadav', 'Urology', 'MCh (Urology)', 15, 350, 4.2, 'Wed, Sat', ['10:00', '12:30'], null),
    ]),

  H('hosp-sitapur-care', 'Sitapur Care Multispeciality Hospital', 'private', 'sitapur', 27.5715, 80.6895, 'Eye Hospital Road, Sitapur, UP 261001', '05862-245600',
    ['General Physician', 'Cardiology', 'Orthopedics', 'Obstetrics & Gynecology', 'Pediatrics', 'General Surgery', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Lab', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Day Care Surgery', 'Cashless Insurance', 'Teleconsultation'],
    80, 10, true, 4.4, 624, 20, 0.86, 'NABH', ['PM-JAY', 'CGHS', 'Insurance'],
    [
      D('Dr. Nitin Agarwal', 'Cardiology', 'MD, DM (Cardiology)', 13, 600, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Shalini Pandey', 'Obstetrics & Gynecology', 'MS (OBG)', 10, 500, 4.7, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
      D('Dr. Rohit Verma', 'Orthopedics', 'MS (Orthopedics)', 11, 550, 4.4, 'Mon, Wed, Fri', ['10:30', '13:00', '17:30'], null),
      D('Dr. Pooja Singh', 'Pediatrics', 'MD (Pediatrics)', 7, 450, 4.6, 'Tue, Thu, Sat', ['10:00', '12:00', '16:30'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  H('hosp-sitapur-akanksha', 'Akanksha Nursing Home', 'trust', 'sitapur', 27.5596, 80.6712, 'Lakhimpur Road, Sitapur, UP 261001', '05862-247100',
    ['General Physician', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology'],
    ['Lab', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Day Care Surgery', 'Ayushman Bharat PM-JAY'],
    45, 4, false, 4.0, 287, 15, 0.6, 'NABH Entry Level', ['PM-JAY', 'State Schemes'],
    [
      D('Dr. Suresh Chandra', 'General Physician', 'MBBS, MD', 22, 300, 4.4, 'Mon–Sat', ['09:00', '11:00', '17:00'], null),
      D('Dr. Nisha Srivastava', 'Obstetrics & Gynecology', 'DGO', 14, 350, 4.3, 'Mon, Wed, Fri', ['10:00', '12:00'], null),
      D('Dr. Amit Kumar', 'Orthopedics', 'MS (Orthopedics)', 8, 400, 4.1, 'Tue, Thu, Sat', ['10:30', '12:30'], null),
    ], { timings: 'OPD 9:00 AM – 6:00 PM' }),

  H('hosp-sitapur-eye', 'Sitapur Netra Eye & Dental Centre', 'private', 'sitapur', 27.5738, 80.6801, 'Station Road, Sitapur, UP 261001', '05862-248900',
    ['Ophthalmology', 'Dentistry', 'ENT'],
    ['Day Care Surgery', 'Lab', 'Pharmacy', 'Optical', 'Cashless Insurance'],
    18, 0, false, 4.3, 198, 10, 0.8, 'NABH Entry Level', ['Insurance'],
    [
      D('Dr. Kavita Joshi', 'Ophthalmology', 'MS (Ophthalmology)', 15, 400, 4.7, 'Mon–Sat', ['09:30', '11:00', '16:00'], null),
      D('Dr. Mohit Bansal', 'Dentistry', 'MDS (Prosthodontics)', 9, 300, 4.5, 'Mon–Sat', ['10:00', '12:00', '17:00'], null),
      D('Dr. S. N. Tripathi', 'ENT', 'MS (ENT)', 17, 400, 4.4, 'Tue, Thu, Sat', ['10:00', '12:30'], null),
    ], { timings: 'OPD 9:30 AM – 7:00 PM' }),

  // ---------------- LUCKNOW ----------------
  H('hosp-kgm-lucknow', 'King George Medical University (KGMU)', 'govt', 'lucknow', 26.8698, 80.9126, 'Shah Mina Road, Chowk, Lucknow, UP 226003', '0522-2257540',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Trauma Care', 'Teleconsultation'],
    2500, 120, true, 4.3, 3120, 60, 0.3, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. Alok Nath', 'Cardiology', 'DM (Cardiology)', 21, 400, 4.6, 'Mon, Wed, Fri', ['09:00', '11:30'], null),
      D('Dr. Ritu Khanna', 'Oncology', 'DM (Medical Oncology)', 15, 500, 4.5, 'Tue, Thu', ['10:00', '12:00'], null),
      D('Dr. S. P. Singh', 'Neurology', 'DM (Neurology)', 19, 450, 4.4, 'Mon, Thu', ['09:30', '12:00'], null),
      D('Dr. Neha Rastogi', 'Pediatrics', 'MD (Pediatrics)', 11, 350, 4.5, 'Mon–Sat', ['09:00', '11:00', '15:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-sgpg-lucknow', 'Sanjay Gandhi Postgraduate Institute (SGPGI)', 'govt', 'lucknow', 26.7452, 80.9395, 'Raebareli Road, Lucknow, UP 226014', '0522-2494000',
    ['Cardiology', 'Oncology', 'Neurology', 'Nephrology', 'Urology', 'General Surgery', 'Orthopedics', 'Endocrinology'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Teleconsultation'],
    900, 80, true, 4.5, 2240, 50, 0.35, 'NABH', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. Anurag Mishra', 'Nephrology', 'DM (Nephrology)', 18, 450, 4.6, 'Mon, Wed', ['09:30', '11:30'], null),
      D('Dr. Shalini Kapoor', 'Oncology', 'DM (Medical Oncology)', 14, 550, 4.6, 'Tue, Fri', ['10:00', '12:30'], null),
      D('Dr. D. K. Srivastava', 'Neurology', 'DM (Neurology)', 22, 500, 4.5, 'Wed, Sat', ['09:00', '11:00'], null),
    ], { timings: 'OPD 9:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-apollo-lucknow', 'Apollo Medics Super Speciality Hospital', 'premium', 'lucknow', 26.8521, 81.0, 'Kanpur Road, LDA Colony, Lucknow, UP 226012', '0522-6789000',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry', 'Endocrinology'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Radiation Therapy', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation', 'International Desk'],
    350, 45, true, 4.5, 1890, 15, 1.55, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Kunal Sethi', 'Cardiology', 'DM (Cardiology)', 17, 900, 4.7, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Megha Malhotra', 'Oncology', 'DM (Medical Oncology)', 12, 1000, 4.6, 'Mon, Wed, Fri', ['10:30', '13:00'], null),
      D('Dr. Anil Kapoor', 'Orthopedics', 'MS (Orthopedics)', 20, 900, 4.5, 'Tue, Thu, Sat', ['10:00', '12:00', '16:30'], null),
      D('Dr. Shruti Agarwal', 'Obstetrics & Gynecology', 'MRCOG', 13, 850, 4.7, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  H('hosp-cims-lucknow', 'CIMS Multi-Speciality Hospital', 'private', 'lucknow', 26.8121, 80.9235, 'Gomti Nagar, Vibhuti Khand, Lucknow, UP 226010', '0522-2726000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Urology', 'ENT', 'Ophthalmology', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Lab', 'CT Scan', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Dialysis', 'Cashless Insurance', 'Teleconsultation'],
    180, 24, true, 4.3, 1105, 25, 1.05, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Ashish Tandon', 'Cardiology', 'MD, DM', 15, 700, 4.5, 'Mon, Wed, Fri', ['10:00', '12:30', '17:00'], null),
      D('Dr. Swati Bhardwaj', 'Pediatrics', 'MD (Pediatrics)', 10, 600, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
      D('Dr. Rakesh Yadav', 'General Surgery', 'MS (General Surgery)', 18, 650, 4.4, 'Tue, Thu, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 9:00 AM – 7:00 PM · Emergency 24×7' }),

  // ---------------- KANPUR ----------------
  H('hosp-hallett-kanpur', 'Hallet Hospital (GSVM Medical College)', 'govt', 'kanpur', 26.4732, 80.3225, 'Swaroop Nagar, Kanpur, UP 208002', '0512-2535555',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Neurology', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1100, 60, true, 4.1, 1420, 55, 0.32, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. P. K. Bajpai', 'Cardiology', 'DM (Cardiology)', 20, 400, 4.4, 'Mon, Thu', ['09:30', '11:30'], null),
      D('Dr. Suman Lata', 'Obstetrics & Gynecology', 'MS (OBG)', 16, 350, 4.3, 'Tue, Fri', ['10:00', '12:00'], null),
      D('Dr. R. K. Gupta', 'Orthopedics', 'MS (Orthopedics)', 19, 350, 4.2, 'Wed, Sat', ['09:30', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-kanpur-regency', 'Regency Hospital Kanpur', 'private', 'kanpur', 26.4588, 80.3388, 'Sarvodaya Nagar, Kanpur, UP 208005', '0512-2555111',
    ['General Physician', 'Cardiology', 'Orthopedics', 'Oncology', 'Urology', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    160, 20, true, 4.4, 870, 20, 0.95, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Sanjay Mehrotra', 'Cardiology', 'DM (Cardiology)', 16, 700, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Anjali Saxena', 'Pediatrics', 'MD (Pediatrics)', 12, 550, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
      D('Dr. Vivek Awasthi', 'Orthopedics', 'MS (Orthopedics)', 14, 650, 4.4, 'Tue, Thu, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  H('hosp-rama-kanpur', 'Rama Hospital & Research Centre', 'trust', 'kanpur', 26.4891, 80.2991, 'Mandhana, Kanpur, UP 209217', '0512-2573000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics'],
    ['24x7 Emergency', 'ICU', 'Lab', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Ayushman Bharat PM-JAY'],
    140, 12, true, 4.0, 342, 30, 0.58, 'NABH Entry Level', ['PM-JAY', 'State Schemes', 'Insurance'],
    [
      D('Dr. R. C. Verma', 'General Physician', 'MD (Medicine)', 24, 250, 4.3, 'Mon–Sat', ['09:00', '11:30'], null),
      D('Dr. Anuradha Singh', 'Obstetrics & Gynecology', 'MS (OBG)', 13, 350, 4.4, 'Mon, Wed, Fri', ['10:00', '12:00'], null),
    ], { timings: 'OPD 9:00 AM – 5:00 PM · Emergency 24×7' }),

  // ---------------- VARANASI ----------------
  H('hosp-bhu-varanasi', 'Sir Sunderlal Hospital (BHU)', 'govt', 'varanasi', 25.267, 82.9915, 'Banaras Hindu University, Varanasi, UP 221005', '0542-2367568',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Teleconsultation'],
    1800, 90, true, 4.3, 1980, 50, 0.33, 'NABH', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. A. K. Pandey', 'Cardiology', 'DM (Cardiology)', 21, 400, 4.5, 'Mon, Wed, Fri', ['09:30', '11:30'], null),
      D('Dr. Vandana Mishra', 'Oncology', 'DM (Medical Oncology)', 13, 450, 4.4, 'Tue, Thu', ['10:00', '12:00'], null),
      D('Dr. S. K. Tiwari', 'Neurology', 'DM (Neurology)', 18, 400, 4.4, 'Mon, Thu', ['09:30', '11:30'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-heritage-varanasi', 'Heritage Hospitals Varanasi', 'private', 'varanasi', 25.3085, 82.9752, 'Lanka, Varanasi, UP 221005', '0542-2361000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'Oncology', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Urology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    220, 26, true, 4.4, 1320, 20, 1.0, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Manish Tiwari', 'Cardiology', 'DM (Cardiology)', 15, 750, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Rashmi Singh', 'Obstetrics & Gynecology', 'MS (OBG)', 12, 650, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
      D('Dr. Deepak Chaturvedi', 'Orthopedics', 'MS (Orthopedics)', 14, 700, 4.4, 'Tue, Thu, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- PRAYAGRAJ ----------------
  H('hosp-srn-prayagraj', 'Swaroop Rani Nehru Hospital (MLN Medical College)', 'govt', 'prayagraj', 25.446, 81.8382, 'Lowther Road, Prayagraj, UP 211001', '0532-2421555',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Ophthalmology', 'Neurology'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'Lab', 'Dialysis', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    950, 50, true, 4.1, 1105, 50, 0.31, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. U. N. Singh', 'General Physician', 'MD (Medicine)', 22, 300, 4.3, 'Mon–Sat', ['09:00', '11:00'], null),
      D('Dr. Shalini Kesari', 'Obstetrics & Gynecology', 'MS (OBG)', 14, 300, 4.3, 'Mon, Wed, Fri', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-prayagraj-sanjeevani', 'Sanjeevani Multispeciality Hospital', 'private', 'prayagraj', 25.4545, 81.8322, 'Civil Lines, Prayagraj, UP 211001', '0532-2566000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'ENT', 'Dentistry', 'Ophthalmology'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Lab', 'CT Scan', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Dialysis', 'Cashless Insurance', 'Teleconsultation'],
    120, 14, true, 4.3, 640, 20, 0.9, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Amit Srivastava', 'Cardiology', 'MD, DM', 13, 650, 4.5, 'Mon, Wed, Fri', ['10:00', '12:30', '17:00'], null),
      D('Dr. Neelam Yadav', 'Pediatrics', 'MD (Pediatrics)', 9, 500, 4.5, 'Tue, Thu, Sat', ['10:00', '12:00', '16:30'], null),
    ], { timings: 'OPD 9:00 AM – 7:00 PM · Emergency 24×7' }),

  // ---------------- GORAKHPUR ----------------
  H('hosp-brd-gorakhpur', 'BRD Medical College Hospital', 'govt', 'gorakhpur', 26.7421, 83.381, 'Medical College Road, Gorakhpur, UP 273013', '0551-2343000',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1500, 80, true, 4.2, 1750, 55, 0.3, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. B. K. Singh', 'Cardiology', 'DM (Cardiology)', 18, 400, 4.4, 'Mon, Thu', ['09:30', '11:30'], null),
      D('Dr. S. N. Pandey', 'Oncology', 'DM (Medical Oncology)', 12, 450, 4.3, 'Tue, Fri', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-gorakhpur-fatimaa', 'Fatima Hospital Gorakhpur', 'private', 'gorakhpur', 26.7601, 83.3723, 'Golghar, Gorakhpur, UP 273001', '0551-2334000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Urology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Pharmacy', 'Dialysis', 'Cashless Insurance', 'Teleconsultation'],
    130, 16, true, 4.3, 760, 20, 0.88, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Rizwan Ahmad', 'Cardiology', 'MD, DM', 14, 600, 4.5, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Sarita Pandey', 'Obstetrics & Gynecology', 'MS (OBG)', 11, 500, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- AGRA ----------------
  H('hosp-sn-agra', 'SN Medical College Hospital (Agra)', 'govt', 'agra', 27.1803, 78.0096, 'Hospital Road, Agra, UP 282002', '0562-2826000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Ophthalmology', 'Neurology', 'Urology'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1300, 70, true, 4.1, 1520, 55, 0.32, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. R. K. Sharma', 'Cardiology', 'DM (Cardiology)', 17, 400, 4.4, 'Mon, Wed, Fri', ['09:30', '11:30'], null),
      D('Dr. Meenakshi Jain', 'Obstetrics & Gynecology', 'MS (OBG)', 15, 350, 4.4, 'Tue, Thu', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-agra-pushpanjali', 'Pushpanjali Hospital & Research Centre', 'private', 'agra', 27.1986, 78.0116, 'Delhi Gate, Agra, UP 282002', '0562-4030000',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    210, 24, true, 4.4, 1180, 20, 0.98, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Sanjay Gupta', 'Cardiology', 'DM (Cardiology)', 16, 700, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Nidhi Sharma', 'Pediatrics', 'MD (Pediatrics)', 10, 550, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
      D('Dr. Pankaj Mittal', 'Orthopedics', 'MS (Orthopedics)', 15, 650, 4.5, 'Tue, Thu, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- MEERUT ----------------
  H('hosp-meerut-medical', 'LLRM Medical College Hospital', 'govt', 'meerut', 28.9846, 77.7042, 'Garh Road, Meerut, UP 250002', '0121-2763700',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Ophthalmology', 'Neurology'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'Lab', 'Dialysis', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1000, 55, true, 4.1, 980, 50, 0.33, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. V. K. Sharma', 'General Physician', 'MD (Medicine)', 21, 300, 4.3, 'Mon–Sat', ['09:00', '11:00'], null),
      D('Dr. Poonam Rani', 'Obstetrics & Gynecology', 'MS (OBG)', 13, 300, 4.3, 'Mon, Wed, Fri', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-meerut-venkateshwar', 'Venkateshwar Hospital Meerut', 'private', 'meerut', 28.9641, 77.7255, 'Shastri Nagar, Meerut, UP 250004', '0121-4004000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'Oncology', 'Urology', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    170, 20, true, 4.4, 830, 20, 0.96, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Rajat Aggarwal', 'Cardiology', 'DM (Cardiology)', 14, 700, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Shweta Goel', 'Obstetrics & Gynecology', 'MS (OBG)', 11, 600, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- BAREILLY ----------------
  H('hosp-bareilly-rml', 'SRMS Institute of Medical Sciences', 'trust', 'bareilly', 28.3702, 79.4331, 'Ram Murti Puram, Bareilly, UP 243202', '0581-2582000',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    620, 50, true, 4.4, 1290, 20, 0.66, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. S. K. Agarwal', 'Cardiology', 'DM (Cardiology)', 19, 500, 4.6, 'Mon, Wed, Fri', ['09:30', '11:30'], null),
      D('Dr. Ritu Srivastava', 'Oncology', 'DM (Medical Oncology)', 12, 550, 4.5, 'Tue, Thu', ['10:00', '12:00'], null),
      D('Dr. Mohit Verma', 'Orthopedics', 'MS (Orthopedics)', 13, 500, 4.5, 'Mon–Sat', ['10:00', '12:00', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 5:00 PM · Emergency 24×7' }),

  H('hosp-bareilly-dist', 'District Hospital Bareilly', 'govt', 'bareilly', 28.3642, 79.4215, 'Civil Lines, Bareilly, UP 243001', '0581-2566000',
    ['General Physician', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Ophthalmology'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'Lab', 'X-Ray', 'Ultrasound', 'Ayushman Bharat PM-JAY'],
    320, 14, true, 4.0, 540, 40, 0.3, 'NABH Entry Level', ['PM-JAY', 'State Schemes'],
    [
      D('Dr. Dinesh Chandra', 'General Physician', 'MD (Medicine)', 18, 250, 4.2, 'Mon–Sat', ['09:00', '11:00'], null),
      D('Dr. Seema Pandey', 'Obstetrics & Gynecology', 'MS (OBG)', 12, 250, 4.2, 'Mon, Wed, Fri', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  // ---------------- JHANSI ----------------
  H('hosp-jhansi-mlbm', 'Maharani Laxmi Bai Medical College', 'govt', 'jhansi', 25.4528, 78.5702, 'Kanpur Road, Jhansi, UP 284001', '0510-2440500',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Ophthalmology', 'Neurology'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'Lab', 'Dialysis', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    850, 45, true, 4.1, 720, 45, 0.31, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. R. S. Rathore', 'Cardiology', 'DM (Cardiology)', 16, 350, 4.3, 'Mon, Thu', ['09:30', '11:30'], null),
      D('Dr. Anshu Gupta', 'Pediatrics', 'MD (Pediatrics)', 10, 300, 4.4, 'Tue, Fri', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-jhansi-sparsh', 'Sparsh Multispeciality Hospital Jhansi', 'private', 'jhansi', 25.4412, 78.5635, 'Elite Crossing, Jhansi, UP 284003', '0510-2444000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'ENT', 'Dentistry', 'Ophthalmology'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Lab', 'CT Scan', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Dialysis', 'Cashless Insurance', 'Teleconsultation'],
    110, 12, true, 4.3, 580, 20, 0.88, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Gaurav Jain', 'Cardiology', 'MD, DM', 12, 600, 4.5, 'Mon, Wed, Fri', ['10:00', '12:30', '17:00'], null),
      D('Dr. Priyanka Soni', 'Obstetrics & Gynecology', 'MS (OBG)', 10, 500, 4.5, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 7:00 PM · Emergency 24×7' }),

  // ---------------- AYODHYA ----------------
  H('hosp-ayodhya-dist', 'District Hospital Ayodhya', 'govt', 'ayodhya', 26.7912, 82.2005, 'Civil Lines, Ayodhya, UP 224123', '05278-232100',
    ['General Physician', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Ophthalmology'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'Lab', 'X-Ray', 'Ultrasound', 'Ayushman Bharat PM-JAY'],
    280, 12, true, 4.0, 360, 35, 0.29, 'NABH Entry Level', ['PM-JAY', 'State Schemes'],
    [
      D('Dr. Ram Prakash', 'General Physician', 'MD (Medicine)', 19, 200, 4.3, 'Mon–Sat', ['09:00', '11:00'], null),
      D('Dr. Suman Verma', 'Obstetrics & Gynecology', 'MS (OBG)', 11, 200, 4.2, 'Mon, Wed, Fri', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-ayodhya-shrine', 'Shrine Multispeciality Hospital', 'private', 'ayodhya', 26.7982, 82.1942, 'Faizabad Road, Ayodhya, UP 224001', '05278-245000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'Lab', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    90, 10, true, 4.2, 410, 20, 0.84, 'NABH Entry Level', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Anil Pandey', 'Cardiology', 'MD, DM', 13, 550, 4.4, 'Mon, Wed, Fri', ['10:00', '12:30', '17:00'], null),
      D('Dr. Rekha Singh', 'Pediatrics', 'MD (Pediatrics)', 9, 450, 4.4, 'Tue, Thu, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 9:00 AM – 7:00 PM · Emergency 24×7' }),

  // ---------------- PATNA ----------------
  H('hosp-patna-aiims', 'AIIMS Patna', 'govt', 'patna', 25.5618, 85.0407, 'Phulwari Sharif, Patna, Bihar 801507', '0612-2451000',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Teleconsultation'],
    750, 60, true, 4.4, 2640, 45, 0.34, 'NABH', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. Awadhesh Kumar', 'Cardiology', 'DM (Cardiology)', 18, 450, 4.5, 'Mon, Wed, Fri', ['09:30', '11:30'], null),
      D('Dr. Pallavi Sinha', 'Oncology', 'DM (Medical Oncology)', 12, 500, 4.5, 'Tue, Thu', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-patna-paras', 'Paras HMRI Hospital Patna', 'premium', 'patna', 25.6127, 85.0824, 'Raja Bazar, Patna, Bihar 800014', '0612-7107107',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Radiation Therapy', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    280, 36, true, 4.4, 980, 15, 1.45, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Sandeep Kumar', 'Cardiology', 'DM (Cardiology)', 16, 850, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Nitu Kumari', 'Obstetrics & Gynecology', 'MRCOG', 11, 750, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- INDORE ----------------
  H('hosp-indore-choithram', 'Choithram Hospital & Research Centre', 'trust', 'indore', 22.7086, 75.8648, 'Manik Bagh Road, Indore, MP 452014', '0731-2361111',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    320, 28, true, 4.3, 760, 20, 0.68, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Rajesh Sethi', 'Cardiology', 'DM (Cardiology)', 17, 550, 4.5, 'Mon, Wed, Fri', ['10:00', '12:30'], null),
      D('Dr. Anita Jain', 'Ophthalmology', 'MS (Ophthalmology)', 14, 450, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 6:00 PM · Emergency 24×7' }),

  H('hosp-indore-bombay', 'Bombay Hospital Indore', 'private', 'indore', 22.7244, 75.8835, 'Vijay Nagar, Indore, MP 452010', '0731-2555555',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    190, 22, true, 4.4, 1040, 20, 1.0, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Manish Agrawal', 'Cardiology', 'DM (Cardiology)', 15, 700, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Shweta Deshmukh', 'Obstetrics & Gynecology', 'MS (OBG)', 11, 600, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- BHOPAL ----------------
  H('hosp-bhopal-aiims', 'AIIMS Bhopal', 'govt', 'bhopal', 23.207, 77.458, 'Saket Nagar, Bhopal, MP 462020', '0755-2672350',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Teleconsultation'],
    700, 55, true, 4.4, 1980, 45, 0.34, 'NABH', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. P. K. Pandey', 'Cardiology', 'DM (Cardiology)', 19, 450, 4.5, 'Mon, Wed, Fri', ['09:30', '11:30'], null),
      D('Dr. Ritu Shrivastava', 'Oncology', 'DM (Medical Oncology)', 12, 500, 4.5, 'Tue, Thu', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-bhopal-narmada', 'Narmada Hospital Bhopal', 'private', 'bhopal', 23.2328, 77.4272, 'Kolar Road, Bhopal, MP 462042', '0755-4080000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'ENT', 'Dentistry', 'Ophthalmology'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Lab', 'CT Scan', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Dialysis', 'Cashless Insurance', 'Teleconsultation'],
    130, 14, true, 4.2, 520, 20, 0.9, 'NABH Entry Level', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Sanjay Malviya', 'Cardiology', 'MD, DM', 13, 600, 4.4, 'Mon, Wed, Fri', ['10:00', '12:30', '17:00'], null),
      D('Dr. Neha Tiwari', 'Pediatrics', 'MD (Pediatrics)', 9, 450, 4.5, 'Tue, Thu, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 9:00 AM – 7:00 PM · Emergency 24×7' }),

  // ---------------- NAGPUR ----------------
  H('hosp-nagpur-gmc', 'Government Medical College & Hospital Nagpur', 'govt', 'nagpur', 21.1396, 79.0868, 'Hanuman Nagar, Nagpur, MH 440003', '0712-2701640',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1400, 80, true, 4.2, 1560, 50, 0.33, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. V. R. Deshpande', 'Cardiology', 'DM (Cardiology)', 20, 400, 4.5, 'Mon, Thu', ['09:30', '11:30'], null),
      D('Dr. S. A. Khan', 'Orthopedics', 'MS (Orthopedics)', 17, 350, 4.4, 'Tue, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-nagpur-orange', 'Orange City Hospital & Research Institute', 'private', 'nagpur', 21.1277, 79.0662, 'Khamla Road, Nagpur, MH 440015', '0712-6634600',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    200, 24, true, 4.4, 910, 20, 0.98, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Ashish Deshmukh', 'Cardiology', 'DM (Cardiology)', 15, 700, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Sneha Kulkarni', 'Obstetrics & Gynecology', 'MS (OBG)', 11, 600, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- JAIPUR ----------------
  H('hosp-jaipur-sms', 'Sawai Man Singh (SMS) Hospital', 'govt', 'jaipur', 26.9082, 75.8141, 'JLN Marg, Jaipur, RJ 302004', '0141-2560291',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1600, 90, true, 4.2, 1890, 55, 0.32, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. R. K. Sharma', 'Cardiology', 'DM (Cardiology)', 18, 400, 4.4, 'Mon, Wed, Fri', ['09:30', '11:30'], null),
      D('Dr. Sunita Meena', 'Pediatrics', 'MD (Pediatrics)', 11, 350, 4.4, 'Tue, Thu', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-jaipur-fortis', 'Fortis Escorts Hospital Jaipur', 'premium', 'jaipur', 26.8438, 75.8075, 'Jawahar Lal Nehru Marg, Malviya Nagar, Jaipur, RJ 302017', '0141-2547000',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry', 'Endocrinology'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Radiation Therapy', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    280, 36, true, 4.5, 1420, 15, 1.5, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Sameer Jain', 'Cardiology', 'DM (Cardiology)', 16, 900, 4.7, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Ritu Agarwal', 'Oncology', 'DM (Medical Oncology)', 13, 950, 4.6, 'Mon, Wed, Fri', ['10:30', '13:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- JODHPUR ----------------
  H('hosp-jodhpur-mdm', 'Dr. S. N. Medical College (MDM) Hospital', 'govt', 'jodhpur', 26.2576, 73.0142, 'Residency Road, Jodhpur, RJ 342001', '0291-2434400',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1300, 70, true, 4.1, 1120, 50, 0.31, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. K. L. Meena', 'Cardiology', 'DM (Cardiology)', 17, 350, 4.3, 'Mon, Thu', ['09:30', '11:30'], null),
      D('Dr. Poonam Rathore', 'Obstetrics & Gynecology', 'MS (OBG)', 13, 300, 4.3, 'Tue, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-jodhpur-medipulse', 'Medipulse Hospital Jodhpur', 'private', 'jodhpur', 26.2389, 73.0243, 'Basni, Jodhpur, RJ 342005', '0291-2726000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Urology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Lab', 'CT Scan', 'MRI', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Dialysis', 'Cashless Insurance', 'Teleconsultation'],
    120, 14, true, 4.3, 490, 20, 0.9, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Vikram Singh', 'Cardiology', 'MD, DM', 12, 600, 4.5, 'Mon, Wed, Fri', ['10:00', '12:30', '17:00'], null),
      D('Dr. Anita Choudhary', 'Pediatrics', 'MD (Pediatrics)', 9, 450, 4.5, 'Tue, Thu, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 9:00 AM – 7:00 PM · Emergency 24×7' }),

  // ---------------- RAIPUR ----------------
  H('hosp-raipur-aiims', 'AIIMS Raipur', 'govt', 'raipur', 21.2452, 81.6048, 'GE Road, Tatibandh, Raipur, CG 492099', '0771-2573333',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Teleconsultation'],
    800, 60, true, 4.4, 1720, 45, 0.34, 'NABH', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. A. K. Sahu', 'Cardiology', 'DM (Cardiology)', 18, 450, 4.5, 'Mon, Wed, Fri', ['09:30', '11:30'], null),
      D('Dr. Shalini Sahu', 'Oncology', 'DM (Medical Oncology)', 11, 500, 4.4, 'Tue, Thu', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-raipur-mmi', 'MMI Narayana Multispeciality Hospital', 'private', 'raipur', 21.2338, 81.6337, 'Devendra Nagar, Raipur, CG 492001', '0771-4244000',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    180, 20, true, 4.4, 810, 20, 0.96, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Rakesh Sahu', 'Cardiology', 'DM (Cardiology)', 14, 700, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Neetu Agrawal', 'Obstetrics & Gynecology', 'MS (OBG)', 11, 600, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- RANCHI ----------------
  H('hosp-ranchi-rims', 'Rajendra Institute of Medical Sciences (RIMS)', 'govt', 'ranchi', 23.3572, 85.3222, 'Bariatu Road, Ranchi, JH 834009', '0651-2545454',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1200, 70, true, 4.2, 1340, 50, 0.31, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. S. K. Munda', 'Cardiology', 'DM (Cardiology)', 17, 400, 4.4, 'Mon, Thu', ['09:30', '11:30'], null),
      D('Dr. Anima Kumari', 'Pediatrics', 'MD (Pediatrics)', 10, 300, 4.4, 'Tue, Fri', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-ranchi-orchid', 'Orchid Medical Centre', 'private', 'ranchi', 23.3662, 85.3252, 'Bariatu Road, Ranchi, JH 834009', '0651-2544000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Urology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Lab', 'CT Scan', 'MRI', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Dialysis', 'Cashless Insurance', 'Teleconsultation'],
    130, 14, true, 4.3, 560, 20, 0.9, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Rajesh Ranjan', 'Cardiology', 'MD, DM', 13, 600, 4.5, 'Mon, Wed, Fri', ['10:00', '12:30', '17:00'], null),
      D('Dr. Kavita Kumari', 'Obstetrics & Gynecology', 'MS (OBG)', 10, 500, 4.5, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 7:00 PM · Emergency 24×7' }),

  // ---------------- GUWAHATI ----------------
  H('hosp-guwahati-gmc', 'Gauhati Medical College Hospital', 'govt', 'guwahati', 26.1446, 91.7512, 'Bhangagarh, Guwahati, AS 781032', '0361-2131000',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1500, 85, true, 4.2, 1610, 55, 0.33, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. D. K. Bora', 'Cardiology', 'DM (Cardiology)', 18, 400, 4.4, 'Mon, Thu', ['09:30', '11:30'], null),
      D('Dr. Rumi Das', 'Obstetrics & Gynecology', 'MS (OBG)', 12, 350, 4.4, 'Tue, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-guwahati-downtown', 'Downtown Hospital Guwahati', 'private', 'guwahati', 26.1574, 91.7706, 'GS Road, Guwahati, AS 781005', '0361-2222000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Urology', 'ENT', 'Dentistry', 'Ophthalmology'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Lab', 'CT Scan', 'MRI', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Dialysis', 'Cashless Insurance', 'Teleconsultation'],
    150, 18, true, 4.4, 720, 20, 1.0, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Partha Sharma', 'Cardiology', 'MD, DM', 14, 700, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Barnali Deka', 'Pediatrics', 'MD (Pediatrics)', 10, 550, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- DEHRADUN ----------------
  H('hosp-dehradun-synergy', 'Synergy Institute of Medical Sciences', 'trust', 'dehradun', 30.3244, 78.0436, 'Ballupur Road, Dehradun, UK 248001', '0135-2735000',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Urology', 'ENT', 'Dentistry', 'Ophthalmology'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Lab', 'CT Scan', 'MRI', 'X-Ray', 'Ultrasound', 'Pharmacy', 'Dialysis', 'Cashless Insurance', 'Teleconsultation'],
    160, 18, true, 4.3, 690, 20, 0.66, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. M. S. Negi', 'Cardiology', 'MD, DM', 15, 500, 4.5, 'Mon, Wed, Fri', ['10:00', '12:30'], null),
      D('Dr. Shailja Rawat', 'Obstetrics & Gynecology', 'MS (OBG)', 11, 450, 4.5, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 7:00 PM · Emergency 24×7' }),

  H('hosp-dehradun-max', 'Max Super Speciality Hospital Dehradun', 'premium', 'dehradun', 30.3402, 78.0554, 'Mussoorie Diversion Road, Dehradun, UK 248001', '0135-6679000',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    200, 24, true, 4.5, 960, 15, 1.5, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. Sanjay Dua', 'Cardiology', 'DM (Cardiology)', 16, 900, 4.7, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. Meenakshi Negi', 'Oncology', 'DM (Medical Oncology)', 12, 950, 4.6, 'Mon, Wed, Fri', ['10:30', '13:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- COIMBATORE ----------------
  H('hosp-coimbatore-govt', 'Coimbatore Medical College Hospital', 'govt', 'coimbatore', 11.0183, 76.9685, 'Trichy Road, Coimbatore, TN 641018', '0422-2301393',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1400, 80, true, 4.2, 1480, 50, 0.33, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. K. Senthil Kumar', 'Cardiology', 'DM (Cardiology)', 17, 400, 4.4, 'Mon, Thu', ['09:30', '11:30'], null),
      D('Dr. R. Deepa', 'Ophthalmology', 'MS (Ophthalmology)', 13, 350, 4.5, 'Tue, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-coimbatore-kg', 'Kovai Medical Center & Hospital (KMCH)', 'premium', 'coimbatore', 11.0305, 77.0022, 'Avanashi Road, Coimbatore, TN 641014', '0422-4323800',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Radiation Therapy', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    300, 40, true, 4.5, 1820, 15, 1.5, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. S. Ramesh', 'Cardiology', 'DM (Cardiology)', 18, 900, 4.7, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. P. Kavitha', 'Obstetrics & Gynecology', 'MRCOG', 12, 800, 4.7, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),

  // ---------------- MYSURU ----------------
  H('hosp-mysuru-kr', 'KR Hospital (Mysore Medical College)', 'govt', 'mysuru', 12.3076, 76.6501, 'Irwin Road, Mysuru, KA 570001', '0821-2444444',
    ['General Physician', 'Cardiology', 'Orthopedics', 'General Surgery', 'Obstetrics & Gynecology', 'Pediatrics', 'Ophthalmology', 'ENT', 'Neurology'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'Lab', 'Dialysis', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1000, 55, true, 4.2, 1080, 45, 0.34, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. H. S. Ravi', 'Cardiology', 'DM (Cardiology)', 16, 400, 4.4, 'Mon, Wed, Fri', ['09:30', '11:30'], null),
      D('Dr. M. Latha', 'Pediatrics', 'MD (Pediatrics)', 10, 300, 4.4, 'Tue, Thu', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-mysuru-jss', 'JSS Hospital Mysuru', 'trust', 'mysuru', 12.3167, 76.6265, 'MG Road, Mysuru, KA 570004', '0821-2548000',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    450, 40, true, 4.4, 920, 20, 0.68, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. S. P. Urs', 'Cardiology', 'DM (Cardiology)', 17, 550, 4.6, 'Mon, Wed, Fri', ['10:00', '12:30'], null),
      D('Dr. Rashmi Rao', 'Obstetrics & Gynecology', 'MS (OBG)', 11, 450, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 6:00 PM · Emergency 24×7' }),

  // ---------------- VIJAYAWADA ----------------
  H('hosp-vijayawada-ggh', 'Government General Hospital Vijayawada', 'govt', 'vijayawada', 16.5062, 80.648, 'Kandhari Gardens, Vijayawada, AP 520002', '0866-2571111',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT'],
    ['24x7 Emergency', 'ICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Radiation Therapy', 'Ayushman Bharat PM-JAY', 'Trauma Care'],
    1300, 75, true, 4.2, 1260, 50, 0.33, 'NABH Entry Level', ['PM-JAY', 'CGHS', 'State Schemes'],
    [
      D('Dr. K. V. Rao', 'Cardiology', 'DM (Cardiology)', 18, 400, 4.4, 'Mon, Thu', ['09:30', '11:30'], null),
      D('Dr. P. Sridevi', 'Obstetrics & Gynecology', 'MS (OBG)', 12, 350, 4.4, 'Tue, Sat', ['10:00', '12:00'], null),
    ], { timings: 'OPD 8:00 AM – 4:00 PM · Emergency 24×7' }),

  H('hosp-vijayawada-andhra', 'Andhra Hospitals Vijayawada', 'private', 'vijayawada', 16.5069, 80.648, 'MG Road, Vijayawada, AP 520002', '0866-6699999',
    ['General Physician', 'Cardiology', 'Oncology', 'Neurology', 'Orthopedics', 'Urology', 'Nephrology', 'General Surgery', 'Pediatrics', 'Obstetrics & Gynecology', 'Ophthalmology', 'ENT', 'Dentistry'],
    ['24x7 Emergency', 'ICU', 'NICU', 'Blood Bank', 'CT Scan', 'MRI', 'Lab', 'Dialysis', 'Cath Lab', 'Pharmacy', 'Cashless Insurance', 'Teleconsultation'],
    190, 22, true, 4.4, 880, 20, 0.96, 'NABH', ['CGHS', 'Insurance', 'PM-JAY'],
    [
      D('Dr. M. Prasad', 'Cardiology', 'DM (Cardiology)', 15, 700, 4.6, 'Mon–Sat', ['10:00', '12:30', '17:00'], null),
      D('Dr. K. Anitha', 'Pediatrics', 'MD (Pediatrics)', 10, 550, 4.6, 'Mon–Sat', ['09:30', '11:30', '16:00'], null),
    ], { timings: 'OPD 9:00 AM – 8:00 PM · Emergency 24×7' }),
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const cityById = Object.fromEntries(CITIES.map((c) => [c.id, c]));
const treatmentById = Object.fromEntries(TREATMENTS.map((t) => [t.id, t]));
const testById = Object.fromEntries(TESTS.map((t) => [t.id, t]));
const hospitalById = Object.fromEntries(HOSPITALS.map((h) => [h.id, h]));
const roomById = Object.fromEntries(ROOM_CATEGORIES.map((r) => [r.id, r]));
const categoryById = Object.fromEntries(HOSPITAL_CATEGORIES.map((c) => [c.id, c]));

const SPECIALTIES = Array.from(new Set(HOSPITALS.flatMap((h) => h.specialties))).sort();

const SERVICES = Array.from(new Set(HOSPITALS.flatMap((h) => h.services))).sort();

const DOCTORS = HOSPITALS.flatMap((h) =>
  h.doctors.map((d) => ({
    ...d,
    hospitalId: h.id,
    hospitalName: h.name,
    cityId: h.cityId,
    city: h.city,
    state: h.state,
    hospitalCategory: h.category,
    lat: h.lat,
    lng: h.lng,
  }))
);

module.exports = {
  DATA_SOURCES, DATASET_META, CITIES, TESTS, ROOM_CATEGORIES, HOSPITAL_CATEGORIES,
  TREATMENTS, HOSPITALS, SPECIALTIES, SERVICES, DOCTORS,
  cityById, treatmentById, testById, hospitalById, roomById, categoryById,
};
