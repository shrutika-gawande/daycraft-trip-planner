import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudRain,
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Thermometer,
  Trees,
  Umbrella,
} from 'lucide-react';
import AtmosphericBackdrop from './components/AtmosphericBackdrop.jsx';
import './App.css';

const DEMO_CITIES = ['London', 'Tokyo', 'Seattle', 'Paris', 'New York'];

const PERIOD_WINDOWS = {
  Morning: [9, 12],
  Afternoon: [13, 17],
  Evening: [18, 21],
};

function SettingBadge({ setting }) {
  if (setting === 'indoor') {
    return (
      <span className="badge badge-indoor">
        <Building2 size={12} /> Indoor
      </span>
    );
  }
  if (setting === 'outdoor') {
    return (
      <span className="badge badge-outdoor">
        <Trees size={12} /> Outdoor
      </span>
    );
  }
  return (
    <span className="badge badge-mixed">
      <Compass size={12} /> Mixed
    </span>
  );
}

export default function App() {
  const [cityInput, setCityInput] = useState('London');
  const [activeCity, setActiveCity] = useState('London');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [settingFilter, setSettingFilter] = useState('all');
  const [activePeriod, setActivePeriod] = useState('Morning');
  const [selectedHourIdx, setSelectedHourIdx] = useState(null);
  const [expandedPlaceId, setExpandedPlaceId] = useState(null);
  const [showExtras, setShowExtras] = useState(false);

  async function loadPlan(cityName) {
    const trimmed = cityName.trim();
    if (!trimmed) {
      setError('Enter a city name to generate a day plan.');
      return;
    }

    setLoading(true);
    setError(null);
    setActiveCity(trimmed);
    setCityInput(trimmed);
    setExpandedPlaceId(null);
    setSelectedHourIdx(null);

    try {
      const res = await fetch(`/api/plan?city=${encodeURIComponent(trimmed)}`);
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || `Request failed with status ${res.status}`);
      }
      setData(payload);
    } catch (err) {
      setError(err.message || 'Could not load trip plan.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPlan('London');
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    loadPlan(cityInput);
  }

  const rainLikely = Boolean(data?.weather?.rainLikely);
  const themeClass = data ? (rainLikely ? 'theme-rain' : 'theme-clear') : '';

  const selectedHour = useMemo(() => {
    if (!data?.hourly?.length) return null;
    if (selectedHourIdx !== null && data.hourly[selectedHourIdx]) {
      return data.hourly[selectedHourIdx];
    }
    return data.hourly[12] || data.hourly[0];
  }, [data, selectedHourIdx]);

  const activeWindow = PERIOD_WINDOWS[activePeriod] || [9, 12];

  return (
    <div className={`app-shell ${themeClass}`}>
      <AtmosphericBackdrop rainLikely={rainLikely} hasData={Boolean(data)} />
      <main className="container">
        <header className="topbar">
          <div className="brand">
            <div className="brand-mark">
              <Compass size={20} />
            </div>
            <div>
              <h1 className="brand-title">DayCraft</h1>
              <p className="brand-sub">Weather-Adaptive Trip Day Planner</p>
            </div>
          </div>

          <div className="telemetry-pill">
            {data ? (
              <>
                <span className={data.cached ? 'dot-cached' : 'dot-live'} />
                <span>
                  Produck API · {data.cached ? 'CACHED' : `LIVE ${data.produck?.latencyMs ?? '—'}ms`} ·{' '}
                  {data.totalCandidates ?? 0} spots
                </span>
              </>
            ) : (
              <>
                <span className="dot-live" />
                <span>Produck REST Ready</span>
              </>
            )}
          </div>
        </header>

        <section className="hero-panel">
          <h2 className="hero-headline">Plan a weather-smart day in any city.</h2>
          <p className="hero-copy">
            Powered by live forecast &amp; place discovery through Produck — automatically shifting to indoor museums,
            galleries, and halls when rain is likely.
          </p>

          <form className="search-form" onSubmit={handleSubmit}>
            <div className="search-input-wrap">
              <Search size={18} className="search-icon" />
              <input
                type="text"
                className="search-input"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="Enter any city (e.g. London, Tokyo, Seattle, Paris)..."
                aria-label="City name"
              />
            </div>
            <button type="submit" className="primary-btn" disabled={loading}>
              {loading ? <Loader2 size={18} className="spin" /> : <Sparkles size={18} />}
              {loading ? 'Planning...' : 'Build Day Plan'}
            </button>
          </form>

          <div className="quick-cities">
            <span className="quick-label">Try a city:</span>
            {DEMO_CITIES.map((city) => (
              <button
                key={city}
                type="button"
                className={`chip-btn ${activeCity.toLowerCase() === city.toLowerCase() ? 'active' : ''}`}
                onClick={() => loadPlan(city)}
                disabled={loading}
              >
                {city}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div className="error-card" role="alert">
            <div className="error-left">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
            <button type="button" className="retry-btn" onClick={() => loadPlan(activeCity)}>
              <RefreshCw size={15} /> Retry
            </button>
          </div>
        )}

        {loading && !data && (
          <div className="skeleton-grid">
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
          </div>
        )}

        {data && (
          <>
            <section className="weather-card">
              <div className="weather-top">
                <div>
                  <h2 className="city-heading">
                    <MapPin size={20} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                    {data.city.name}
                    {data.city.admin1 ? `, ${data.city.admin1}` : ''} · {data.city.country}
                  </h2>
                  <p className="city-meta">
                    {data.city.latitude.toFixed(3)}, {data.city.longitude.toFixed(3)} · {data.city.timezone}
                  </p>
                </div>

                <div className="weather-stats">
                  <div className="stat-box">
                    <span className="stat-label">Temp Range</span>
                    <span className="stat-value">
                      <Thermometer size={16} />
                      {data.weather.tempMin}–{data.weather.tempMax}
                      {data.weather.unit}
                    </span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-label">Peak Rain</span>
                    <span className="stat-value">
                      {rainLikely ? <CloudRain size={16} /> : <Sun size={16} />}
                      {data.weather.maxRainProbability}%
                    </span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-label">Mode</span>
                    <span className="stat-value">
                      <Umbrella size={16} />
                      {rainLikely ? 'Indoor First' : 'Balanced'}
                    </span>
                  </div>
                </div>
              </div>

              <div className={`strategy-banner ${rainLikely ? 'rain' : 'clear'}`}>
                <span>{data.weather.condition}</span>
                <span>Click a time block below to highlight its hourly weather window</span>
              </div>

              {data.hourly?.length > 0 && (
                <>
                  <div className="hourly-header">
                    <span>24h Rain &amp; Temperature Curve ({activePeriod} highlighted)</span>
                    {selectedHour && (
                      <span className="hourly-readout">
                        {selectedHour.hourLabel} · {selectedHour.temp}
                        {data.weather.unit} · {selectedHour.rainProbability ?? 0}% rain
                      </span>
                    )}
                  </div>
                  <div className="hourly-strip">
                    {data.hourly.map((h, idx) => {
                      const hourNum = Number(String(h.time).slice(11, 13));
                      const inSlot = hourNum >= activeWindow[0] && hourNum <= activeWindow[1];
                      const rainPct = Math.max(8, Math.min(100, h.rainProbability ?? 0));
                      const isHighRain = (h.rainProbability ?? 0) >= 40;
                      return (
                        <button
                          key={h.time}
                          type="button"
                          className={`hour-bar-btn ${inSlot ? 'in-slot' : ''} ${
                            selectedHourIdx === idx ? 'selected' : ''
                          }`}
                          onMouseEnter={() => setSelectedHourIdx(idx)}
                          onClick={() => setSelectedHourIdx(idx)}
                          title={`${h.hourLabel}: ${h.temp}${data.weather.unit}, ${h.rainProbability ?? 0}% rain`}
                        >
                          <div className="bar-track">
                            <div
                              className={`bar-fill ${isHighRain ? 'rain-high' : 'rain-low'}`}
                              style={{ height: `${rainPct}%` }}
                            />
                          </div>
                          <span className="hour-label">{String(h.hourLabel).slice(0, 2)}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </section>

            <div className="controls-row">
              <h3 className="section-title">Your Morning, Afternoon &amp; Evening Plan</h3>
              <div className="filter-pills">
                {[
                  { id: 'all', label: 'All Places' },
                  { id: 'indoor', label: 'Indoor Only' },
                  { id: 'outdoor', label: 'Outdoor / Mixed' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`chip-btn ${settingFilter === tab.id ? 'active' : ''}`}
                    onClick={() => setSettingFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <section className="period-grid">
              {data.plan.map((slot) => {
                const filteredPlaces = slot.places.filter((p) => {
                  if (settingFilter === 'indoor') return p.setting === 'indoor';
                  if (settingFilter === 'outdoor') return p.setting === 'outdoor' || p.setting === 'mixed';
                  return true;
                });

                return (
                  <div
                    key={slot.period}
                    className={`period-column ${activePeriod === slot.period ? 'highlighted' : ''}`}
                  >
                    <div
                      className="period-head"
                      onClick={() => setActivePeriod(slot.period)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setActivePeriod(slot.period);
                      }}
                    >
                      <div>
                        <h4 className="period-name">{slot.period}</h4>
                        <span className="period-time">
                          <Clock size={13} /> {slot.timeRange}
                        </span>
                      </div>
                      {slot.forecast?.avgTemp !== null && (
                        <span className="period-weather-chip">
                          {slot.forecast.avgTemp}
                          {data.weather.unit} · {slot.forecast.maxRainProbability ?? 0}% rain
                        </span>
                      )}
                    </div>

                    {filteredPlaces.length === 0 ? (
                      <div className="empty-slot">No {settingFilter} stops in this time block.</div>
                    ) : (
                      filteredPlaces.map((place) => {
                        const isExpanded = expandedPlaceId === place.id;
                        return (
                          <article
                            key={place.id}
                            className="place-card"
                            onClick={() => setExpandedPlaceId(isExpanded ? null : place.id)}
                          >
                            <div className="place-badges">
                              <SettingBadge setting={place.setting} />
                              <span className="badge badge-fit">{place.weatherFit}</span>
                            </div>
                            <h5 className="place-title">{place.name}</h5>
                            <p className={`place-desc ${isExpanded ? '' : 'clamped'}`}>{place.description}</p>
                            <div className="place-footer">
                              <span>{isExpanded ? 'Click to collapse' : 'Click for details'}</span>
                              {place.url && (
                                <a
                                  href={place.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="source-link"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  Guide <ExternalLink size={12} />
                                </a>
                              )}
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </section>

            {data.extraCandidates?.length > 0 && (
              <section className="extras-section">
                <button
                  type="button"
                  className="extras-toggle"
                  onClick={() => setShowExtras((prev) => !prev)}
                >
                  <span>More Discovered Spots in {data.city.name} ({data.extraCandidates.length})</span>
                  {showExtras ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {showExtras && (
                  <div className="extras-grid">
                    {data.extraCandidates.map((place) => (
                      <article key={place.id} className="place-card">
                        <div className="place-badges">
                          <SettingBadge setting={place.setting} />
                        </div>
                        <h5 className="place-title">{place.name}</h5>
                        <p className="place-desc clamped">{place.description}</p>
                        {place.url && (
                          <div className="place-footer">
                            <span />
                            <a href={place.url} target="_blank" rel="noreferrer" className="source-link">
                              Guide <ExternalLink size={12} />
                            </a>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
