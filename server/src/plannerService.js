import {
  callRoute,
  getCached,
  getRoute,
  ProduckError,
  searchRoutes,
  setCached,
} from './produckClient.js';

const INDOOR_KEYWORDS = [
  'museum',
  'gallery',
  'galleries',
  'art',
  'cathedral',
  'church',
  'basilica',
  'palace',
  'library',
  'market',
  'mall',
  'aquarium',
  'theater',
  'theatre',
  'opera',
  'temple',
  'hall',
  'food hall',
  'observatory',
  'planetarium',
  'conservatory',
  'cafe',
  'tea room',
  'bookstore',
  'cinema',
  'arcade',
  'spa',
  'castle',
];

const OUTDOOR_KEYWORDS = [
  'park',
  'garden',
  'gardens',
  'botanical',
  'square',
  'plaza',
  'bridge',
  'promenade',
  'beach',
  'hill',
  'viewpoint',
  'tower',
  'monument',
  'zoo',
  'pier',
  'river',
  'lake',
  'trail',
  'walk',
  'harbor',
  'harbour',
  'waterfront',
  'street',
  'district',
];

const JUNK_HEADING_PATTERNS = [
  /^top \d+/i,
  /^\d+\s*(best|top|secret|free|must|amazing|cool|fun|unique|unusual)/i,
  /^(best|free|top|secret|ultimate|complete)\s+(things|places|activities|sights|attractions|viewpoints|neighborhoods|museums|parks|restaurants)/i,
  /^things to do/i,
  /^places to visit/i,
  /^table of contents/i,
  /^conclusion/i,
  /^faq/i,
  /^more /i,
  /^read more/i,
  /^related/i,
  /^map of/i,
  /^getting around/i,
  /^tips for/i,
  /^where to stay/i,
  /^visit world-class/i,
  /^indoor activities/i,
];

function classifyIndoorOutdoor(text = '') {
  const lower = text.toLowerCase();
  const indoorHits = INDOOR_KEYWORDS.filter((kw) => lower.includes(kw)).length;
  const outdoorHits = OUTDOOR_KEYWORDS.filter((kw) => lower.includes(kw)).length;
  if (indoorHits > outdoorHits) return 'indoor';
  if (outdoorHits > indoorHits) return 'outdoor';
  if (indoorHits > 0) return 'indoor';
  return 'mixed';
}

function unwrapCallBody(response) {
  if (!response || typeof response !== 'object') return response;
  if (response.status && response.status >= 400) {
    const errMsg =
      (typeof response.body === 'object' && (response.body?.reason || response.body?.error || response.body?.message)) ||
      `Upstream provider returned status ${response.status}`;
    throw new ProduckError(errMsg, response.status, response.body);
  }
  return response.body ?? response.data ?? response.result ?? response;
}

function findCandidate(results, predicate) {
  const candidates = results?.candidates || results?.routes || [];
  return candidates.find(predicate) || candidates[0] || null;
}

export async function resolveWeatherRoutes() {
  const geoSearch = await searchRoutes({ query: 'search city geocoding', provider: 'open-meteo-geocoding' });
  const geoCandidate = findCandidate(geoSearch, (r) => r.method === 'GET' && r.path?.includes('search'));

  const forecastSearch = await searchRoutes({ query: 'hourly daily forecast', provider: 'open-meteo' });
  const forecastCandidate = findCandidate(forecastSearch, (r) => r.method === 'GET' && r.path?.includes('forecast'));

  if (!geoCandidate?.routeId || !forecastCandidate?.routeId) {
    throw new ProduckError('Could not locate Open-Meteo geocoding or forecast routes via Produck search.', 502);
  }

  const [geoSchema, forecastSchema] = await Promise.all([
    getRoute(geoCandidate.routeId),
    getRoute(forecastCandidate.routeId),
  ]);

  return {
    geoRouteId: geoCandidate.routeId,
    forecastRouteId: forecastCandidate.routeId,
    geoSchema,
    forecastSchema,
  };
}

export async function resolvePlacesRoute() {
  const tavilySearch = await searchRoutes({ query: 'search', provider: 'tavily' });
  const candidate = findCandidate(
    tavilySearch,
    (r) => r.method === 'POST' && r.path === '/search' && r.auth_status === 'instant'
  );

  if (!candidate?.routeId) {
    throw new ProduckError('Could not locate an instant places search route via Produck search.', 502);
  }

  const schema = await getRoute(candidate.routeId);
  return {
    placesRouteId: candidate.routeId,
    placesSchema: schema,
  };
}

function summarizePeriodWeather(hourly, startHour, endHour) {
  const slice = hourly.filter((h) => {
    const hour = Number(String(h.time).slice(11, 13));
    return !Number.isNaN(hour) && hour >= startHour && hour <= endHour;
  });
  if (!slice.length) return { avgTemp: null, maxRainProbability: null };

  const temps = slice.map((s) => s.temp).filter((t) => typeof t === 'number');
  const rains = slice.map((s) => s.rainProbability).filter((r) => typeof r === 'number');
  return {
    avgTemp: temps.length ? Number((temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1)) : null,
    maxRainProbability: rains.length ? Math.max(...rains) : null,
  };
}

export async function fetchWeatherForCity(city) {
  const { geoRouteId, forecastRouteId } = await resolveWeatherRoutes();

  const geoRes = unwrapCallBody(
    await callRoute({
      route_id: geoRouteId,
      query: { name: city, count: 1, language: 'en', format: 'json' },
    })
  );

  const loc = geoRes?.results?.[0];
  if (!loc) {
    throw new ProduckError(`City "${city}" not found. Try a major city name like Tokyo, London, or Paris.`, 404);
  }

  const forecastRes = unwrapCallBody(
    await callRoute({
      route_id: forecastRouteId,
      query: {
        latitude: String(loc.latitude),
        longitude: String(loc.longitude),
        hourly: 'temperature_2m,precipitation_probability,weather_code',
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code',
        forecast_days: 1,
        timezone: 'auto',
      },
    })
  );

  const daily = forecastRes?.daily || {};
  const hourlyObj = forecastRes?.hourly || {};
  const maxRainProb = Number(daily?.precipitation_probability_max?.[0] ?? 0);
  const rainLikely = maxRainProb >= 40;

  const hourly = (hourlyObj?.time || []).slice(0, 24).map((t, i) => ({
    time: t,
    hourLabel: String(t).slice(11, 16),
    temp: hourlyObj.temperature_2m?.[i] ?? null,
    rainProbability: hourlyObj.precipitation_probability?.[i] ?? null,
  }));

  return {
    location: {
      name: loc.name,
      country: loc.country,
      admin1: loc.admin1 || null,
      latitude: loc.latitude,
      longitude: loc.longitude,
      timezone: forecastRes?.timezone || loc.timezone || 'UTC',
    },
    summary: {
      tempMin: daily?.temperature_2m_min?.[0] ?? null,
      tempMax: daily?.temperature_2m_max?.[0] ?? null,
      maxRainProbability: maxRainProb,
      rainLikely,
      condition: rainLikely
        ? 'Rain likely — prioritizing indoor places'
        : 'Mostly dry — great for outdoor + indoor stops',
      unit: forecastRes?.daily_units?.temperature_2m_max || '°C',
      periods: {
        morning: summarizePeriodWeather(hourly, 9, 12),
        afternoon: summarizePeriodWeather(hourly, 13, 17),
        evening: summarizePeriodWeather(hourly, 18, 21),
      },
    },
    hourly,
    routesUsed: [geoRouteId, forecastRouteId],
  };
}

function cleanVenueTitle(rawTitle) {
  return rawTitle
    .replace(/^#+\s*/, '')
    .replace(/^\d+[\.\)]\s*/, '')
    .replace(/^\*\s*/, '')
    .replace(/\*\*/g, '')
    .split(/\s[–—|:]\s/)[0]
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim();
}

function isLikelyVenueName(name) {
  if (!name || name.length < 3 || name.length > 68) return false;
  if (JUNK_HEADING_PATTERNS.some((re) => re.test(name))) return false;
  if (name.split(' ').length > 8) return false;
  return true;
}

function extractVenuesFromSearchResults(items, city, rainLikely) {
  const venues = [];
  const seen = new Set();

  for (const item of items) {
    const rawContent = item.content || '';
    const segments = rawContent.split(/(?=#{1,4}\s|\*\s|\d+\.\s)/);

    let extractedCountForItem = 0;
    for (const seg of segments) {
      const headingMatch = seg.match(
        /^(?:#{1,4}\s+|\d+\.\s+|\*\s+\*?\*?|\*\*?)([^\n*#–—|:]+(?:\s+[^\n*#–—|:]+){0,6})/
      );
      if (!headingMatch) continue;

      const candidateName = cleanVenueTitle(headingMatch[1]);
      if (!isLikelyVenueName(candidateName)) continue;

      const key = candidateName.toLowerCase();
      if (seen.has(key) || key === city.toLowerCase()) continue;

      const cleanDesc = seg
        .replace(headingMatch[0], '')
        .replace(/[#*_`]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180);

      const setting = classifyIndoorOutdoor(`${candidateName} ${cleanDesc}`);
      seen.add(key);
      venues.push({
        id: `${key}-${venues.length}`,
        name: candidateName,
        description: cleanDesc || `Recommended stop in ${city}.`,
        setting,
        weatherFit:
          rainLikely && setting === 'indoor'
            ? 'Dry indoor shelter'
            : !rainLikely && setting === 'outdoor'
              ? 'Great for clear skies'
              : 'Flexible weather fit',
        url: item.url || null,
        sourceTitle: item.title || 'Travel Guide',
      });

      extractedCountForItem++;
      if (extractedCountForItem >= 2) break;
    }

    if (extractedCountForItem === 0 && item.title) {
      const fallbackName = cleanVenueTitle(item.title);
      const key = fallbackName.toLowerCase();
      if (isLikelyVenueName(fallbackName) && !seen.has(key) && key !== city.toLowerCase()) {
        seen.add(key);
        const cleanDesc = rawContent.replace(/[#*_`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 180);
        const setting = classifyIndoorOutdoor(`${fallbackName} ${cleanDesc}`);
        venues.push({
          id: `${key}-${venues.length}`,
          name: fallbackName,
          description: cleanDesc || `Top highlight in ${city}.`,
          setting,
          weatherFit:
            rainLikely && setting === 'indoor'
              ? 'Dry indoor shelter'
              : !rainLikely && setting === 'outdoor'
                ? 'Great for clear skies'
                : 'Flexible weather fit',
          url: item.url || null,
          sourceTitle: item.title,
        });
      }
    }
  }

  return venues;
}

export async function fetchPlacesForCity(city, rainLikely) {
  const { placesRouteId } = await resolvePlacesRoute();

  const query = rainLikely
    ? `best indoor museums galleries food halls historic landmarks to visit in ${city}`
    : `top parks viewpoints landmarks museums cafes neighborhoods to visit in ${city}`;

  const placesRes = unwrapCallBody(
    await callRoute({
      route_id: placesRouteId,
      body: {
        query,
        search_depth: 'basic',
        max_results: 8,
      },
    })
  );

  const items = placesRes?.results || [];
  const venues = extractVenuesFromSearchResults(items, city, rainLikely);
  return { venues, placesRouteId };
}

function pickPlacesForDay(places, rainLikely) {
  const indoor = places.filter((p) => p.setting === 'indoor');
  const outdoor = places.filter((p) => p.setting === 'outdoor');
  const mixed = places.filter((p) => p.setting === 'mixed');

  const ordered = rainLikely
    ? [...indoor, ...mixed, ...outdoor]
    : [...outdoor, ...mixed, ...indoor];

  return {
    morning: ordered.slice(0, 2),
    afternoon: ordered.slice(2, 4),
    evening: ordered.slice(4, 6),
    extraCandidates: ordered.slice(6),
  };
}

export async function buildTripDayPlan(city) {
  const normalizedCity = city.trim().toLowerCase();
  const cacheKey = `plan:${normalizedCity}`;
  const cached = getCached(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const startedAt = Date.now();
  const weather = await fetchWeatherForCity(city.trim());
  const { venues, placesRouteId } = await fetchPlacesForCity(weather.location.name, weather.summary.rainLikely);

  const slots = pickPlacesForDay(venues, weather.summary.rainLikely);
  const plan = {
    city: weather.location,
    weather: weather.summary,
    hourly: weather.hourly,
    plan: [
      {
        period: 'Morning',
        timeRange: '9:00 AM – 12:00 PM',
        forecast: weather.summary.periods.morning,
        places: slots.morning,
      },
      {
        period: 'Afternoon',
        timeRange: '1:00 PM – 5:00 PM',
        forecast: weather.summary.periods.afternoon,
        places: slots.afternoon,
      },
      {
        period: 'Evening',
        timeRange: '6:00 PM – 9:00 PM',
        forecast: weather.summary.periods.evening,
        places: slots.evening,
      },
    ],
    extraCandidates: slots.extraCandidates,
    totalCandidates: venues.length,
    produck: {
      routesUsed: [...weather.routesUsed, placesRouteId],
      latencyMs: Date.now() - startedAt,
    },
    cached: false,
  };

  setCached(cacheKey, plan, 10 * 60 * 1000);
  return plan;
}
