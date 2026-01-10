// src/services/geolocation.service.js
const axios = require('axios');
const calculateDistance = require('../utils/calculateDistance');
const constants = require('../utils/constants');

class GeolocationService {
  constructor() {
    // Initialize geocoding service
    this.geocodingApi = process.env.GEOCODING_API || 'nominatim';
    this.geocodingApiKey = process.env.GEOCODING_API_KEY;
  }

  /**
   * Calculate distance between two coordinates
   * @param {Number} lat1 - Latitude of point 1
   * @param {Number} lon1 - Longitude of point 1
   * @param {Number} lat2 - Latitude of point 2
   * @param {Number} lon2 - Longitude of point 2
   * @param {String} unit - Unit of measurement ('km' or 'mi')
   * @returns {Number} Distance in specified unit
   */
  calculateDistance(lat1, lon1, lat2, lon2, unit = 'km') {
    const distanceKm = calculateDistance(lat1, lon1, lat2, lon2);
    
    if (unit === 'mi') {
      return distanceKm * 0.621371; // Convert km to miles
    }
    
    return distanceKm;
  }

  /**
   * Find locations within radius
   * @param {Array} locations - Array of location objects with coordinates
   * @param {Object} center - Center coordinates {lat, lng}
   * @param {Number} radius - Radius in kilometers
   * @returns {Array} Locations within radius
   */
  findLocationsWithinRadius(locations, center, radius) {
    const { lat, lng } = center;
    
    return locations.filter(location => {
      if (!location.coordinates || location.coordinates.length !== 2) {
        return false;
      }
      
      const [lng2, lat2] = location.coordinates;
      const distance = this.calculateDistance(lat, lng, lat2, lng2);
      
      location.distance = distance;
      return distance <= radius;
    });
  }

  /**
   * Sort locations by distance from center
   * @param {Array} locations - Array of location objects
   * @param {Object} center - Center coordinates {lat, lng}
   * @returns {Array} Sorted locations
   */
  sortLocationsByDistance(locations, center) {
    const { lat, lng } = center;
    
    return locations.map(location => {
      if (location.coordinates && location.coordinates.length === 2) {
        const [lng2, lat2] = location.coordinates;
        location.distance = this.calculateDistance(lat, lng, lat2, lng2);
      }
      return location;
    }).sort((a, b) => (a.distance || Infinity) - (b.distance || Infinity));
  }

  /**
   * Geocode address to coordinates
   * @param {String} address - Address string
   * @returns {Promise<Object>} Coordinates {lat, lng, address}
   */
  async geocodeAddress(address) {
    try {
      if (!address || typeof address !== 'string') {
        throw new Error('Valid address string is required');
      }

      let result;
      
      switch (this.geocodingApi) {
        case 'nominatim':
          result = await this.geocodeWithNominatim(address);
          break;
        case 'google':
          result = await this.geocodeWithGoogle(address);
          break;
        case 'mapbox':
          result = await this.geocodeWithMapbox(address);
          break;
        default:
          result = await this.geocodeWithNominatim(address);
      }

      return result;
    } catch (error) {
      console.error('Geocoding failed:', error.message);
      
      // Return default coordinates for Kathmandu as fallback
      return {
        lat: 27.7172,
        lng: 85.3240,
        address: address || 'Kathmandu, Nepal',
        source: 'fallback'
      };
    }
  }

  /**
   * Geocode using Nominatim (OpenStreetMap)
   * @param {String} address - Address string
   * @returns {Promise<Object>} Geocoded result
   */
  async geocodeWithNominatim(address) {
    const url = 'https://nominatim.openstreetmap.org/search';
    
    const response = await axios.get(url, {
      params: {
        q: address,
        format: 'json',
        limit: 1,
        countrycodes: 'np', // Limit to Nepal
        'accept-language': 'en'
      },
      headers: {
        'User-Agent': 'FarmConnect/1.0'
      }
    });

    if (!response.data || response.data.length === 0) {
      throw new Error('Address not found');
    }

    const result = response.data[0];
    
    return {
      lat: parseFloat(result.lat),
      lng: parseFloat(result.lon),
      address: result.display_name,
      source: 'nominatim',
      raw: result
    };
  }

  /**
   * Geocode using Google Maps API
   * @param {String} address - Address string
   * @returns {Promise<Object>} Geocoded result
   */
  async geocodeWithGoogle(address) {
    if (!this.geocodingApiKey) {
      throw new Error('Google Maps API key is required');
    }

    const url = 'https://maps.googleapis.com/maps/api/geocode/json';
    
    const response = await axios.get(url, {
      params: {
        address,
        key: this.geocodingApiKey,
        region: 'np' // Bias results to Nepal
      }
    });

    if (!response.data || response.data.status !== 'OK') {
      throw new Error(`Geocoding failed: ${response.data?.status || 'Unknown error'}`);
    }

    const result = response.data.results[0];
    
    return {
      lat: result.geometry.location.lat,
      lng: result.geometry.location.lng,
      address: result.formatted_address,
      source: 'google',
      raw: result
    };
  }

  /**
   * Geocode using Mapbox API
   * @param {String} address - Address string
   * @returns {Promise<Object>} Geocoded result
   */
  async geocodeWithMapbox(address) {
    if (!this.geocodingApiKey) {
      throw new Error('Mapbox API key is required');
    }

    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json`;
    
    const response = await axios.get(url, {
      params: {
        access_token: this.geocodingApiKey,
        country: 'np', // Limit to Nepal
        limit: 1
      }
    });

    if (!response.data || response.data.features.length === 0) {
      throw new Error('Address not found');
    }

    const result = response.data.features[0];
    
    return {
      lat: result.center[1],
      lng: result.center[0],
      address: result.place_name,
      source: 'mapbox',
      raw: result
    };
  }

  /**
   * Reverse geocode coordinates to address
   * @param {Number} lat - Latitude
   * @param {Number} lng - Longitude
   * @returns {Promise<Object>} Address information
   */
  async reverseGeocode(lat, lng) {
    try {
      if (typeof lat !== 'number' || typeof lng !== 'number') {
        throw new Error('Valid coordinates are required');
      }

      let result;
      
      switch (this.geocodingApi) {
        case 'nominatim':
          result = await this.reverseGeocodeWithNominatim(lat, lng);
          break;
        case 'google':
          result = await this.reverseGeocodeWithGoogle(lat, lng);
          break;
        case 'mapbox':
          result = await this.reverseGeocodeWithMapbox(lat, lng);
          break;
        default:
          result = await this.reverseGeocodeWithNominatim(lat, lng);
      }

      return result;
    } catch (error) {
      console.error('Reverse geocoding failed:', error.message);
      
      return {
        address: 'Unknown location',
        city: 'Unknown',
        country: 'Nepal',
        source: 'fallback'
      };
    }
  }

  /**
   * Reverse geocode using Nominatim
   * @param {Number} lat - Latitude
   * @param {Number} lng - Longitude
   * @returns {Promise<Object>} Address result
   */
  async reverseGeocodeWithNominatim(lat, lng) {
    const url = 'https://nominatim.openstreetmap.org/reverse';
    
    const response = await axios.get(url, {
      params: {
        lat,
        lon: lng,
        format: 'jsonv2',
        'accept-language': 'en'
      },
      headers: {
        'User-Agent': 'FarmConnect/1.0'
      }
    });

    if (!response.data) {
      throw new Error('Reverse geocoding failed');
    }

    const result = response.data;
    
    return {
      address: result.display_name,
      city: result.address?.city || result.address?.town || result.address?.village || 'Unknown',
      state: result.address?.state || 'Unknown',
      country: result.address?.country || 'Nepal',
      postcode: result.address?.postcode,
      source: 'nominatim',
      raw: result
    };
  }

  /**
   * Calculate bounding box for a location
   * @param {Number} lat - Latitude
   * @param {Number} lng - Longitude
   * @param {Number} radiusKm - Radius in kilometers
   * @returns {Object} Bounding box coordinates
   */
  calculateBoundingBox(lat, lng, radiusKm) {
    // Earth's radius in kilometers
    const earthRadius = 6371;
    
    // Convert radius from km to radians
    const radiusRad = radiusKm / earthRadius;
    
    // Convert latitude and longitude to radians
    const latRad = this.toRadians(lat);
    const lngRad = this.toRadians(lng);
    
    // Calculate min and max latitude
    const minLat = latRad - radiusRad;
    const maxLat = latRad + radiusRad;
    
    // Calculate min and max longitude
    const deltaLng = Math.asin(Math.sin(radiusRad) / Math.cos(latRad));
    const minLng = lngRad - deltaLng;
    const maxLng = lngRad + deltaLng;
    
    // Convert back to degrees
    return {
      minLat: this.toDegrees(minLat),
      maxLat: this.toDegrees(maxLat),
      minLng: this.toDegrees(minLng),
      maxLng: this.toDegrees(maxLng)
    };
  }

  /**
   * Convert degrees to radians
   * @param {Number} degrees - Angle in degrees
   * @returns {Number} Angle in radians
   */
  toRadians(degrees) {
    return degrees * (Math.PI / 180);
  }

  /**
   * Convert radians to degrees
   * @param {Number} radians - Angle in radians
   * @returns {Number} Angle in degrees
   */
  toDegrees(radians) {
    return radians * (180 / Math.PI);
  }

  /**
   * Calculate travel time between two locations
   * @param {Object} origin - Origin coordinates {lat, lng}
   * @param {Object} destination - Destination coordinates {lat, lng}
   * @param {String} mode - Travel mode ('driving', 'walking', 'bicycling')
   * @returns {Promise<Object>} Travel time and distance
   */
  async calculateTravelTime(origin, destination, mode = 'driving') {
    try {
      if (!this.geocodingApiKey) {
        // Fallback calculation based on distance
        const distance = this.calculateDistance(
          origin.lat,
          origin.lng,
          destination.lat,
          destination.lng
        );
        
        // Estimate travel time based on mode
        let speed;
        switch (mode) {
          case 'walking':
            speed = 5; // km/h
            break;
          case 'bicycling':
            speed = 15; // km/h
            break;
          case 'driving':
          default:
            speed = 40; // km/h (average in Nepal)
        }
        
        const timeHours = distance / speed;
        const timeMinutes = Math.round(timeHours * 60);
        
        return {
          distance: parseFloat(distance.toFixed(2)),
          distanceText: `${distance.toFixed(1)} km`,
          duration: timeMinutes,
          durationText: `${timeMinutes} mins`,
          mode,
          source: 'estimated'
        };
      }

      // Use Google Directions API if available
      if (this.geocodingApi === 'google') {
        return await this.calculateTravelTimeGoogle(origin, destination, mode);
      }

      // Use Mapbox Directions API if available
      if (this.geocodingApi === 'mapbox') {
        return await this.calculateTravelTimeMapbox(origin, destination, mode);
      }

      // Fallback to estimated calculation
      return this.calculateTravelTime(origin, destination, mode);
    } catch (error) {
      console.error('Travel time calculation failed:', error.message);
      
      // Return estimated values
      const distance = this.calculateDistance(
        origin.lat,
        origin.lng,
        destination.lat,
        destination.lng
      );
      
      return {
        distance: parseFloat(distance.toFixed(2)),
        distanceText: `${distance.toFixed(1)} km`,
        duration: Math.round(distance * 1.5), // Estimated minutes
        durationText: 'Estimated',
        mode,
        source: 'estimated_fallback'
      };
    }
  }

  /**
   * Calculate travel time using Google Directions API
   */
  async calculateTravelTimeGoogle(origin, destination, mode) {
    const url = 'https://maps.googleapis.com/maps/api/directions/json';
    
    const response = await axios.get(url, {
      params: {
        origin: `${origin.lat},${origin.lng}`,
        destination: `${destination.lat},${destination.lng}`,
        mode,
        key: this.geocodingApiKey,
        region: 'np'
      }
    });

    if (!response.data || response.data.status !== 'OK') {
      throw new Error(`Directions failed: ${response.data?.status || 'Unknown error'}`);
    }

    const route = response.data.routes[0].legs[0];
    
    return {
      distance: route.distance.value / 1000, // Convert meters to km
      distanceText: route.distance.text,
      duration: Math.round(route.duration.value / 60), // Convert seconds to minutes
      durationText: route.duration.text,
      mode,
      source: 'google'
    };
  }

  /**
   * Calculate travel time using Mapbox Directions API
   */
  async calculateTravelTimeMapbox(origin, destination, mode) {
    const profile = mode === 'walking' ? 'walking' : 
                   mode === 'bicycling' ? 'cycling' : 'driving';
    
    const url = `https://api.mapbox.com/directions/v5/mapbox/${profile}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}`;
    
    const response = await axios.get(url, {
      params: {
        access_token: this.geocodingApiKey,
        geometries: 'geojson',
        overview: 'simplified'
      }
    });

    if (!response.data || response.data.code !== 'Ok') {
      throw new Error(`Directions failed: ${response.data?.code || 'Unknown error'}`);
    }

    const route = response.data.routes[0];
    
    return {
      distance: route.distance / 1000, // Convert meters to km
      distanceText: `${(route.distance / 1000).toFixed(1)} km`,
      duration: Math.round(route.duration / 60), // Convert seconds to minutes
      durationText: `${Math.round(route.duration / 60)} mins`,
      mode,
      source: 'mapbox'
    };
  }

  /**
   * Get nearby cities/towns
   * @param {Number} lat - Latitude
   * @param {Number} lng - Longitude
   * @param {Number} radiusKm - Search radius in kilometers
   * @returns {Promise<Array>} Nearby locations
   */
  async getNearbyPlaces(lat, lng, radiusKm = 50) {
    try {
      // This would typically use a places API
      // For now, return a mock list of major cities in Nepal
      const nepaliCities = [
        { name: 'Kathmandu', lat: 27.7172, lng: 85.3240, type: 'capital' },
        { name: 'Pokhara', lat: 28.2096, lng: 83.9856, type: 'city' },
        { name: 'Lalitpur', lat: 27.6667, lng: 85.3167, type: 'city' },
        { name: 'Bharatpur', lat: 27.6833, lng: 84.4333, type: 'city' },
        { name: 'Birgunj', lat: 27.0000, lng: 84.8667, type: 'city' },
        { name: 'Biratnagar', lat: 26.4833, lng: 87.2833, type: 'city' },
        { name: 'Dharan', lat: 26.8167, lng: 87.2833, type: 'city' },
        { name: 'Butwal', lat: 27.7000, lng: 83.4500, type: 'city' },
        { name: 'Hetauda', lat: 27.4167, lng: 85.0333, type: 'city' },
        { name: 'Nepalgunj', lat: 28.0500, lng: 81.6167, type: 'city' }
      ];

      // Filter cities within radius
      const nearby = nepaliCities.filter(city => {
        const distance = this.calculateDistance(lat, lng, city.lat, city.lng);
        city.distance = distance;
        return distance <= radiusKm;
      });

      // Sort by distance
      nearby.sort((a, b) => a.distance - b.distance);

      return nearby;
    } catch (error) {
      console.error('Failed to get nearby places:', error);
      return [];
    }
  }

  /**
   * Validate coordinates
   * @param {Number} lat - Latitude
   * @param {Number} lng - Longitude
   * @returns {Boolean} True if coordinates are valid
   */
  isValidCoordinates(lat, lng) {
    return (
      typeof lat === 'number' &&
      typeof lng === 'number' &&
      lat >= -90 && lat <= 90 &&
      lng >= -180 && lng <= 180
    );
  }

  /**
   * Format coordinates for display
   * @param {Number} lat - Latitude
   * @param {Number} lng - Longitude
   * @param {String} format - Format string
   * @returns {String} Formatted coordinates
   */
  formatCoordinates(lat, lng, format = 'decimal') {
    if (!this.isValidCoordinates(lat, lng)) {
      return 'Invalid coordinates';
    }

    switch (format) {
      case 'dms': // Degrees, minutes, seconds
        return this.toDMS(lat, lng);
      case 'degree': // Degree symbol
        return `${lat.toFixed(6)}°, ${lng.toFixed(6)}°`;
      default: // Decimal
        return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    }
  }

  /**
   * Convert decimal coordinates to DMS format
   * @param {Number} lat - Latitude
   * @param {Number} lng - Longitude
   * @returns {String} DMS formatted coordinates
   */
  toDMS(lat, lng) {
    const latDirection = lat >= 0 ? 'N' : 'S';
    const lngDirection = lng >= 0 ? 'E' : 'W';
    
    const latAbs = Math.abs(lat);
    const lngAbs = Math.abs(lng);
    
    const latDeg = Math.floor(latAbs);
    const latMin = Math.floor((latAbs - latDeg) * 60);
    const latSec = ((latAbs - latDeg - latMin / 60) * 3600).toFixed(2);
    
    const lngDeg = Math.floor(lngAbs);
    const lngMin = Math.floor((lngAbs - lngDeg) * 60);
    const lngSec = ((lngAbs - lngDeg - lngMin / 60) * 3600).toFixed(2);
    
    return `${latDeg}°${latMin}'${latSec}"${latDirection} ${lngDeg}°${lngMin}'${lngSec}"${lngDirection}`;
  }
}

// Create singleton instance
const geolocationService = new GeolocationService();

module.exports = geolocationService;