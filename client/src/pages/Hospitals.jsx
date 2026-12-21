import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { api } from "../lib/api";
import { useMeta } from "../lib/useMeta";
import { inr } from "../lib/format";

const CAT_COLOR = { govt: "#4ade80", trust: "#60a5fa", private: "#d8ff3e", premium: "#ff4d2e" };

export default function Hospitals() {
  const { meta } = useMeta();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [filters, setFilters] = useState({
    treatmentId: params.get("treatment") || "",
    specialty: params.get("specialty") || "",
    emergency: params.get("emergency") === "1",
    q: "",
  });
  const [coords, setCoords] = useState({ lat: meta?.city.lat ?? 19.9975, lng: meta?.city.lng ?? 73.7898 });
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [focusId, setFocusId] = useState(null);
  const [locMsg, setLocMsg] = useState("");

  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const markersRef = useRef({});

  // ---- fetch list ----
  useEffect(() => {
    let alive = true;
    setLoading(true);
    const qs = new URLSearchParams();
    if (filters.treatmentId) qs.set("treatmentId", filters.treatmentId);
    if (filters.specialty) qs.set("specialty", filters.specialty);
    if (filters.emergency) qs.set("emergency", "1");
    if (filters.q) qs.set("q", filters.q);
    qs.set("lat", coords.lat);
    qs.set("lng", coords.lng);

    api(`/hospitals?${qs.toString()}`, { auth: false })
      .then((d) => alive && setHospitals(d.hospitals))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [filters, coords]);

  // ---- init map once ----
  useEffect(() => {
    if (mapRef.current) return;
    const map = L.map(mapRef.current, { zoomControl: true, scrollWheelZoom: false }).setView(
      [coords.lat, coords.lng],
      12
    );
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- draw markers ----
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    markersRef.current = {};

    for (const h of hospitals) {
      const icon = L.divIcon({
        className: "", // no default leaflet styles
        html: `<div class="pin" style="--pin:${h.flagged ? "#ff4d2e" : CAT_COLOR[h.category] || "#d8ff3e"}">${h.estimate ? "₹" + Math.round(h.estimate.mid / 1000) + "k" : ""}</div>`,
        iconSize: [46, 26],
        iconAnchor: [23, 26],
      });
      const marker = L.marker([h.lat, h.lng], { icon }).addTo(layer);
      marker.bindPopup(
        `<b>${h.name}</b><br/>${h.area} · ${h.categoryLabel}<br/>${h.distanceKm} km away${
          h.estimate ? ` · ~₹${h.estimate.mid.toLocaleString("en-IN")}` : ""
        }${h.flagged ? "<br/><span style='color:#ff4d2e'>⚠ flagged for unusual pricing</span>" : ""}`
      );
      marker.on("click", () => setFocusId(h.id));
      markersRef.current[h.id] = marker;
    }
  }, [hospitals]);

  // ---- fly to focused card ----
  useEffect(() => {
    if (!focusId || !mapRef.current) return;
    const h = hospitals.find((x) => x.id === focusId);
    if (h) {
      mapRef.current.flyTo([h.lat, h.lng], 14, { duration: 0.6 });
      markersRef.current[h.id]?.openPopup();
    }
  }, [focusId, hospitals]);

  const toggle = (id) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 3 ? s : [...s, id]));
  };

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocMsg("Geolocation is not supported in this browser.");
      return;
    }
    setLocMsg("Locating…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocMsg("Using your location");
        mapRef.current?.flyTo([pos.coords.latitude, pos.coords.longitude], 12);
      },
      () => setLocMsg("Location permission denied — showing Nashik city centre."),
      { timeout: 8000 }
    );
  }

  const treatments = meta?.treatments || [];
  const specialties = meta?.specialties || [];
  const header = useMemo(() => {
    if (filters.treatmentId) return `Showing hospitals that offer ${treatments.find((t) => t.id === filters.treatmentId)?.name || "this treatment"}`;
    if (filters.specialty) return `Showing ${specialties.find((s) => s.id === filters.specialty)?.name || "specialist"} care`;
    return "All healthcare facilities in Nashik";
  }, [filters, treatments, specialties]);

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">03 · Smart hospital & doctor discovery</div>
          <h1 className="display">Care near you.</h1>
          <p className="page__sub">{header}. Sorted by estimated cost when a treatment is selected.</p>
        </div>
      </header>

      <div className="filters card">
        <div className="field">
          <label htmlFor="f-treat">Treatment</label>
          <select
            id="f-treat"
            value={filters.treatmentId}
            onChange={(e) => setFilters((f) => ({ ...f, treatmentId: e.target.value, specialty: "" }))}
          >
            <option value="">Any</option>
            {treatments.map((t) => (
              <option value={t.id} key={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="f-spec">Specialty</label>
          <select
            id="f-spec"
            value={filters.specialty}
            onChange={(e) => setFilters((f) => ({ ...f, specialty: e.target.value, treatmentId: "" }))}
          >
            <option value="">Any</option>
            {specialties.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="f-q">Search</label>
          <input id="f-q" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} placeholder="Name, area or service…" />
        </div>

        <label className="toggle">
          <input
            type="checkbox"
            checked={filters.emergency}
            onChange={(e) => setFilters((f) => ({ ...f, emergency: e.target.checked }))}
          />
          <span>24×7 emergency only</span>
        </label>

        <button className="btn" onClick={useMyLocation} style={{ alignSelf: "end" }}>
          ◎ Use my location
        </button>
      </div>
      {(locMsg || filters.emergency) && (
        <p className="fineprint" style={{ margin: "8px 0 0" }}>
          {locMsg || "Emergency mode active — showing 24×7 emergency-capable hospitals."}
        </p>
      )}

      <div className="find-grid">
        <div className="card map-wrap">
          <div ref={mapRef} className="map" />
        </div>

        <div className="hlist">
          {loading && <div className="empty">finding hospitals…</div>}
          {!loading && hospitals.length === 0 && <div className="empty">No hospital matches these filters.</div>}

          {hospitals.map((h) => (
            <article
              className={`hcard card ${focusId === h.id ? "is-focus" : ""} ${h.flagged ? "is-flagged" : ""}`}
              key={h.id}
              onClick={() => setFocusId(h.id)}
            >
              <div className="hcard__top">
                <div>
                  <h3>{h.name}</h3>
                  <div className="hcard__meta">
                    <span>{h.area}</span>
                    <span className={`pill pill--${h.category}`}>{h.categoryLabel}</span>
                    {h.accredited && <span className="pill pill--good">NABH</span>}
                    {h.emergency && <span className="pill pill--emergency">24×7 ER</span>}
                    {h.services.includes("PM-JAY Empanelled") && <span className="pill pill--pmjay">PM-JAY</span>}
                  </div>
                </div>
                <div className="hcard__score">
                  <b>{h.rating}★</b>
                  <span>{h.ratingCount} reviews</span>
                </div>
              </div>

              {h.flagged && <div className="flagline">⚠ {h.flagReason || "Flagged for unusual pricing"}</div>}

              <div className="hcard__stats">
                <div>
                  <span className="kicker">Distance</span>
                  <b>{h.distanceKm} km</b>
                </div>
                {h.estimate ? (
                  <div>
                    <span className="kicker">Estimated cost</span>
                    <b>
                      {inr(h.estimate.mid)}{" "}
                      <em>
                        ({inr(h.estimate.low)}–{inr(h.estimate.high)})
                      </em>
                    </b>
                  </div>
                ) : (
                  <div>
                    <span className="kicker">Beds</span>
                    <b>{h.beds}</b>
                  </div>
                )}
                <div>
                  <span className="kicker">Specialties</span>
                  <b>{h.specialtyNames.slice(0, 3).join(", ")}{h.specialtyNames.length > 3 ? ` +${h.specialtyNames.length - 3}` : ""}</b>
                </div>
              </div>

              {h.doctors.length > 0 && (
                <div className="hcard__docs">
                  {h.doctors.map((d) => (
                    <span className="doc" key={d.id}>
                      {d.name} · {d.experience} yrs · ₹{d.fee}
                    </span>
                  ))}
                </div>
              )}

              <div className="hcard__foot">
                <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>
                  {h.phone}
                </span>
                <button
                  className={`btn ${selected.includes(h.id) ? "btn--solid" : ""}`}
                  style={{ padding: "7px 14px", fontSize: 12 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(h.id);
                  }}
                >
                  {selected.includes(h.id) ? "✓ Added to compare" : "+ Compare"}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {selected.length >= 2 && (
        <div className="compare-bar card">
          <span>
            <b>{selected.length}</b> hospitals selected
          </span>
          <button
            className="btn btn--solid"
            onClick={() => {
              const qs = new URLSearchParams();
              if (filters.treatmentId) qs.set("treatment", filters.treatmentId);
              qs.set("ids", selected.join(","));
              navigate(`/app/compare?${qs.toString()}`);
            }}
          >
            Compare {selected.length} hospitals →
          </button>
        </div>
      )}
    </div>
  );
}
