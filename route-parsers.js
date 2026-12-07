function parseKML(text) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'application/xml');
    const coordinates = [];

    // Look for LineString coordinates
    const lineStrings = doc.querySelectorAll('LineString coordinates');
    lineStrings.forEach(coordElement => {
        const coordText = coordElement.textContent.trim();
        const points = coordText.split(/\s+/);
        
        points.forEach(point => {
            const parts = point.split(',');
            if (parts.length >= 2) {
                const lng = parseFloat(parts[0]);
                const lat = parseFloat(parts[1]);
                const alt = parts[2] ? parseFloat(parts[2]) : null;
                
                if (!isNaN(lat) && !isNaN(lng)) {
                    coordinates.push({ lat, lng, altitude: alt });
                }
            }
        });
    });

    // Also look for individual Placemark points
    const placemarks = doc.querySelectorAll('Placemark Point coordinates');
    placemarks.forEach(coordElement => {
        const coordText = coordElement.textContent.trim();
        const parts = coordText.split(',');
        if (parts.length >= 2) {
            const lng = parseFloat(parts[0]);
            const lat = parseFloat(parts[1]);
            const alt = parts[2] ? parseFloat(parts[2]) : null;
            
            if (!isNaN(lat) && !isNaN(lng)) {
                coordinates.push({ lat, lng, altitude: alt });
            }
        }
    });

    return coordinates;
}

function parseGeoJSON(text) {
    const data = JSON.parse(text);
    const coordinates = [];

    const extractCoordinates = (feature) => {
        const geometry = feature.geometry || feature;
        
        if (geometry.type === 'LineString') {
            geometry.coordinates.forEach(coord => {
                const [lng, lat, alt] = coord;
                if (!isNaN(lat) && !isNaN(lng)) {
                    coordinates.push({ 
                        lat, 
                        lng, 
                        altitude: alt || null,
                        timestamp: feature.properties?.time || null
                    });
                }
            });
        } else if (geometry.type === 'Point') {
            const [lng, lat, alt] = geometry.coordinates;
            if (!isNaN(lat) && !isNaN(lng)) {
                coordinates.push({ 
                    lat, 
                    lng, 
                    altitude: alt || null,
                    timestamp: feature.properties?.time || null
                });
            }
        } else if (geometry.type === 'MultiLineString') {
            geometry.coordinates.forEach(line => {
                line.forEach(coord => {
                    const [lng, lat, alt] = coord;
                    if (!isNaN(lat) && !isNaN(lng)) {
                        coordinates.push({ 
                            lat, 
                            lng, 
                            altitude: alt || null
                        });
                    }
                });
            });
        }
    };

    if (data.type === 'FeatureCollection') {
        data.features.forEach(extractCoordinates);
    } else if (data.type === 'Feature') {
        extractCoordinates(data);
    } else if (data.geometry) {
        extractCoordinates(data);
    }

    return coordinates;
}

function parseGPX(text) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'application/xml');
    const coordinates = [];

    // Look for track points
    const trackPoints = doc.querySelectorAll('trkpt');
    trackPoints.forEach(trkpt => {
        const lat = parseFloat(trkpt.getAttribute('lat'));
        const lng = parseFloat(trkpt.getAttribute('lon'));
        
        if (!isNaN(lat) && !isNaN(lng)) {
            const eleElement = trkpt.querySelector('ele');
            const timeElement = trkpt.querySelector('time');
            
            coordinates.push({
                lat,
                lng,
                altitude: eleElement ? parseFloat(eleElement.textContent) : null,
                timestamp: timeElement ? timeElement.textContent : null
            });
        }
    });

    // Also look for waypoints if no track points
    if (coordinates.length === 0) {
        const waypoints = doc.querySelectorAll('wpt');
        waypoints.forEach(wpt => {
            const lat = parseFloat(wpt.getAttribute('lat'));
            const lng = parseFloat(wpt.getAttribute('lon'));
            
            if (!isNaN(lat) && !isNaN(lng)) {
                const eleElement = wpt.querySelector('ele');
                const timeElement = wpt.querySelector('time');
                
                coordinates.push({
                    lat,
                    lng,
                    altitude: eleElement ? parseFloat(eleElement.textContent) : null,
                    timestamp: timeElement ? timeElement.textContent : null
                });
            }
        });
    }

    return coordinates;
}

