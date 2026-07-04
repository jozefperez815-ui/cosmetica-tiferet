/**
 * Algoritmo punto en polígono (Ray casting) para GeoJSON
 * @param {Array} point - [lat, lng]
 * @param {Array} polygonVertices - Array de vértices [lng, lat] del polígono GeoJSON
 * @returns {boolean}
 */
export const isPointInPolygon = (point, polygonVertices) => {
  const x = point[1]; // lng
  const y = point[0]; // lat
  let inside = false;
  for (let i = 0, j = polygonVertices.length - 1; i < polygonVertices.length; j = i++) {
    const xi = polygonVertices[i][0], yi = polygonVertices[i][1];
    const xj = polygonVertices[j][0], yj = polygonVertices[j][1];

    const intersect = ((yi > y) !== (yj > y)) &&
      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

/**
 * Encuentra el precio de la zona correspondiente a un punto
 * @param {Object} point - { lat, lng }
 * @param {Array} zones - Arreglo de zonas GeoJSON (FeatureCollection -> features)
 * @returns {Number|null} - Retorna el precio o null si no está en ninguna zona
 */
export const getDeliveryPriceForLocation = (point, zones) => {
  if (!point || !point.lat || !point.lng || !zones || !Array.isArray(zones)) {
    return null;
  }

  for (const feature of zones) {
    if (feature.geometry && feature.geometry.type === 'Polygon') {
      const polygon = feature.geometry.coordinates[0]; // Asumiendo polígono simple sin agujeros
      if (isPointInPolygon([point.lat, point.lng], polygon)) {
        return parseFloat(feature.properties?.precio_envio) || 0;
      }
    }
  }

  return null;
};
