import { isPointInPolygon, getDeliveryPriceForLocation } from './src/utils/geoUtils.js';

const zones = JSON.parse('[{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[-90.72117,19.352464],[-90.714477,19.351411],[-90.715233,19.347411],[-90.721046,19.348687],[-90.72117,19.352464]]]},"properties":{"nombre":"Zona 1","precio_envio":5}},{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[-90.745397,19.323136],[-90.739303,19.319652],[-90.737586,19.325161],[-90.741663,19.327713],[-90.745397,19.323136]]]},"properties":{"nombre":"tec","precio_envio":5}}]');

const pt = { lat: 19.35, lng: -90.718 };
console.log('Result for pt1:', getDeliveryPriceForLocation(pt, zones));
const pt2 = { lat: 19.324, lng: -90.740 };
console.log('Result for pt2:', getDeliveryPriceForLocation(pt2, zones));
