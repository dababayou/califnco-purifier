// Free address search and reverse geocoding on top of OpenStreetMap Nominatim (no API key, no card).
const BASE = 'https://nominatim.openstreetmap.org';
const HEADERS = { 'Accept-Language': 'en', 'User-Agent': 'AquaNovaStore/1.0 (Califnco assignment)' };

export interface GeoResult {
  label: string;
  lat: number;
  lon: number;
}

export async function searchPlaces(query: string): Promise<GeoResult[]> {
  const res = await fetch(`${BASE}/search?format=jsonv2&limit=5&q=${encodeURIComponent(query)}`, { headers: HEADERS });
  if (!res.ok) throw new Error('Address search failed');
  const data = (await res.json()) as { display_name: string; lat: string; lon: string }[];
  return data.map((d) => ({ label: d.display_name, lat: parseFloat(d.lat), lon: parseFloat(d.lon) }));
}

export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(`${BASE}/reverse?format=jsonv2&lat=${lat}&lon=${lon}`, { headers: HEADERS });
    if (!res.ok) return '';
    const data = (await res.json()) as { display_name?: string };
    return data.display_name ?? '';
  } catch {
    return '';
  }
}
