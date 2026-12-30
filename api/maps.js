// Server proxy for Google Maps Platform / Mapbox. Keys stay server-side.
// POST {action:'places',query,city} | {action:'directions',points:[{lat,lng}]}
// 501 {configured:false} when no key -> client falls back to OSM/Nominatim/OSRM.
function decodePolyline(str) {
  const coords = []; let i = 0, lat = 0, lng = 0
  while (i < str.length) {
    let b, shift = 0, result = 0
    do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5 } while (b >= 0x20)
    lat += (result & 1) ? ~(result >> 1) : (result >> 1)
    shift = 0; result = 0
    do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5 } while (b >= 0x20)
    lng += (result & 1) ? ~(result >> 1) : (result >> 1)
    coords.push([lat / 1e5, lng / 1e5])
  }
  return coords
}
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST only' })
  const gKey = process.env.GOOGLE_MAPS_SERVER_KEY
  const mToken = process.env.MAPBOX_TOKEN
  if (!gKey && !mToken) return res.status(501).json({ configured: false, message: 'Maps provider not configured — using OpenStreetMap fallback.' })
  const { action, query, city, points } = req.body || {}
  try {
    if (action === 'places') {
      const q = String(query || '').trim().slice(0, 120)
      if (q.length < 3) return res.status(400).json({ configured: true, message: 'Query too short' })
      if (gKey) {
        const u = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(q + ', ' + (city || ''))}&key=${gKey}`
        const j = await (await fetch(u)).json()
        if (j.status !== 'OK' && j.status !== 'ZERO_RESULTS') return res.status(502).json({ configured: true, message: 'Google Places: ' + j.status })
        return res.status(200).json({ configured: true, provider: 'Google Places', places: (j.results || []).slice(0, 6).map((p, i) => ({
          id: 'g-' + (p.place_id || i), name: p.name, area: p.formatted_address || '', lat: p.geometry.location.lat, lng: p.geometry.location.lng, icon: '📍' })) })
      }
      const u = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q + ', ' + (city || ''))}.json?limit=6&access_token=${mToken}`
      const j = await (await fetch(u)).json()
      return res.status(200).json({ configured: true, provider: 'Mapbox', places: (j.features || []).map((f, i) => ({
        id: 'm-' + i, name: f.text, area: f.place_name, lat: f.center[1], lng: f.center[0], icon: '📍' })) })
    }
    if (action === 'directions') {
      const pts = (points || []).filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng)).slice(0, 5)
      if (pts.length < 2) return res.status(400).json({ configured: true, message: 'Need at least 2 points' })
      if (gKey) {
        const origin = `${pts[0].lat},${pts[0].lng}`, dest = `${pts[pts.length - 1].lat},${pts[pts.length - 1].lng}`
        const wp = pts.slice(1, -1).map(p => `${p.lat},${p.lng}`).join('|')
        const u = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin}&destination=${dest}${wp ? '&waypoints=' + encodeURIComponent(wp) : ''}&departure_time=now&traffic_model=best_guess&key=${gKey}`
        const j = await (await fetch(u)).json()
        const r = j.routes?.[0]; if (!r) return res.status(502).json({ configured: true, message: 'Google Directions: ' + j.status })
        const km = r.legs.reduce((a, l) => a + l.distance.value, 0) / 1000
        const secs = r.legs.reduce((a, l) => a + (l.duration_in_traffic?.value || l.duration.value), 0)
        return res.status(200).json({ configured: true, provider: 'Google Directions · live traffic', km: +km.toFixed(1),
          mins: Math.max(3, Math.round(secs / 60)), coords: decodePolyline(r.overview_polyline.points), source: 'Google Directions · live traffic' })
      }
      const coordsStr = pts.map(p => `${p.lng},${p.lat}`).join(';')
      const u = `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${coordsStr}?geometries=geojson&overview=full&access_token=${mToken}`
      const j = await (await fetch(u)).json()
      const r = j.routes?.[0]; if (!r) return res.status(502).json({ configured: true, message: 'Mapbox Directions failed' })
      return res.status(200).json({ configured: true, provider: 'Mapbox · live traffic', km: +(r.distance / 1000).toFixed(1),
        mins: Math.max(3, Math.round(r.duration / 60)), coords: r.geometry.coordinates.map(c => [c[1], c[0]]), source: 'Mapbox · live traffic' })
    }
    return res.status(400).json({ configured: true, message: 'Unknown action' })
  } catch { return res.status(502).json({ configured: true, message: 'Maps provider unreachable — fallback will be used.' }) }
}
