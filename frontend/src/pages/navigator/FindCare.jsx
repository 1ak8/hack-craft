import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import PageShell, { Spinner, ErrorBox } from '../../components/navigator/PageShell';
import {
  getMeta, getHospitals, getHospital, getNearbyOsm, createBooking,
  rankHospitalsML4, getHospitalReviews, submitHospitalReview, withdrawHospitalReview, reportHospitalReview, appealHospitalReview,
  inr, fmtDate,
} from '../../services/navigator';
import { CATEGORY_STYLE } from '../../components/navigator/ui';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const pinIcon = (color, symbol, active = false) => L.divIcon({
  className: 'ss-pin',
  html: `<div style="position:relative;width:30px;height:38px;transform:translate(-50%,-100%);${active ? 'filter:drop-shadow(0 0 6px rgba(13,148,136,.9));' : ''}">
    <svg viewBox="0 0 30 38" width="30" height="38"><path d="M15 0C6.7 0 0 6.7 0 15c0 10.5 15 23 15 23s15-12.5 15-23C30 6.7 23.3 0 15 0z" fill="${color}" stroke="#fff" stroke-width="2"/></svg>
    <span style="position:absolute;left:0;top:4px;width:30px;text-align:center;font-size:14px;line-height:20px;color:#fff;font-family:'Material Symbols Outlined';">${symbol}</span>
  </div>`,
  iconSize: [30, 38],
  iconAnchor: [0, 0],
});

const youIcon = L.divIcon({
  className: 'ss-you',
  html: `<div style="width:18px;height:18px;border-radius:9999px;background:#0284c7;border:3px solid #fff;box-shadow:0 0 0 5px rgba(2,132,199,.25);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function FindCare() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [meta, setMeta] = useState(null);
  const [filters, setFilters] = useState({
    q: '',
    specialty: params.get('specialty') || '',
    cityId: params.get('city') || '',
    category: '',
    service: '',
    emergency: false,
    strictBudget: '',
    sort: params.get('specialty') ? 'ml4' : 'ml4',
  });
  const [ml4Meta, setMl4Meta] = useState(null);
  const [ml4Verification, setMl4Verification] = useState([]);
  const [ml4Excluded, setMl4Excluded] = useState(null);

  // ML5 Reviews state inside Detail Modal
  const [reviews, setReviews] = useState([]);
  const [reviewSummary, setReviewSummary] = useState(null);
  const [revForm, setRevForm] = useState({ rating: 5, title: '', comment: '' });
  const [revBusy, setRevBusy] = useState(false);
  const [revMsg, setRevMsg] = useState('');
  const [revErr, setRevErr] = useState('');
  const [origin, setOrigin] = useState(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoMsg, setGeoMsg] = useState('');

  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [compareIds, setCompareIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ss_compare') || '[]'); } catch { return []; }
  });

  const [osmOpen, setOsmOpen] = useState(false);
  const [osmLoading, setOsmLoading] = useState(false);
  const [osmData, setOsmData] = useState(null);
  const [osmErr, setOsmErr] = useState('');

  // Booking modal state
  const [booking, setBooking] = useState(null); // { doctor, date, timeSlot, type, reason, patientName, patientPhone }
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingErr, setBookingErr] = useState('');
  const [bookingDone, setBookingDone] = useState(null);

  const mapEl = useRef(null);
  const mapObj = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    getMeta().then(setMeta).catch(() => {});
  }, []);

  // Sync specialty/city from URL
  useEffect(() => {
    setFilters((f) => ({ ...f, specialty: params.get('specialty') || f.specialty, cityId: params.get('city') || f.cityId }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.get('specialty'), params.get('city')]);

  // Fetch hospitals (uses ML4 TF-IDF + Strict Eligibility Ranker when sort === 'ml4' or strictBudget is set)
  useEffect(() => {
    let alive = true;
    setLoading(true); setErr('');
    const useMl4 = filters.sort === 'ml4' || !!filters.strictBudget || filters.emergency;

    const t = setTimeout(() => {
      if (useMl4 && !filters.category && !filters.service) {
        rankHospitalsML4({
          query: filters.q.trim(),
          specialty: filters.specialty,
          cityId: filters.cityId,
          strictBudget: filters.strictBudget ? Number(filters.strictBudget) : null,
          lat: origin?.lat ?? null,
          lng: origin?.lng ?? null,
          emergencyBypass: filters.emergency,
        }).then((res) => {
          if (!alive) return;
          setHospitals(res.allEligible || []);
          setMl4Verification(res.needsVerification || []);
          setMl4Excluded(res.excludedCounts || null);
          setMl4Meta(res.modelMeta || null);
          setLoading(false);
        }).catch((e) => {
          if (!alive) return;
          setErr(e?.response?.data?.message || 'Could not rank hospitals');
          setLoading(false);
        });
      } else {
        setMl4Meta(null); setMl4Verification([]); setMl4Excluded(null);
        const query = { sort: filters.sort === 'ml4' ? 'recommended' : filters.sort };
        if (filters.q.trim()) query.q = filters.q.trim();
        if (filters.specialty) query.specialty = filters.specialty;
        if (filters.cityId) query.cityId = filters.cityId;
        if (filters.category) query.category = filters.category;
        if (filters.service) query.service = filters.service;
        if (filters.emergency) query.emergency = 'true';
        if (origin) { query.lat = origin.lat; query.lng = origin.lng; }
        getHospitals(query).then((res) => {
          if (!alive) return;
          setHospitals(res.data || []);
          setLoading(false);
        }).catch((e) => {
          if (!alive) return;
          setErr(e?.response?.data?.message || 'Could not load hospitals');
          setLoading(false);
        });
      }
    }, filters.q || filters.strictBudget ? 250 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [filters, origin]);

  // Init map
  useEffect(() => {
    if (!mapEl.current || mapObj.current) return undefined;
    const map = L.map(mapEl.current, { zoomControl: true, scrollWheelZoom: true, attributionControl: true });
    map.setView([27.566, 80.682], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors', maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapObj.current = map;
    return () => { map.remove(); mapObj.current = null; layerRef.current = null; };
  }, []);

  // Draw markers
  useEffect(() => {
    const map = mapObj.current; const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const bounds = [];

    if (origin) {
      L.marker([origin.lat, origin.lng], { icon: youIcon, zIndexOffset: 1000 }).addTo(layer).bindPopup('<b>Your location</b>');
      bounds.push([origin.lat, origin.lng]);
    }
    hospitals.forEach((h) => {
      const c = CATEGORY_STYLE[h.category]?.color || '#0d9488';
      const icon = pinIcon(h.flagged ? '#9f1239' : c, h.flagged ? 'flag' : (h.emergency ? 'emergency' : 'local_hospital'), h.id === selectedId);
      const m = L.marker([h.lat, h.lng], { icon }).addTo(layer);
      m.bindPopup(
        `<div style="min-width:190px;font-family:'Plus Jakarta Sans',sans-serif;">
          <div style="font-weight:800;font-size:13px;color:#0f172a;line-height:1.25;">${esc(h.name)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">${esc(h.categoryName)} · ${esc(h.city)} · ★ ${h.rating}</div>
          ${h.distanceKm != null ? `<div style="font-size:11px;color:#0f766e;font-weight:700;margin-top:2px;">${h.distanceKm} km away</div>` : ''}
          ${h.flagged ? `<div style="font-size:11px;color:#be123c;font-weight:700;margin-top:3px;">Flagged: ${esc(h.flagReason || 'under review')}</div>` : ''}
          <div style="font-size:11px;color:#334155;margin-top:3px;">${esc(h.address)}</div>
          <div style="font-size:11px;color:#334155;">☎ ${esc(h.phone)}</div>
        </div>`,
        { maxWidth: 260 },
      );
      m.on('click', () => setSelectedId(h.id));
      bounds.push([h.lat, h.lng]);
    });

    if (osmOpen && osmData?.elements?.length) {
      osmData.elements.forEach((p) => {
        const icon = pinIcon('#7c3aed', p.kind === 'pharmacy' ? 'medication' : 'medical_services');
        L.marker([p.lat, p.lng], { icon })
          .addTo(layer)
          .bindPopup(`<div style="min-width:180px;font-family:'Plus Jakarta Sans',sans-serif;">
            <div style="font-weight:800;font-size:12.5px;color:#0f172a;">${esc(p.name)}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;text-transform:capitalize;">${esc(p.kind)} · ${p.distanceKm} km</div>
            ${p.address ? `<div style="font-size:11px;color:#334155;margin-top:2px;">${esc(p.address)}</div>` : ''}
            ${p.phone ? `<div style="font-size:11px;color:#334155;">☎ ${esc(p.phone)}</div>` : ''}
            <div style="font-size:10px;color:#94a3b8;margin-top:3px;">Source: OpenStreetMap</div>
          </div>`, { maxWidth: 250 });
      });
    }

    if (bounds.length && !selectedId) {
      try {
        if (bounds.length === 1) map.setView(bounds[0], 13);
        else map.fitBounds(bounds, { padding: [34, 34], maxZoom: 13 });
      } catch { /* ignore */ }
    }
  }, [hospitals, origin, osmOpen, osmData, selectedId]);

  // Fly to selected
  useEffect(() => {
    if (!selectedId || !mapObj.current) return;
    const h = hospitals.find((x) => x.id === selectedId);
    if (h) mapObj.current.flyTo([h.lat, h.lng], Math.max(mapObj.current.getZoom(), 13), { duration: 0.6 });
  }, [selectedId, hospitals]);

  // Load detail & ML5 reviews when selected
  const loadReviews = (id) => {
    getHospitalReviews(id).then((res) => {
      setReviews(res.data || []);
      setReviewSummary(res.summary || null);
    }).catch(() => {});
  };

  useEffect(() => {
    if (!selectedId) { setDetail(null); setReviews([]); setReviewSummary(null); return; }
    let alive = true;
    setDetailLoading(true); setRevMsg(''); setRevErr('');
    getHospital(selectedId).then((d) => { if (alive) { setDetail(d); setDetailLoading(false); } })
      .catch(() => { if (alive) setDetailLoading(false); });
    loadReviews(selectedId);
    return () => { alive = false; };
  }, [selectedId]);

  const setF = (k, v) => setFilters((f) => ({ ...f, [k]: v }));

  const applySpecialtyFromUrl = (specialty) => {
    setF('specialty', specialty);
    const next = new URLSearchParams(params);
    if (specialty) next.set('specialty', specialty); else next.delete('specialty');
    setParams(next, { replace: true });
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) { setGeoMsg('Geolocation is not supported by this browser.'); return; }
    setGeoBusy(true); setGeoMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const o = { lat: Number(pos.coords.latitude.toFixed(5)), lng: Number(pos.coords.longitude.toFixed(5)) };
        setOrigin(o);
        setFilters((f) => ({ ...f, cityId: '', sort: 'distance' }));
        setGeoBusy(false); setGeoMsg('Location detected — showing nearest facilities first.');
        mapObj.current?.flyTo([o.lat, o.lng], 12, { duration: 0.8 });
      },
      (e) => {
        setGeoBusy(false);
        setGeoMsg(e.code === 1 ? 'Location permission denied. You can still filter by city.' : 'Could not detect your location. Please try again or filter by city.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const loadOsm = async () => {
    if (!origin) { setGeoMsg('First tap "Use my location", then nearby facilities will load from OpenStreetMap.'); return; }
    setOsmOpen(true); setOsmLoading(true); setOsmErr(''); setOsmData(null);
    try {
      const data = await getNearbyOsm({ lat: origin.lat, lng: origin.lng, radius: 5000 });
      setOsmData(data);
    } catch (e) {
      setOsmErr(e?.response?.data?.message || 'OpenStreetMap is unavailable right now. Please try again.');
    } finally { setOsmLoading(false); }
  };

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : (prev.length >= 6 ? prev : [...prev, id]);
      localStorage.setItem('ss_compare', JSON.stringify(next));
      return next;
    });
  };
  const clearCompare = () => { setCompareIds([]); localStorage.removeItem('ss_compare'); };

  const openBooking = (doctor) => {
    setBookingErr(''); setBookingDone(null);
    const tomorrow = new Date(Date.now() + 86400000);
    const dstr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    setBooking({
      doctor, date: dstr, timeSlot: doctor.slots?.[0] || '10:00', type: 'in_person', reason: '',
      patientName: '', patientPhone: '',
    });
  };

  const submitBooking = async (e) => {
    e.preventDefault();
    if (!booking) return;
    setBookingBusy(true); setBookingErr('');
    try {
      const res = await createBooking({
        doctorId: booking.doctor.id, date: booking.date, timeSlot: booking.timeSlot, type: booking.type,
        reason: booking.reason, patientName: booking.patientName, patientPhone: booking.patientPhone,
      });
      setBookingDone(res);
    } catch (e2) {
      setBookingErr(e2?.response?.data?.message || 'Could not create booking. Please try again.');
    } finally { setBookingBusy(false); }
  };

  const activeFilters = useMemo(() => {
    let n = 0;
    if (filters.q) n += 1; if (filters.specialty) n += 1; if (filters.cityId) n += 1; if (filters.category) n += 1; if (filters.service) n += 1; if (filters.emergency) n += 1; if (filters.strictBudget) n += 1;
    return n;
  }, [filters]);

  const resetFilters = () => {
    setFilters({ q: '', specialty: '', cityId: '', category: '', service: '', emergency: false, strictBudget: '', sort: origin ? 'distance' : 'ml4' });
    const next = new URLSearchParams(params); next.delete('specialty'); next.delete('city'); setParams(next, { replace: true });
  };

  return (
    <PageShell
      title="Find Care"
      subtitle="Find hospitals, clinics and doctors — on the map, with filters. Also see real nearby facilities from OpenStreetMap."
      icon="local_hospital"
      actions={
        <>
          <button onClick={useMyLocation} disabled={geoBusy} className="px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black hover:bg-teal-800 disabled:opacity-60 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[17px]">{geoBusy ? 'progress_activity' : 'my_location'}</span>{geoBusy ? 'Locating…' : origin ? 'Location active' : 'Use my location'}
          </button>
          <button onClick={loadOsm} disabled={osmLoading} className="px-4 py-2.5 rounded-xl bg-white border border-violet-300 text-violet-800 text-xs font-black hover:bg-violet-50 disabled:opacity-60 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[17px]">{osmLoading ? 'progress_activity' : 'travel_explore'}</span>{osmLoading ? 'Loading OSM…' : 'Nearby (OpenStreetMap)'}
          </button>
        </>
      }
    >
      {geoMsg && (
        <div className="mb-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-bold text-sky-800 flex items-center gap-2">
          <span className="material-symbols-outlined text-[17px]">info</span>{geoMsg}
          {origin && <button onClick={() => { setOrigin(null); setGeoMsg(''); setFilters((f) => ({ ...f, sort: 'recommended' })); }} className="ml-auto underline font-black">Clear location</button>}
        </div>
      )}

      {/* Filters */}
      <section className="glass-card rounded-2xl p-4 mb-5">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-2.5">
          <div className="xl:col-span-3 relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[19px]">search</span>
            <input value={filters.q} onChange={(e) => setF('q', e.target.value)} placeholder="Search (e.g. motiyabind, sasta, cardiology)…" className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
          </div>
          <select value={filters.specialty} onChange={(e) => applySpecialtyFromUrl(e.target.value)} className="xl:col-span-2 h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
            <option value="">All specialties</option>
            {(meta?.specialties || []).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={filters.cityId} onChange={(e) => setF('cityId', e.target.value)} className="xl:col-span-2 h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
            <option value="">All cities</option>
            {(meta?.cities || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input type="number" min={0} step={1000} value={filters.strictBudget} onChange={(e) => setF('strictBudget', e.target.value)} placeholder="Strict budget ₹" className="xl:col-span-2 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
          <select value={filters.category} onChange={(e) => setF('category', e.target.value)} className="xl:col-span-1 h-10 px-2 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
            <option value="">Any type</option>
            {(meta?.hospitalCategories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={filters.sort} onChange={(e) => setF('sort', e.target.value)} className="xl:col-span-2 h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
            <option value="ml4">Smart AI Rank (ML4)</option>
            <option value="recommended">Recommended</option>
            <option value="rating">Rating</option>
            <option value="distance" disabled={!origin}>Nearest</option>
            <option value="cost_low">Lowest cost</option>
            <option value="cost_high">Highest cost</option>
            <option value="wait">Shortest wait</option>
          </select>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-black text-slate-700 cursor-pointer select-none">
            <input type="checkbox" checked={filters.emergency} onChange={(e) => setF('emergency', e.target.checked)} className="w-4 h-4 accent-teal-700 rounded" />
            <span className="material-symbols-outlined text-[17px] text-rose-600">emergency</span> 24×7 Emergency only
          </label>
          <span className="text-[11px] font-bold text-slate-500">{loading ? 'Searching…' : `${hospitals.length} facilities found`}</span>
          {activeFilters > 0 && (
            <button onClick={resetFilters} className="ml-auto text-[11px] font-black text-teal-700 hover:underline flex items-center gap-1">
              <span className="material-symbols-outlined text-[15px]">filter_alt_off</span> Clear filters ({activeFilters})
            </button>
          )}
        </div>
      </section>

      {err && <ErrorBox message={err} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* List */}
        <section className="lg:col-span-5 order-2 lg:order-1">
          <div className="space-y-3 lg:max-h-[640px] lg:overflow-y-auto lg:pr-1">
            {ml4Meta && !loading && (
              <div className="rounded-xl bg-teal-50/70 border border-teal-200 px-3.5 py-2 text-xs font-semibold text-teal-900 flex flex-wrap items-center justify-between gap-1">
                <span>{ml4Meta.algorithm}</span>
                {ml4Excluded?.overStrictBudget > 0 && <span className="text-amber-800 font-bold">{ml4Excluded.overStrictBudget} excluded (exceeds strict ₹{Number(filters.strictBudget).toLocaleString('en-IN')} cap)</span>}
              </div>
            )}
            {loading && <div className="glass-card rounded-2xl p-4 space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-24 rounded-xl bg-slate-100 animate-pulse" />)}</div>}
            {!loading && hospitals.length === 0 && (
              <div className="glass-card rounded-2xl p-8 text-center">
                <span className="material-symbols-outlined text-slate-400 text-[38px]">search_off</span>
                <p className="text-sm font-black text-slate-700 mt-1">No facilities match these filters</p>
                <p className="text-xs text-slate-500 font-medium mt-1">Try clearing a filter or choosing a different city.</p>
                <button onClick={resetFilters} className="mt-3 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-black">Clear filters</button>
              </div>
            )}
            {!loading && hospitals.map((h, idx) => {
              const cat = CATEGORY_STYLE[h.category] || CATEGORY_STYLE.private;
              const inCompare = compareIds.includes(h.id);
              const isTop3 = ml4Meta && !ml4Meta.bypassedRanking && idx < 3;
              return (
                <article key={h.id} onClick={() => setSelectedId(h.id)} className={`glass-card rounded-2xl p-4 cursor-pointer transition-all border ${selectedId === h.id ? 'border-teal-400 ring-2 ring-teal-500/20' : isTop3 ? 'border-teal-200 hover:border-teal-400' : 'hover:border-teal-300'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isTop3 && <span className="px-2 py-0.5 rounded-full bg-teal-700 text-white text-[10px] font-black">Top Match #{idx + 1}</span>}
                        {ml4Meta?.bypassedRanking && <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">Emergency Bypass</span>}
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${cat.cls}`}>{cat.label}</span>
                        {h.similarityScore > 0 && <span className="px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-violet-800 text-[10px] font-black">{h.similarityScore}% match</span>}
                        {h.emergency && <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black flex items-center gap-0.5"><span className="material-symbols-outlined text-[12px]">emergency</span>24×7</span>}
                        {h.flagged && <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-black flex items-center gap-0.5"><span className="material-symbols-outlined text-[12px]">flag</span>Flagged</span>}
                      </div>
                      <h3 className="font-heading font-black text-[15px] text-slate-900 mt-1.5 leading-snug">{h.name}</h3>
                      <p className="text-xs font-bold text-slate-500 mt-0.5 flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">location_on</span>{h.city}, {h.state}
                        {h.distanceKm != null && <span className="text-teal-700">· {h.distanceKm} km (straight-line)</span>}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-black"><span className="material-symbols-outlined text-[13px] fill">star</span>{h.rating}</span>
                      <p className="text-[10px] font-bold text-slate-400 mt-0.5">{h.reviews} reviews</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {h.specialties.slice(0, 4).map((s) => <span key={s} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">{s}</span>)}
                    {h.specialties.length > 4 && <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-bold">+{h.specialties.length - 4}</span>}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2.5 text-[10.5px] font-bold text-slate-500">
                    <span className="flex items-center gap-0.5"><span className="material-symbols-outlined text-[14px] text-teal-700">bed</span>{h.beds} beds · {h.icuBeds} ICU</span>
                    <span className="flex items-center gap-0.5"><span className="material-symbols-outlined text-[14px] text-teal-700">schedule</span>~{h.waitMinutes} min wait</span>
                    <span className="flex items-center gap-0.5"><span className="material-symbols-outlined text-[14px] text-teal-700">medical_services</span>{h.doctorCount} doctors</span>
                    {h.accreditation && h.accreditation !== '—' && <span className="flex items-center gap-0.5"><span className="material-symbols-outlined text-[14px] text-teal-700">verified</span>{h.accreditation}</span>}
                  </div>

                  {h.reasons?.length > 0 && (
                    <div className="mt-2 rounded-xl bg-teal-50/70 border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-900">
                      <span className="font-bold">Why matched:</span> {h.reasons[0]}
                      {h.tradeoffs?.[0] && <span className="block text-amber-800 mt-0.5">Trade-off: {h.tradeoffs[0]}</span>}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 mt-3" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => setSelectedId(h.id)} className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-[11px] font-black hover:bg-teal-800 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]">visibility</span> Details &amp; doctors
                    </button>
                    <button onClick={() => toggleCompare(h.id)} className={`px-3 py-1.5 rounded-lg border text-[11px] font-black flex items-center gap-1 ${inCompare ? 'bg-violet-600 border-violet-600 text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                      <span className="material-symbols-outlined text-[15px]">{inCompare ? 'check' : 'add'}</span>{inCompare ? 'In compare' : 'Compare'}
                    </button>
                    <button onClick={() => navigate(`/patient/estimator?hospital=${h.id}`)} className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-black hover:bg-slate-50 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]">calculate</span> Estimate here
                    </button>
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}`} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-black hover:bg-slate-50 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]">directions</span> Directions
                    </a>
                  </div>
                </article>
              );
            })}

            {!loading && ml4Verification.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-800">Needs verification (range crosses strict budget)</p>
                {ml4Verification.map((h) => (
                  <article key={h.id} onClick={() => setSelectedId(h.id)} className="rounded-2xl border border-amber-300 bg-amber-50/40 p-3.5 cursor-pointer">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-black text-slate-900">{h.name}</h4>
                      <span className="text-xs font-bold text-amber-800">{inr(h.estimate.low)} – {inr(h.estimate.high)}</span>
                    </div>
                    {h.tradeoffs?.[0] && <p className="text-xs font-semibold text-amber-800 mt-1">{h.tradeoffs[0]}</p>}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Map + OSM */}
        <section className="lg:col-span-7 order-1 lg:order-2 space-y-4">
          <div className="glass-card rounded-2xl p-2 overflow-hidden">
            <div ref={mapEl} className="w-full h-[360px] sm:h-[460px] lg:h-[560px] rounded-xl z-0" />
            <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-2 text-[10px] font-bold text-slate-500">
              <span className="flex items-center gap-2">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" /> Private</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Govt</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" /> Trust</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-violet-600 inline-block" /> Premium / OSM</span>
              </span>
              <span>Map data © OpenStreetMap contributors</span>
            </div>
          </div>

          {osmOpen && (
            <div className="glass-card rounded-2xl p-4 animate-fadeIn">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="font-heading font-black text-base text-slate-900 flex items-center gap-2">
                  <span className="material-symbols-outlined text-violet-700">travel_explore</span> Real nearby facilities
                  <span className="px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-[10px] font-black text-violet-700">OpenStreetMap · live</span>
                </h3>
                <button onClick={() => { setOsmOpen(false); setOsmErr(''); }} className="text-[11px] font-black text-slate-500 hover:text-slate-800">Hide</button>
              </div>
              {osmLoading && <Spinner label="Querying OpenStreetMap…" />}
              {osmErr && <ErrorBox message={osmErr} onRetry={loadOsm} />}
              {!osmLoading && !osmErr && osmData && (
                <>
                  <p className="text-[11px] font-semibold text-slate-500">Within {(osmData.radiusMeters / 1000).toFixed(0)} km of your location · {osmData.elements.length} results · {osmData.attribution}</p>
                  {osmData.elements.length === 0 ? (
                    <p className="text-xs font-bold text-slate-600 mt-2">No named facilities found nearby in OpenStreetMap. Try the synthetic dataset list on the left.</p>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[320px] overflow-y-auto pr-1">
                      {osmData.elements.map((p) => (
                        <div key={p.id} className="rounded-xl border border-violet-100 bg-violet-50/40 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-black text-slate-900 leading-snug">{p.name}</p>
                            <span className="shrink-0 px-2 py-0.5 rounded-full bg-white border border-violet-200 text-[10px] font-black text-violet-700">{p.distanceKm} km</span>
                          </div>
                          <p className="text-[10.5px] font-bold text-slate-500 mt-0.5 capitalize">{p.kind}{p.address ? ` · ${p.address}` : ''}</p>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {p.phone && <a href={`tel:${p.phone}`} className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-black text-slate-700 flex items-center gap-0.5"><span className="material-symbols-outlined text-[13px]">call</span>Call</a>}
                            <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`} target="_blank" rel="noreferrer" className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-black text-slate-700 flex items-center gap-0.5"><span className="material-symbols-outlined text-[13px]">directions</span>Directions</a>
                            {p.website && <a href={p.website} target="_blank" rel="noreferrer" className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-black text-slate-700 flex items-center gap-0.5"><span className="material-symbols-outlined text-[13px]">open_in_new</span>Website</a>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {!osmOpen && (
            <div className="glass-card rounded-2xl p-4 flex items-start gap-3">
              <span className="material-symbols-outlined text-violet-700 text-[22px]">travel_explore</span>
              <div>
                <p className="text-xs font-black text-slate-800">Real facilities near you — live from OpenStreetMap</p>
                <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Beyond the sample dataset, tap "Use my location" and then "Nearby (OpenStreetMap)" — real hospitals, clinics and pharmacies around you will appear on the map.</p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Compare tray */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-xl">
          <div className="rounded-2xl bg-slate-900 text-white shadow-glass px-4 py-3 flex items-center gap-3">
            <span className="material-symbols-outlined text-teal-300">compare_arrows</span>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-black">{compareIds.length} hospital{compareIds.length > 1 ? 's' : ''} selected for comparison</p>
              <p className="text-[10px] font-bold text-slate-400">Max 6 · Choose a treatment on the next screen</p>
            </div>
            <button onClick={clearCompare} className="text-[11px] font-black text-slate-300 hover:text-white px-2 py-1">Clear</button>
            <button onClick={() => navigate(`/patient/compare?hospitals=${compareIds.join(',')}`)} disabled={compareIds.length < 2} className="px-3.5 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-black disabled:opacity-40 flex items-center gap-1">
              Compare <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </div>
        </div>
      )}

      {/* Detail modal */}
      {selectedId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setSelectedId(null)}>
          <div className="bg-white w-full sm:max-w-3xl max-h-[92vh] sm:max-h-[88vh] rounded-t-3xl sm:rounded-3xl shadow-glass overflow-hidden flex flex-col animate-fadeIn" onClick={(e) => e.stopPropagation()}>
            {detailLoading || !detail ? (
              <div className="p-6"><Spinner label="Loading facility…" /></div>
            ) : (
              <>
                <div className="bg-gradient-to-br from-teal-800 to-emerald-600 text-white p-5 sm:p-6 relative">
                  <button onClick={() => setSelectedId(null)} className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">close</span>
                  </button>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/25 text-[10px] font-black">{detail.categoryName}</span>
                    {detail.emergency && <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">24×7 Emergency</span>}
                    {detail.accreditation && detail.accreditation !== '—' && <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/25 text-[10px] font-black">{detail.accreditation}</span>}
                    {detail.flagged && <span className="px-2 py-0.5 rounded-full bg-rose-700 text-white text-[10px] font-black">Flagged: {detail.flagReason || 'under review'}</span>}
                  </div>
                  <h2 className="font-heading font-black text-xl sm:text-2xl mt-2 pr-10 leading-tight">{detail.name}</h2>
                  <p className="text-teal-50/90 text-xs font-bold mt-1">{detail.address}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2.5 text-xs font-bold text-teal-50">
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">star</span>{detail.rating} ({detail.reviews} reviews)</span>
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">call</span>{detail.phone}</span>
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">schedule</span>{detail.timings}</span>
                    {detail.distanceKm != null && <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">near_me</span>{detail.distanceKm} km away</span>}
                  </div>
                </div>

                <div className="overflow-y-auto p-5 space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      { l: 'Total beds', v: detail.beds, i: 'bed' },
                      { l: 'ICU beds', v: detail.icuBeds, i: 'monitor_heart' },
                      { l: 'Avg. wait', v: `${detail.waitMinutes} min`, i: 'schedule' },
                      { l: 'Price index', v: `${Number(detail.priceIndex).toFixed(2)}×`, i: 'payments' },
                    ].map((x) => (
                      <div key={x.l} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1"><span className="material-symbols-outlined text-[14px] text-teal-700">{x.i}</span>{x.l}</p>
                        <p className="font-heading font-black text-lg text-slate-900 mt-0.5">{x.v}</p>
                      </div>
                    ))}
                  </div>

                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Services &amp; facilities</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(detail.services || []).map((s) => <span key={s} className="px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-[11px] font-bold text-teal-800">{s}</span>)}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Specialties</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(detail.specialties || []).map((s) => <span key={s} className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700">{s}</span>)}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Doctors at this facility ({(detail.doctors || []).length})</p>
                      <Link to={`/patient/estimator?hospital=${detail.id}`} className="text-[11px] font-black text-teal-700 hover:underline flex items-center gap-1">
                        <span className="material-symbols-outlined text-[15px]">calculate</span> Estimate cost here
                      </Link>
                    </div>
                    <div className="space-y-2.5">
                      {(detail.doctors || []).map((doc) => (
                        <div key={doc.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[22px]">stethoscope</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-black text-slate-900 leading-tight">{doc.name}</p>
                            <p className="text-[11px] font-bold text-teal-700">{doc.specialty} · {doc.qualification}</p>
                            <p className="text-[11px] font-semibold text-slate-500 mt-0.5">{doc.experience} yrs exp · {doc.days} · ★ {doc.rating} · {doc.slots?.join(', ')}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm font-black text-slate-900">{inr(doc.fee)}</span>
                            <button onClick={() => openBooking(doc)} className="px-3.5 py-2 rounded-xl bg-teal-700 text-white text-[11px] font-black hover:bg-teal-800 flex items-center gap-1">
                              <span className="material-symbols-outlined text-[15px]">event_available</span> Book
                            </button>
                          </div>
                        </div>
                      ))}
                      {(!detail.doctors || detail.doctors.length === 0) && <p className="text-xs font-semibold text-slate-500">Doctor list not available for this facility.</p>}
                    </div>
                  </div>

                  {/* ML5: Patient Reviews & Integrity Screening */}
                  <div className="pt-4 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[17px] text-teal-700">reviews</span>
                        Patient Reviews {reviewSummary?.publishedCount ? `(${reviewSummary.publishedCount} · avg ${reviewSummary.avgRating}★)` : '(No first-party reviews yet)'}
                      </p>
                      <span className="text-[11px] font-semibold text-slate-400">Screened by automated integrity checks</span>
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setRevBusy(true); setRevErr(''); setRevMsg('');
                        try {
                          await submitHospitalReview(detail.id, revForm);
                          setRevForm({ rating: 5, title: '', comment: '' });
                          setRevMsg('Review submitted! Thank you for sharing.');
                          loadReviews(detail.id);
                        } catch (e2) {
                          setRevErr(e2?.response?.data?.message || 'Sign in as a patient to post a review.');
                        } finally { setRevBusy(false); }
                      }}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 mb-4"
                    >
                      <p className="text-xs font-medium text-slate-500">
                        Privacy reminder: Do not include phone numbers, email addresses, or ABHA IDs. No bill or medical proof is required.
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        <select value={revForm.rating} onChange={(e) => setRevForm((f) => ({ ...f, rating: Number(e.target.value) }))} className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold">
                          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
                        </select>
                        <input value={revForm.title} onChange={(e) => setRevForm((f) => ({ ...f, title: e.target.value }))} placeholder="Short headline (optional)" className="flex-1 min-w-[160px] h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold" />
                      </div>
                      <textarea rows={2} value={revForm.comment} onChange={(e) => setRevForm((f) => ({ ...f, comment: e.target.value }))} placeholder="Share your experience (wait time, billing clarity, staff behaviour)…" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium" />
                      {revErr && <p className="text-xs font-bold text-rose-700">{revErr}</p>}
                      {revMsg && <p className="text-xs font-bold text-emerald-700">{revMsg}</p>}
                      <button type="submit" disabled={revBusy} className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 disabled:opacity-50">
                        {revBusy ? 'Submitting…' : 'Submit review'}
                      </button>
                    </form>

                    <div className="space-y-2.5">
                      {reviews.map((r) => (
                        <div key={r._id} className={`rounded-xl border p-3.5 bg-white ${r.status === 'hidden' ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">{r.rating} ★</span>
                              <span className="text-xs font-bold text-slate-900">{r.authorName}</span>
                              {r.title && <span className="text-xs font-semibold text-slate-600">· {r.title}</span>}
                            </div>
                            <div className="flex items-center gap-2 text-xs">
                              {r.isMine && (
                                <button
                                  type="button"
                                  onClick={async () => { await withdrawHospitalReview(detail.id, r._id); loadReviews(detail.id); }}
                                  className="font-bold text-rose-600 hover:underline"
                                >
                                  Withdraw
                                </button>
                              )}
                              {!r.isMine && (
                                <button
                                  type="button"
                                  onClick={async () => { await reportHospitalReview(r._id, 'Suspicious or repetitive review'); setRevMsg('Reported for moderator check.'); }}
                                  className="font-semibold text-slate-400 hover:text-rose-600"
                                >
                                  Report
                                </button>
                              )}
                              {r.isMine && r.status === 'hidden' && r.appeal?.status !== 'pending' && (
                                <button
                                  type="button"
                                  onClick={async () => { await appealHospitalReview(r._id, 'Genuine first-hand hospital feedback'); loadReviews(detail.id); }}
                                  className="font-bold text-teal-700 hover:underline"
                                >
                                  Appeal
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-xs sm:text-sm font-medium text-slate-700 mt-1.5">{r.comment}</p>
                          {r.status === 'hidden' && (
                            <p className="text-[11px] font-bold text-amber-800 mt-1">Hidden by moderator ({r.appeal?.status === 'pending' ? 'Appeal pending' : 'Not counted in public rating'})</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Booking modal */}
      {booking && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => { if (!bookingBusy) { setBooking(null); setBookingDone(null); } }}>
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-glass overflow-hidden animate-fadeIn" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-heading font-black text-lg text-slate-900">{bookingDone ? 'Appointment booked!' : 'Book consultation'}</h3>
                <p className="text-[11px] font-bold text-slate-500">{booking.doctor.name} · {booking.doctor.specialty} · {booking.doctor.hospitalName}</p>
              </div>
              <button onClick={() => { setBooking(null); setBookingDone(null); }} className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {bookingDone ? (
              <div className="p-6 text-center">
                <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                  <span className="material-symbols-outlined text-emerald-600 text-[36px]">check_circle</span>
                </div>
                <h4 className="font-heading font-black text-xl text-slate-900 mt-3">Appointment request sent</h4>
                <p className="text-xs font-semibold text-slate-500 mt-1">The doctor will confirm your slot. Your token number and status will appear on the Home page.</p>
                <div className="mt-4 rounded-2xl bg-slate-50 border border-slate-200 p-4 text-left space-y-1.5 text-xs font-bold text-slate-700">
                  <p className="flex justify-between"><span className="text-slate-500">Doctor</span><span>{bookingDone.doctorName}</span></p>
                  <p className="flex justify-between"><span className="text-slate-500">Hospital</span><span className="text-right">{bookingDone.hospitalName}</span></p>
                  <p className="flex justify-between"><span className="text-slate-500">Date &amp; time</span><span>{fmtDate(bookingDone.date)} · {bookingDone.timeSlot}</span></p>
                  <p className="flex justify-between"><span className="text-slate-500">Type</span><span className="capitalize">{bookingDone.type?.replace('_', ' ')}</span></p>
                  <p className="flex justify-between"><span className="text-slate-500">Token</span><span className="font-mono text-teal-800">#{bookingDone.tokenNumber}</span></p>
                  <p className="flex justify-between"><span className="text-slate-500">Fee</span><span>{inr(bookingDone.fee)}</span></p>
                  <p className="flex justify-between"><span className="text-slate-500">Status</span><span className="capitalize">{bookingDone.status}</span></p>
                </div>
                <div className="flex gap-2 mt-5">
                  <button onClick={() => { setBooking(null); setBookingDone(null); }} className="flex-1 h-11 rounded-xl bg-teal-700 text-white text-xs font-black hover:bg-teal-800">Done</button>
                  <Link to="/patient/plans" className="flex-1 h-11 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black flex items-center justify-center hover:bg-slate-50">Go to My Plans</Link>
                </div>
              </div>
            ) : (
              <form onSubmit={submitBooking} className="p-5 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Date</label>
                    <input type="date" required min={todayStr()} value={booking.date} onChange={(e) => setBooking({ ...booking, date: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Time slot</label>
                    <select value={booking.timeSlot} onChange={(e) => setBooking({ ...booking, timeSlot: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40">
                      {(booking.doctor.slots?.length ? booking.doctor.slots : ['10:00', '12:00']).map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Consultation type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'in_person', label: 'In-person visit', icon: 'local_hospital', fee: booking.doctor.fee },
                      { id: 'teleconsultation', label: 'Teleconsultation', icon: 'videocam', fee: Math.round((booking.doctor.fee || 0) * 0.8) },
                    ].map((t) => (
                      <button key={t.id} type="button" onClick={() => setBooking({ ...booking, type: t.id })} className={`text-left px-3 py-2.5 rounded-xl border transition-all ${booking.type === t.id ? 'border-teal-500 bg-teal-50 ring-2 ring-teal-500/20' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                        <span className="flex items-center gap-1.5 text-xs font-black text-slate-800"><span className="material-symbols-outlined text-[17px] text-teal-700">{t.icon}</span>{t.label}</span>
                        <span className="block text-[11px] font-bold text-slate-500 mt-0.5">Fee {inr(t.fee)} (indicative)</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Patient name (optional)</label>
                    <input value={booking.patientName} onChange={(e) => setBooking({ ...booking, patientName: e.target.value })} placeholder="Your name" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Phone (optional)</label>
                    <input value={booking.patientPhone} onChange={(e) => setBooking({ ...booking, patientPhone: e.target.value.replace(/[^0-9]/g, '').slice(0, 10) })} placeholder="10-digit mobile" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Reason / symptoms (optional)</label>
                  <textarea rows={2} value={booking.reason} onChange={(e) => setBooking({ ...booking, reason: e.target.value })} placeholder="e.g. Second opinion for cataract surgery" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/40 resize-none" />
                </div>
                {bookingErr && <p className="text-xs font-bold text-rose-700">{bookingErr}</p>}
                <button type="submit" disabled={bookingBusy} className="w-full h-11 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-60">
                  {bookingBusy ? <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-[18px]">event_available</span>}
                  {bookingBusy ? 'Booking…' : 'Confirm booking request'}
                </button>
                <p className="text-[10px] font-semibold text-slate-400 text-center">Consultation fee is indicative and payable at the facility. SehatSaarthi does not process payments.</p>
              </form>
            )}
          </div>
        </div>
      )}
    </PageShell>
  );
}
