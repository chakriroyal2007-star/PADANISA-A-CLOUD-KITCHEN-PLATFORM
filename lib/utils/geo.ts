const EARTH_RADIUS_KM = 6371;

export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export interface RoadRouteResult {
  available: boolean;
  distanceKm: number | null;
  durationMinutes: number | null;
  coordinates: [number, number][];
}

/**
 * Queries an OSRM-compatible routing provider.
 * Never fabricates road distances or ETAs if the provider fails.
 */
export async function fetchOsrmRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<RoadRouteResult> {
  const baseUrl = process.env.OSRM_BASE_URL || "https://router.project-osrm.org";
  const url = `${baseUrl}/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      return { available: false, distanceKm: null, durationMinutes: null, coordinates: [] };
    }

    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route) {
      return { available: false, distanceKm: null, durationMinutes: null, coordinates: [] };
    }

    const coords: [number, number][] = Array.isArray(route.geometry?.coordinates)
      ? route.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng])
      : [];

    return {
      available: true,
      distanceKm: Math.round((route.distance / 1000) * 100) / 100,
      durationMinutes: Math.max(1, Math.round(route.duration / 60)),
      coordinates: coords,
    };
  } catch {
    return { available: false, distanceKm: null, durationMinutes: null, coordinates: [] };
  }
}
