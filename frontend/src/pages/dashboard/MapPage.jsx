// Map Page — Region-Based Insights
// ==================================
// Uses Leaflet to show disease hotspots and crop info
// with region-based rule logic.

import { useEffect, useRef } from 'react';
import './MapPage.css';

// ── Mock disease hotspot data ─────────────────────────────────
const HOTSPOTS = [
  { lat: 19.9975, lng: 73.7898, name: 'Nashik',     disease: 'Late Blight',      severity: 'High',   crop: 'Tomato' },
  { lat: 18.5204, lng: 73.8567, name: 'Pune',        disease: 'Powdery Mildew',   severity: 'Medium', crop: 'Grapes' },
  { lat: 17.3850, lng: 78.4867, name: 'Hyderabad',   disease: 'Bacterial Spot',   severity: 'Low',    crop: 'Chilli' },
  { lat: 12.9716, lng: 77.5946, name: 'Bengaluru',   disease: 'Mosaic Virus',     severity: 'High',   crop: 'Tomato' },
  { lat: 28.7041, lng: 77.1025, name: 'Delhi NCR',   disease: 'Early Blight',     severity: 'Medium', crop: 'Potato' },
  { lat: 22.5726, lng: 88.3639, name: 'Kolkata',     disease: 'Leaf Mold',        severity: 'Low',    crop: 'Paddy' },
  { lat: 26.8467, lng: 80.9462, name: 'Lucknow',     disease: 'Septoria Leaf Spot',severity: 'Medium',crop: 'Wheat' },
  { lat: 23.0225, lng: 72.5714, name: 'Ahmedabad',   disease: 'Healthy',          severity: 'None',   crop: 'Cotton' },
];

const SEV_COLORS = {
  None:   '#4caf79',
  Low:    '#f0c040',
  Medium: '#f07020',
  High:   '#e05050',
};

export default function MapPage() {
  const mapRef      = useRef(null);
  const leafletRef  = useRef(null);

  useEffect(() => {
    // Dynamically import Leaflet (avoids SSR issues)
    import('leaflet').then((L) => {
      // Prevent double-init in React StrictMode
      if (leafletRef.current) return;

      const map = L.map(mapRef.current, {
        center: [20.5937, 78.9629],   // India center
        zoom: 5,
        zoomControl: true,
      });
      leafletRef.current = map;

      // Tile layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map);

      // Add hotspot markers
      HOTSPOTS.forEach((spot) => {
        const color = SEV_COLORS[spot.severity] || '#4caf79';

        // Custom circle marker
        const marker = L.circleMarker([spot.lat, spot.lng], {
          radius:      spot.severity === 'High' ? 16 : spot.severity === 'Medium' ? 12 : 9,
          fillColor:   color,
          color:       color,
          weight:      2,
          opacity:     0.9,
          fillOpacity: 0.35,
        }).addTo(map);

        marker.bindPopup(`
          <div style="font-family:Inter,sans-serif;min-width:180px;">
            <strong style="font-size:1rem;">${spot.name}</strong><br/>
            <span style="color:#666;font-size:0.82rem;">Crop: ${spot.crop}</span><br/>
            <hr style="margin:6px 0;border-color:#eee;"/>
            <span style="color:${color};font-weight:600;">● ${spot.disease}</span><br/>
            <span style="font-size:0.8rem;color:#888;">Severity: ${spot.severity}</span>
          </div>
        `, { maxWidth: 240 });
      });

      // Invalidate size after layout settles
      setTimeout(() => map.invalidateSize(), 300);
    });

    return () => {
      if (leafletRef.current) {
        leafletRef.current.remove();
        leafletRef.current = null;
      }
    };
  }, []);

  return (
    <div className="map-page">
      <div className="map-header">
        <div className="map-title">Disease Hotspot Map</div>
        <div className="map-subtitle">
          Real-time crop disease alerts across Indian farming regions
        </div>
      </div>

      {/* Legend */}
      <div className="map-legend" aria-label="Map severity legend">
        {Object.entries(SEV_COLORS).map(([sev, col]) => (
          <div key={sev} className="map-legend-item">
            <span className="map-legend-dot" style={{ background: col }} aria-hidden="true" />
            {sev}
          </div>
        ))}
      </div>

      {/* Leaflet map container */}
      <div ref={mapRef} className="map-container" aria-label="Crop disease hotspot map" id="leaflet-map" />

      {/* Hotspot cards below map */}
      <div className="map-cards-title">Active Alerts</div>
      <div className="map-hotspot-grid">
        {HOTSPOTS.filter((h) => h.severity !== 'None').map((h) => (
          <div key={h.name} className="map-hotspot-card">
            <div className="map-hotspot-header">
              <div className="map-hotspot-name">{h.name}</div>
              <div
                className="map-hotspot-sev"
                style={{ color: SEV_COLORS[h.severity], background: SEV_COLORS[h.severity] + '20' }}
              >
                {h.severity}
              </div>
            </div>
            <div className="map-hotspot-crop">🌱 {h.crop}</div>
            <div className="map-hotspot-disease">🦠 {h.disease}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
