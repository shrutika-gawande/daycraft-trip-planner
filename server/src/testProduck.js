import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { fetchWeatherForCity, fetchPlacesForCity } from './plannerService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function main() {
  const testCity = process.argv[2] || 'London';
  console.log(`Testing Produck REST API for city: ${testCity}\n`);

  // 1. One test call flow for weather (Open-Meteo Geocoding + Open-Meteo Forecast via Produck)
  const weather = await fetchWeatherForCity(testCity);
  console.log('=== WEATHER TEST CALL RESULT ===');
  console.log(
    JSON.stringify(
      {
        location: weather.location,
        summary: weather.summary,
        sampleHourly: weather.hourly.slice(0, 4),
      },
      null,
      2
    )
  );

  // 2. One test call for places (Tavily instant search via Produck)
  const { venues, placesRouteId } = await fetchPlacesForCity(weather.location.name, weather.summary.rainLikely);
  console.log(`\n=== PLACES TEST CALL RESULT (${placesRouteId}) ===`);
  console.log(JSON.stringify(venues.slice(0, 6), null, 2));
}

main().catch((err) => {
  console.error('Test failed:', err.message, err.details || '');
  process.exit(1);
});
