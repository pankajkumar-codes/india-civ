const COS22 = Math.cos((22 * Math.PI) / 180);
export const LON0 = 82.5, LAT0 = 22;
export function projectLonLat(lon: number, lat: number): [number, number] {
  return [(lon - LON0) * 111.32 * COS22, -(lat - LAT0) * 110.57];
}
