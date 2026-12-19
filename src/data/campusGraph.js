// ============================================================================
// NIT Hamirpur Real-World Road & Footpath Graph (OpenStreetMap + Open-Meteo)
// ============================================================================
import osmData from './osmCampusData.json';

export const NODES = osmData.nodes;
export const LANDMARKS = osmData.nodes.filter((n) => n.isLandmark);
export const RAW_EDGES = osmData.edges;

export function haversineDistance(a, b) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}