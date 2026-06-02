/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  Sun,
  Moon,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudDrizzle,
  CloudFog,
  Wind,
  Droplets,
  Thermometer,
  MapPin,
  Search,
  Star,
  Trash2,
  LogOut,
  ShieldAlert,
  Sparkles,
  RefreshCcw,
  Compass,
  Calendar,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  LogIn,
  Layers,
  Heart
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { WeatherReport, FavoriteLocation, SearchResult, SessionData } from "../types.js";
import WeatherAlertBanner from "./WeatherAlertBanner.js";

// Mapping WMO codes to Lucide icons
export function getWeatherIcon(code: number, isDay: boolean = true, sizeClass = "h-10 w-10") {
  switch (code) {
    case 0:
      return isDay ? (
        <Sun className={`${sizeClass} text-amber-400 animate-[spin_40s_linear_infinite]`} />
      ) : (
        <Moon className={`${sizeClass} text-indigo-300`} />
      );
    case 1:
    case 2:
      return <Cloud className={`${sizeClass} text-sky-200`} />;
    case 3:
      return <Cloud className={`${sizeClass} text-slate-400 animate-pulse`} />;
    case 45:
    case 48:
      return <CloudFog className={`${sizeClass} text-slate-300`} />;
    case 51:
    case 53:
    case 55:
    case 56:
    case 57:
      return <CloudDrizzle className={`${sizeClass} text-sky-300`} />;
    case 61:
    case 63:
    case 65:
    case 66:
    case 67:
    case 80:
    case 81:
    case 82:
      return <CloudRain className={`${sizeClass} text-sky-400 animate-[bounce_2s_infinite]`} />;
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return <CloudSnow className={`${sizeClass} text-indigo-100 animate-[bounce_2.5s_infinite]`} />;
    case 95:
    case 96:
    case 99:
      return <CloudLightning className={`${sizeClass} text-yellow-400 animate-pulse`} />;
    default:
      return <Cloud className={`${sizeClass} text-slate-300`} />;
  }
}

interface WeatherDashboardProps {
  session: SessionData | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenAdmin: () => void;
}

export default function WeatherDashboard({
  session,
  onOpenAuth,
  onLogout,
  onOpenAdmin,
}: WeatherDashboardProps) {
  const [useFahrenheit, setUseFahrenheit] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [favorites, setFavorites] = useState<FavoriteLocation[]>([]);
  const [weather, setWeather] = useState<WeatherReport | null>(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [simulateAlert, setSimulateAlert] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Custom Label Adding favorites popup modal flow
  const [isAddingFav, setIsAddingFav] = useState(false);
  const [customFavLabel, setCustomFavLabel] = useState("");

  // Recent searches list saved to localStorage
  const [recentSearches, setRecentSearches] = useState<SearchResult[]>([]);

  // Carousels Scroll Refs for custom scroll controls of the hourly predictions
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Load default weather London on startup
    fetchWeatherByCity("London");

    // Load recent searches from localStorage
    const saved = localStorage.getItem("weather_recent_searches");
    if (saved) {
      try {
        setRecentSearches(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse recent searches");
      }
    }
  }, []);

  // Sync favorites when user logs in or changes
  useEffect(() => {
    if (session) {
      fetchFavorites();
    } else {
      setFavorites([]);
    }
  }, [session]);

  // Re-fetch weather when simulation toggle is flipped to dynamically request simulated alert code
  useEffect(() => {
    if (weather) {
      fetchWeatherByCoords(weather.current.lat, weather.current.lon, weather.current.city_name);
    }
  }, [simulateAlert]);

  // Reset dismissed alerts whenever city shifts
  useEffect(() => {
    if (weather?.current.city_name) {
      setDismissedAlertIds([]);
    }
  }, [weather?.current.city_name]);

  const fetchFavorites = async () => {
    try {
      const response = await fetch("/api/user/favorites", {
        headers: { Authorization: `Bearer ${session?.token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setFavorites(data);
      }
    } catch (e) {
      console.error("Failed to fetch favorites");
    }
  };

  const fetchWeather = async (params: string) => {
    setLoading(true);
    setError(null);
    try {
      const simSuffix = simulateAlert ? "&simulate=true" : "";
      const response = await fetch(`/api/weather/current?${params}${simSuffix}`);
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Unable to retrieve meteorological readings.");
      }
      const data: WeatherReport = await response.json();
      setWeather(data);

      // Save to recent search history
      const newSearch: SearchResult = {
        name: data.current.city_name,
        latitude: data.current.lat,
        longitude: data.current.lon,
        country: data.current.country,
      };

      setRecentSearches((prev) => {
        const filtered = prev.filter(
          (item) => item.name.toLowerCase() !== newSearch.name.toLowerCase()
        );
        const updated = [newSearch, ...filtered].slice(0, 5);
        localStorage.setItem("weather_recent_searches", JSON.stringify(updated));
        return updated;
      });
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const fetchWeatherByCity = (city: string) => {
    fetchWeather(`city=${encodeURIComponent(city)}`);
  };

  const fetchWeatherByCoords = (lat: number, lon: number, name: string) => {
    fetchWeather(`lat=${lat}&lon=${lon}&city=${encodeURIComponent(name)}`);
  };

  // Autocomplete debounced lookup
  useEffect(() => {
    if (searchQuery.trim().length === 0) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const response = await fetch(`/api/weather/search?q=${encodeURIComponent(searchQuery)}`);
        if (response.ok) {
          const data = await response.json();
          setSearchResults(data);
        }
      } catch (e) {
        console.error("Geocoding lookup failed");
      } finally {
        setSearchLoading(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectSearchResult = (result: SearchResult) => {
    fetchWeatherByCoords(result.latitude, result.longitude, result.name);
    setSearchQuery("");
    setSearchResults([]);
  };

  // Add Current City to Favorites with optional custom label
  const handleAddFavoriteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) {
      onOpenAuth();
      return;
    }
    if (!weather) return;

    try {
      const response = await fetch("/api/user/favorites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          city_name: weather.current.city_name,
          lat: weather.current.lat,
          lon: weather.current.lon,
          custom_label: customFavLabel.trim() || undefined,
        }),
      });

      if (response.ok) {
        fetchFavorites();
        setIsAddingFav(false);
        setCustomFavLabel("");
      } else {
        const errData = await response.json();
        alert(errData.error || "Unable to save location.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteFavorite = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!session) return;
    try {
      const response = await fetch(`/api/user/favorites/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (response.ok) {
        fetchFavorites();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Scroll actions for hourly weather carousel
  const scrollCarousel = (direction: "left" | "right") => {
    if (carouselRef.current) {
      const scrollAmount = 300;
      carouselRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const isCurrentFavorite = weather && favorites.some(
    (f) => f.city_name.toLowerCase() === weather.current.city_name.toLowerCase()
  );

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-slate-50 text-slate-900 font-sans antialiased">
      {/* 1. SIDEBAR CONFIGURATION PANEL */}
      <aside className="w-full lg:w-80 shrink-0 border-b lg:border-r border-slate-200 bg-white p-6 flex flex-col justify-between gap-6">
        <div>
          {/* Brand Row */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center text-white">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-bold tracking-tight text-slate-900 leading-none text-base">ClimateHub</h1>
                <span className="text-[10px] text-blue-500 font-semibold tracking-widest uppercase">Meteorology</span>
              </div>
            </div>

            {/* °C / °F Switch Toggle */}
            <div className="flex items-center bg-slate-105 bg-slate-100 p-0.5 rounded-xl border border-slate-200/60 shadow-xs" id="sidebar-toggle-unit">
              <button
                onClick={() => setUseFahrenheit(false)}
                className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${!useFahrenheit ? 'bg-blue-500 text-white shadow-xs' : 'text-slate-400 hover:text-slate-650 cursor-pointer'}`}
              >
                °C
              </button>
              <button
                onClick={() => setUseFahrenheit(true)}
                className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${useFahrenheit ? 'bg-blue-500 text-white shadow-xs' : 'text-slate-400 hover:text-slate-650 cursor-pointer'}`}
              >
                °F
              </button>
            </div>
          </div>

          {/* Core Autocomplete Search */}
          <div className="relative mb-6" id="autocomplete-search-container">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search climate centers..."
                className="w-full rounded-xl border-none bg-slate-100 py-2.5 pl-9 pr-8 text-sm placeholder-slate-400 text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none hover:bg-slate-200/50 transition-all"
                id="search-input"
              />
              {searchLoading && (
                <div className="absolute right-3 top-2.5 flex items-center">
                  <RefreshCcw className="h-4 w-4 text-blue-500 animate-spin" />
                </div>
              )}
            </div>

            {/* Results Popover dropdown */}
            <AnimatePresence>
              {searchResults.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 5 }}
                  className="absolute left-0 right-0 z-40 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
                  id="search-results-dropdown"
                >
                  {searchResults.map((result, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSelectSearchResult(result)}
                      className="flex w-full items-center gap-2.5 rounded-lg py-2 px-3 text-left text-xs text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <MapPin className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                      <div className="overflow-hidden">
                        <p className="font-semibold truncate text-slate-800">{result.name}</p>
                        <p className="text-[10px] text-slate-400 font-medium truncate">
                          {result.admin1 ? `${result.admin1}, ` : ""}
                          {result.country}
                        </p>
                      </div>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Quick chip links for saved Location Favorites */}
          <div className="mb-6">
            <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center justify-between">
              <span>Primary Watchlist Locations</span>
              {favorites.length > 0 && <span className="text-[9px] font-semibold text-blue-500 font-mono">{favorites.length} node(s)</span>}
            </h2>

            {favorites.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center bg-slate-50">
                <Heart className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
                <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Watchlist Unseeded</p>
                <p className="text-[10px] text-slate-500 mt-1 leading-normal">
                  {session ? "Star a city to save custom alerts" : "Log in to compile favorite systems"}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {favorites.map((fav) => {
                  const isActive = weather && fav.city_name.toLowerCase() === weather.current.city_name.toLowerCase();
                  return (
                    <div
                      key={fav.id}
                      onClick={() => fetchWeatherByCoords(fav.lat, fav.lon, fav.city_name)}
                      className={`group flex items-center justify-between rounded-xl border py-2.5 px-3 cursor-pointer transition-all ${
                        isActive
                          ? "bg-blue-50 text-blue-700 border-blue-100 shadow-xs"
                          : "border-slate-100 bg-slate-50 hover:bg-slate-100/80 text-slate-600"
                      }`}
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        <MapPin className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-blue-500' : 'text-slate-400'}`} />
                        <div className="overflow-hidden">
                          <p className={`text-xs font-semibold truncate leading-tight ${isActive ? 'text-blue-700' : 'text-slate-700 group-hover:text-slate-900'}`}>
                            {fav.city_name}
                          </p>
                          {fav.custom_label && (
                            <span className={`inline-block mt-0.5 rounded px-1.5 py-0.2 text-[8px] uppercase font-semibold font-mono tracking-wider ${
                              isActive ? 'bg-blue-500/15 text-blue-600' : 'bg-slate-200/60 text-slate-500'
                            }`}>
                              {fav.custom_label}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={(e) => handleDeleteFavorite(fav.id, e)}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Searches (up to 5 cities) */}
          {recentSearches.length > 0 && (
            <div>
              <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2.5">
                Recent Searches
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {recentSearches.map((city, idx) => (
                  <button
                    key={idx}
                    onClick={() => fetchWeatherByCoords(city.latitude, city.longitude, city.name)}
                    className="flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200/50 px-2.5 py-1 text-xs text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                  >
                    <MapPin className="h-2.5 w-2.5 text-slate-400" />
                    <span className="truncate max-w-24 font-medium">{city.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 2. AUTHENTICATION & ADMIN ROLES BOTTOM ACTIONS PANEL */}
        <div className="border-t border-slate-100 pt-5 text-xs text-slate-500">
          {session ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="overflow-hidden pr-2">
                  <p className="text-[10px] text-blue-500 font-mono tracking-wider font-semibold uppercase">
                    Observer Auth Enabled
                  </p>
                  <p className="font-semibold text-slate-700 truncate text-xs">{session.user.email}</p>
                </div>
                {session.user.role === "admin" && (
                  <span className="rounded bg-blue-50 text-blue-600 border border-blue-100 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-widest font-mono">
                    Admin Node
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                {session.user.role === "admin" && (
                  <button
                    onClick={onOpenAdmin}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-blue-100 bg-blue-50 text-blue-605 text-blue-600 hover:bg-blue-100/50 py-2.5 text-xs font-semibold font-mono tracking-wider uppercase cursor-pointer transition-colors"
                    id="sidebar-btn-admin"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    System Telemetry Logs
                  </button>
                )}
                
                <button
                  onClick={onLogout}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-250 border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 py-2.5 text-xs font-semibold text-slate-705 text-slate-700 cursor-pointer transition-colors shadow-xs"
                  id="sidebar-btn-logout"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out Observing Node
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center bg-slate-50 border border-slate-100 rounded-xl p-4">
              <p className="text-xs text-slate-500 mb-3 font-medium">Sync favorites coordinates and inspect request logs</p>
              <button
                onClick={onOpenAuth}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-500 hover:bg-blue-605 hover:bg-blue-600 py-2.5 text-xs text-white font-bold tracking-wide uppercase transition-colors cursor-pointer shadow-xs"
                id="sidebar-btn-login"
              >
                <LogIn className="h-4 w-4" />
                Initialize Session
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* 2. ATMOSPHERIC CORE VIEWPORT AND CHARTS */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto max-w-7xl mx-auto space-y-6" id="dashboard-main">
        {loading && !weather ? (
          <div className="h-96 flex flex-col items-center justify-center text-center">
            <RefreshCcw className="h-10 w-10 text-blue-500 animate-spin mb-4" />
            <h3 className="font-semibold text-lg text-slate-800">Interrogating Climate Satellites</h3>
            <p className="text-xs text-slate-500 mt-1">Acquiring atmospheric metrics and forecast trends...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6 text-center max-w-lg mx-auto shadow-sm">
            <ShieldAlert className="h-12 w-12 text-rose-500 mx-auto mb-3" />
            <h3 className="font-semibold text-lg text-rose-600">Sensor Sync Blocked</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">{error}</p>
            <button
              onClick={() => fetchWeatherByCity("London")}
              className="rounded-xl bg-white border border-slate-200 hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer shadow-xs"
            >
              Recalibrate to standard London Node
            </button>
          </div>
        ) : weather ? (
          <div className="space-y-6 animate-fade-in">
            {/* Active Meteorological Alerts Banner Component */}
            {weather.alerts && weather.alerts.some(a => !dismissedAlertIds.includes(a.id)) && (
              <WeatherAlertBanner 
                alerts={weather.alerts.filter(a => !dismissedAlertIds.includes(a.id))}
                onDismissAlert={(id) => setDismissedAlertIds(prev => [...prev, id])}
              />
            )}

            {/* Top Stats Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <span className="text-[10px] text-blue-500 font-mono tracking-widest uppercase font-bold">
                  METEOROLOGICAL STATION REPORT
                </span>
                <h2 className="text-3xl font-bold tracking-tight text-slate-900 flex items-baseline gap-2 mt-0.5">
                  {weather.current.city_name}
                  {weather.current.country && (
                    <span className="text-xs font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200 font-mono shadow-xs">
                      {weather.current.country}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-400 mt-1 font-mono tracking-tight flex items-center gap-1.5 font-medium">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Timezone: {weather.current.timezone.replace("_", " ")}
                </p>
              </div>

              {/* Data controls: refresh system alerts, toggle or register favorite */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSimulateAlert(prev => !prev)}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-all duration-200 cursor-pointer shadow-xs ${
                    simulateAlert 
                      ? "bg-red-50 text-red-600 border-red-250 border-red-200 hover:bg-red-100" 
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                  title="Toggle custom extreme convective climate simulation"
                  id="dashboard-btn-simulate-alert"
                >
                  <ShieldAlert className={`h-4 w-4 ${simulateAlert ? "text-red-500 animate-pulse" : "text-slate-400"}`} />
                  <span className="hidden sm:inline">
                    {simulateAlert ? "Deactivate Storm Sim" : "Simulate Alert Code"}
                  </span>
                  <span className="sm:hidden">Sim Alert</span>
                </button>

                <button
                  onClick={() =>
                    fetchWeatherByCoords(weather.current.lat, weather.current.lon, weather.current.city_name)
                  }
                  disabled={loading}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-white hover:bg-slate-50 border border-slate-200 transition-colors cursor-pointer shadow-xs"
                  title="Manual telemetry refresh"
                  id="dashboard-btn-refresh"
                >
                  <RefreshCcw className={`h-4 w-4 text-slate-500 ${loading ? "animate-spin" : ""}`} />
                </button>

                {isCurrentFavorite ? (
                  <button
                    disabled={!session}
                    onClick={(e) => {
                      const favItem = favorites.find(
                        (f) => f.city_name.toLowerCase() === weather.current.city_name.toLowerCase()
                      );
                      if (favItem) handleDeleteFavorite(favItem.id, e);
                    }}
                    className="flex h-10 items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 px-3.5 text-xs text-blue-600 font-bold tracking-wide uppercase transition-colors cursor-pointer shadow-xs"
                    id="dashboard-btn-unstar"
                  >
                    <Star className="h-4 w-4 fill-blue-550 text-blue-500 shrink-0" />
                    Saved Location
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      if (!session) {
                        onOpenAuth();
                      } else {
                        setIsAddingFav(true);
                      }
                    }}
                    className="flex h-10 items-center gap-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 px-3.5 text-xs text-slate-600 hover:text-slate-850 transition-colors cursor-pointer shadow-xs"
                    id="dashboard-btn-star"
                  >
                    <Star className="h-4 w-4 shrink-0 text-slate-400" />
                    Track Region
                  </button>
                )}
              </div>
            </div>

            {/* Custom Label Fav Inline modal */}
            {isAddingFav && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <div onClick={() => setIsAddingFav(false)} className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" />
                <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                  <h3 className="text-sm font-bold text-slate-950 mb-3">Add Custom System Identifier</h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Tag {weather?.current?.city_name} (e.g. Work, Home, Holiday)
                  </p>
                  <form onSubmit={handleAddFavoriteSubmit} className="space-y-3">
                    <input
                      type="text"
                      placeholder="E.g. Home Base, Office"
                      value={customFavLabel}
                      autoFocus
                      required
                      onChange={(e) => setCustomFavLabel(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs placeholder-slate-400 text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                    <div className="flex justify-end gap-2 text-xs pt-1">
                      <button
                        type="button"
                        onClick={() => setIsAddingFav(false)}
                        className="rounded-lg bg-white border border-slate-200 px-3 py-1.5 hover:bg-slate-50 text-slate-600 font-medium transition-colors cursor-pointer"
                      >
                        Skip
                      </button>
                      <button
                        type="submit"
                        className="rounded-lg bg-blue-500 text-white px-3 py-1.5 hover:bg-blue-600 font-bold transition-colors cursor-pointer shadow-sm"
                      >
                        Commit Tag
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* CURRENT WEATHER OVERVIEW DASHBOARD & STATS GAUGES BENTO BOX */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6" id="dashboard-bento-box">
              {/* Card 1: Elevated Current Weather Summary */}
              <div className="md:col-span-2 rounded-[2.5rem] bg-gradient-to-br from-blue-500 to-indigo-600 p-8 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl text-white relative overflow-hidden">
                <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 h-64 w-64 rounded-full bg-white/10 blur-[80px]" />
                
                <div className="z-10 text-left">
                  <p className="text-xs font-semibold text-white/80 uppercase tracking-widest font-mono">
                    CURRENT STATE AT {weather.current.is_day ? "SOLAR APEX" : "NOCTURNAL ALIAS"}
                  </p>
                  <div className="flex items-baseline mt-2">
                    <span className="text-7xl font-extrabold tracking-tighter text-white font-mono select-none">
                      {useFahrenheit
                        ? Math.round((weather.current.temp_c * 9) / 5 + 32)
                        : Math.round(weather.current.temp_c)}
                    </span>
                    <span className="text-3xl font-semibold text-white/80 font-mono -translate-y-6 ml-1">
                      °{useFahrenheit ? "F" : "C"}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white uppercase tracking-wide mt-1 animate-pulse">
                    {weather.current.condition}
                  </h3>
                  <p className="text-xs text-white/80 mt-2">
                    Sensory apparent indices feel like{" "}
                    <strong className="text-white font-mono">
                      {useFahrenheit
                        ? Math.round((weather.current.feels_like_c * 9) / 5 + 32)
                        : Math.round(weather.current.feels_like_c)}
                      °{useFahrenheit ? "F" : "C"}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-col items-center justify-center shrink-0 p-5 bg-white/15 backdrop-blur-md rounded-2xl z-10 w-32 text-center shadow-inner border border-white/10">
                  {getWeatherIcon(weather.current.weather_code, weather.current.is_day, "h-14 w-14 text-white")}
                  <span className="text-[10px] text-white/85 font-mono tracking-widest font-semibold uppercase mt-2">
                    WMO {weather.current.weather_code.toString().padStart(2, "0")} WW
                  </span>
                </div>
              </div>

              {/* Bento Box Sub panels: Humidity, Compass indicator */}
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-4" id="dashboard-bento-sub-grid">
                {/* Gauge: Moisture Index */}
                <div className="rounded-2xl border border-slate-200/60 bg-white p-5 flex flex-col justify-between shadow-sm">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Moisture Levels</span>
                    <Droplets className="h-4 w-4 text-blue-500" />
                  </div>
                  <div className="my-2.5 flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold text-slate-900 font-mono">{weather.current.humidity}</span>
                    <span className="text-[11px] text-slate-400 font-bold font-mono">% RH</span>
                  </div>
                  {/* Miniature feedback meter */}
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-blue-500 h-1.5 rounded-full"
                      style={{ width: `${weather.current.humidity}%` }}
                    />
                  </div>
                </div>

                {/* Gauge: Air Dynamics (Wind Speed) */}
                <div className="rounded-2xl border border-slate-200/60 bg-white p-5 flex flex-col justify-between shadow-sm">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Anemometer Metrics</span>
                    <Wind className="h-4 w-4 text-blue-500" />
                  </div>
                  <div className="my-2.5 flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold text-slate-900 font-mono">
                      {useFahrenheit ? Math.round(weather.current.wind_kph * 0.621371) : Math.round(weather.current.wind_kph)}
                    </span>
                    <span className="text-[11px] text-slate-400 font-bold font-mono">
                      {useFahrenheit ? "MPH" : "KPH"}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 font-medium truncate leading-none">
                    Barometric friction vector stable
                  </p>
                </div>
              </div>
            </div>

            {/* 3. HOURLY FORECAST CAROUSEL */}
            <div className="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-sm relative" id="hourly-forecast-container">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Hourly Forecast</h3>
                  <p className="text-xs text-slate-500">Short term temperature indices and ambient transition</p>
                </div>
                
                {/* Horizontal slider navigation aids */}
                <div className="flex gap-1.5">
                  <button
                    onClick={() => scrollCarousel("left")}
                    className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-500 hover:text-slate-800 transition-all cursor-pointer shadow-xs"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => scrollCarousel("right")}
                    className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-500 hover:text-slate-850 transition-all cursor-pointer shadow-xs"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Scroll viewport */}
              <div
                ref={carouselRef}
                className="overflow-x-auto flex gap-3 scroll-smooth no-scrollbar select-none pr-4"
                style={{ scrollbarWidth: "none" }}
              >
                {weather.hourly.map((hour, idx) => {
                  const isNow = idx === 0;
                  return (
                    <div
                      key={idx}
                      className={`min-w-24 flex-1 rounded-2xl border p-4 flex flex-col items-center justify-between text-center gap-2 transition-all shrink-0 shadow-xs ${
                        isNow
                          ? "bg-blue-500 text-white border-blue-600 shadow-md"
                          : "bg-white border-slate-100/80 hover:border-slate-200 text-slate-700 hover:bg-slate-50/50"
                      }`}
                    >
                      <span className={`text-[10px] uppercase font-bold tracking-tight ${isNow ? "text-white/80" : "text-slate-400"}`}>{hour.time}</span>
                      {getWeatherIcon(hour.weather_code, true, `h-8 w-8 ${isNow ? 'text-white' : ''}`)}
                      <span className={`text-sm font-bold font-mono ${isNow ? "text-white" : "text-slate-900"}`}>
                        {useFahrenheit ? hour.temp_f : hour.temp_c}°
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. SEVEN-DAY METEOROLOGICAL FORECAST TRENDS */}
            <div className="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-sm" id="forecast-table-container">
              <h3 className="text-sm font-semibold text-slate-400 mb-4 flex items-center gap-1.5 uppercase tracking-wider">
                <Calendar className="h-4 w-4 text-blue-500" />
                7-Day Forecast
              </h3>

              <div className="divide-y divide-slate-100 text-xs">
                {weather.forecast.map((day, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-3 sm:grid-cols-4 items-center py-3.5 px-1 hover:bg-slate-50/85 rounded-xl transition-all"
                  >
                    {/* Day Name */}
                    <div className="font-semibold text-slate-700 truncate">{day.day}</div>

                    {/* Meteorological Icon & description text */}
                    <div className="flex items-center gap-2.5 truncate sm:col-span-2">
                      {getWeatherIcon(day.weather_code, true, "h-6 w-6 shrink-0")}
                      <span className="text-slate-400 text-xs tracking-tight truncate uppercase font-bold text-[10px]">
                        {day.condition}
                      </span>
                    </div>

                    {/* Min / Max reading */}
                    <div className="text-right font-mono text-xs flex justify-end gap-3 shrink-0">
                      <span className="text-slate-400 font-medium whitespace-nowrap">
                        Lo {useFahrenheit ? day.min_f : Math.round(day.min_c)}°
                      </span>
                      <span className="text-slate-900 font-bold whitespace-nowrap">
                        Hi {useFahrenheit ? day.max_f : Math.round(day.max_c)}°
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
