/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import crypto from "crypto";
import path from "path";
import { createServer as createViteServer } from "vite";
import {
  initDb,
  loginUser,
  registerUser,
  listFavorites,
  addFavorite,
  deleteFavorite,
  logRequest,
  listLogs,
  listUsers,
  getCachedWeather,
  setCachedWeather,
} from "./src/server/db.ts";
import { WeatherReport, SearchResult } from "./src/types.ts";

const PORT = 3000;
const sessions = new Map<string, any>();

// Mapping WMO codes to conditions
function getWeatherCondition(code: number): string {
  switch (code) {
    case 0: return "Sunny";
    case 1: case 2: return "Partly Cloudy";
    case 3: return "Overcast";
    case 45: case 48: return "Foggy";
    case 51: case 53: case 55: return "Drizzle";
    case 56: case 57: return "Freezing Drizzle";
    case 61: case 63: return "Rain";
    case 65: return "Heavy Rain";
    case 66: case 67: return "Freezing Rain";
    case 71: case 73: return "Snow Showers";
    case 75: return "Heavy Snow";
    case 77: return "Snow Grains";
    case 80: case 81: case 82: return "Showers";
    case 85: case 86: return "Snow Storm";
    case 95: case 96: case 99: return "Thunderstorm";
    default: return "Cloudy";
  }
}

// Convert day string index to Day name
function getDayName(dateStr: string): string {
  const date = new Date(dateStr);
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return days[date.getUTCDay()];
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Initialize DB on boot
  initDb();

  // Helper middleware to extract authorization header
  const getAuthUserFromReq = (req: express.Request) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
    const token = authHeader.substring(7);
    return sessions.get(token) || null;
  };

  // Response-time logger middleware (captures telemetry inside database.json)
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      const elapsed = Date.now() - start;
      const user = getAuthUserFromReq(req);
      const email = user ? user.email : "Guest";
      const userId = user ? user.id : null;
      // Skip logging static assets, hmr, etc.
      if (req.originalUrl.startsWith("/api/")) {
        logRequest(userId, email, req.method + " " + req.originalUrl.split("?")[0], elapsed);
      }
    });
    next();
  });

  // API: Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // API: Register
  app.post("/api/auth/register", (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required." });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters." });
      }
      const user = registerUser(email, password);
      
      const token = "sess_" + crypto.randomBytes(32).toString("hex");
      sessions.set(token, user);
      
      res.status(201).json({
        token,
        user: { id: user.id, email: user.email, role: user.role }
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // API: Login
  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }
    const user = loginUser(email, password);
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = "sess_" + crypto.randomBytes(32).toString("hex");
    sessions.set(token, user);

    res.json({
      token,
      user: { id: user.id, email: user.email, role: user.role }
    });
  });

  // API: Session Logout
  app.post("/api/auth/logout", (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7);
      sessions.delete(token);
    }
    res.json({ success: true });
  });

  // API: City Search (Geocoding Lookup)
  app.get("/api/weather/search", async (req, res) => {
    try {
      const { q } = req.query;
      if (!q || typeof q !== "string" || q.trim().length === 0) {
        return res.json([]);
      }
      const searchUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        q.trim()
      )}&count=5&language=en&format=json`;
      const response = await fetch(searchUrl);
      if (!response.ok) {
        throw new Error("Geocoding API error");
      }
      const data = await response.json();
      if (!data.results || !Array.isArray(data.results)) {
        return res.json([]);
      }
      
      const results: SearchResult[] = data.results.map((r: any) => ({
        name: r.name,
        latitude: r.latitude,
        longitude: r.longitude,
        country: r.country,
        country_code: r.country_code,
        admin1: r.admin1,
      }));
      res.json(results);
    } catch (error) {
      console.error("Geocoding lookup error:", error);
      res.status(500).json({ error: "Failed to search for cities." });
    }
  });

  // API: Weather Fetch (Current Conditions & Forecasts unified for performance)
  app.get("/api/weather/current", async (req, res) => {
    try {
      const { city, lat, lon } = req.query;
      
      let latitude: number;
      let longitude: number;
      let cityName = "";
      let country = "";

      if (lat && lon) {
        latitude = parseFloat(lat as string);
        longitude = parseFloat(lon as string);
        cityName = (city as string) || `Co-ords (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`;
      } else if (city && typeof city === "string" && city.trim().length > 0) {
        // Look up city coords via Open-Meteo Geocoding
        const searchUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          city.trim()
        )}&count=1&language=en&format=json`;
        const response = await fetch(searchUrl);
        if (!response.ok) {
          throw new Error("City geocoding service unavailable.");
        }
        const data = await response.json();
        if (!data.results || data.results.length === 0) {
          return res.status(404).json({ error: `City '${city}' not found.` });
        }
        const result = data.results[0];
        latitude = result.latitude;
        longitude = result.longitude;
        cityName = result.name;
        country = result.country || "";
      } else {
        // Default to London if no parameters provided
        latitude = 51.5074;
        longitude = -0.1278;
        cityName = "London";
        country = "United Kingdom";
      }

      // Check storage cache
      const cachedReport = getCachedWeather(latitude, longitude);
      if (cachedReport) {
        if (req.query.simulate === "true" || req.query.simulate_alert === "true") {
          const clonedReport = JSON.parse(JSON.stringify(cachedReport));
          const alerts = clonedReport.alerts || [];
          if (!alerts.some((a: any) => a.code === "SIMULATED_STORM")) {
            alerts.push({
              id: `alert-sim-${Date.now()}`,
              code: "SIMULATED_STORM",
              level: "danger",
              title: "Simulated Severe Flash Hurricane Warning",
              message: "This is a high-priority system telemetry simulated warning to test responsive UI alert banners. Extreme swirling wind vectors and horizontal cyclonic precipitation are active in this simulation.",
              expires: "Until simulation deactivated",
              sender: "Developer Control Panel"
            });
            clonedReport.alerts = alerts;
          }
          return res.json(clonedReport);
        }
        // Return cached report right away
        return res.json(cachedReport);
      }

      // Fetch fresh data from Open-Meteo API
      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`;
      
      const response = await fetch(forecastUrl);
      if (!response.ok) {
        throw new Error("Weather service returned an error status.");
      }
      const data = await response.json();

      // Format Current Conditions
      const current = {
        temp_c: data.current.temperature_2m,
        feels_like_c: data.current.apparent_temperature,
        humidity: data.current.relative_humidity_2m,
        wind_kph: data.current.wind_speed_10m,
        condition: getWeatherCondition(data.current.weather_code),
        weather_code: data.current.weather_code,
        is_day: Boolean(data.current.is_day),
        lat: latitude,
        lon: longitude,
        city_name: cityName,
        country: country || undefined,
        timezone: data.timezone,
      };

      // Format Hourly Forecast (next 24 hours starting around the current hour of the city's timezone)
      const currentHourStr = new Date().toISOString().substring(0, 13) + ":00";
      let startIdx = data.hourly.time.findIndex((t: string) => t.startsWith(currentHourStr.substring(0, 13)));
      if (startIdx === -1) startIdx = 0; // Fallback
      
      const hourly = [];
      const totalHourlyCount = Math.min(24, data.hourly.time.length - startIdx);
      for (let i = 0; i < totalHourlyCount; i++) {
        const timeStr = data.hourly.time[startIdx + i];
        const displayTime = new Date(timeStr).toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        });
        const cTemp = data.hourly.temperature_2m[startIdx + i];
        hourly.push({
          time: displayTime,
          temp_c: cTemp,
          temp_f: Math.round((cTemp * 9) / 5 + 32),
          weather_code: data.hourly.weather_code[startIdx + i],
        });
      }

      // Format 7-Day Forecast
      const forecast = [];
      const dayCount = Math.min(7, data.daily.time.length);
      for (let i = 0; i < dayCount; i++) {
        const dMax_c = data.daily.temperature_2m_max[i];
        const dMin_c = data.daily.temperature_2m_min[i];
        const dateStr = data.daily.time[i];
        
        forecast.push({
          day: i === 0 ? "Today" : getDayName(dateStr),
          max_c: dMax_c,
          min_c: dMin_c,
          max_f: Math.round((dMax_c * 9) / 5 + 32),
          min_f: Math.round((dMin_c * 9) / 5 + 32),
          condition: getWeatherCondition(data.daily.weather_code[i]),
          weather_code: data.daily.weather_code[i],
          date: dateStr,
        });
      }

      // Build logical alerts based on weather_code and wind metrics
      const alerts = [];
      const code = current.weather_code;
      const wind = current.wind_kph;

      if (code === 95 || code === 96 || code === 99) {
        alerts.push({
          id: `alert-storm-${Date.now()}`,
          code: "SEVERE_THUNDERSTORM",
          level: "danger",
          title: "Severe Thunderstorm Warning",
          message: `Atmospheric convective instability has reached absolute peak indices. Frequent lightning discharges, damaging winds up to ${Math.round(wind * 1.5)} kph, and localized torrential rainfall expected. Take immediate interior shelter.`,
          expires: "In 2 hours",
          sender: "National Meteorological Center"
        });
      } else if (code === 75 || code === 85 || code === 86) {
        alerts.push({
          id: `alert-snow-${Date.now()}`,
          code: "WINTER_STORM",
          level: "danger",
          title: "Blizzard & Winter Storm Warning",
          message: `Heavy snow precipitation indices coupled with hazardous wind speed readings are producing near-zero visibility conditions. Traveled routes are highly discouraged due to extreme icing coefficients.`,
          expires: "In 6 hours",
          sender: "Met Office Climate Center"
        });
      } else if (code === 65 || code === 66 || code === 67) {
        alerts.push({
          id: `alert-flood-${Date.now()}`,
          code: "FLASH_FLOOD",
          level: "warning",
          title: "Flash Flood Warning",
          message: "Precipitation output is causing severe hydro-elevations. Low-lying drainage areas are undergoing rapid overflows. Do not attempt crossing flooded roads.",
          expires: "In 3 hours",
          sender: "Hydrological Alert Desk"
        });
      }

      if (wind > 35) {
        alerts.push({
          id: `alert-wind-${Date.now()}`,
          code: "HIGH_WIND",
          level: "warning",
          title: "High Wind Advisory",
          message: `Sustained wind streams are exceeding standard safety limits, clocked at ${wind} kph. Weak architectural structures or loose external assets may be dislodged. Secure all facilities.`,
          expires: "In 4 hours",
          sender: "Severe Weather System"
        });
      }

      if (req.query.simulate === "true" || req.query.simulate_alert === "true") {
        alerts.push({
          id: `alert-sim-${Date.now()}`,
          code: "SIMULATED_STORM",
          level: "danger",
          title: "Simulated Severe Flash Hurricane Warning",
          message: "This is a high-priority system telemetry simulated warning to test responsive UI alert banners. Extreme swirling wind vectors and horizontal cyclonic precipitation are active in this simulation.",
          expires: "Until simulation deactivated",
          sender: "Developer Control Panel"
        });
      }

      const report: WeatherReport = { current, hourly, forecast };
      if (alerts.length > 0) {
        report.alerts = alerts;
      }

      // Set database cache for 10 minutes TTL
      setCachedWeather(latitude, longitude, report, 10);

      res.json(report);
    } catch (error: any) {
      console.error("Weather fetch failed:", error);
      res.status(500).json({ error: error.message || "Failed to load weather report." });
    }
  });

  // API fallback for 7-day forecast (simply matches current unified endpoint for design elegance)
  app.get("/api/weather/forecast", async (req, res) => {
    try {
      const { city } = req.query;
      if (!city) {
        return res.status(400).json({ error: "City query is required." });
      }
      // Redirects internally to get same cached weather report containing forecast
      const freshRes = await fetch(`http://localhost:3000/api/weather/current?city=${encodeURIComponent(city as string)}`);
      if (!freshRes.ok) {
        throw new Error("Unable to fetch forecast.");
      }
      const data = await freshRes.json();
      res.json(data.forecast);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API: Get Favorite Locations for active user
  app.get("/api/user/favorites", (req, res) => {
    const user = getAuthUserFromReq(req);
    if (!user) {
      return res.status(401).json({ error: "Unauthorized. Please login to save favorites." });
    }
    const favorites = listFavorites(user.id);
    res.json(favorites);
  });

  // API: Add Favorite Location
  app.post("/api/user/favorites", (req, res) => {
    const user = getAuthUserFromReq(req);
    if (!user) {
      return res.status(401).json({ error: "Unauthorized. Please login to save favorites." });
    }
    const { city_name, lat, lon, custom_label } = req.body;
    if (!city_name || lat === undefined || lon === undefined) {
      return res.status(400).json({ error: "Missing required fields (city_name, lat, lon)." });
    }
    try {
      const fav = addFavorite(user.id, city_name, lat, lon, custom_label);
      res.status(201).json(fav);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API: Delete Favorite Location
  app.delete("/api/user/favorites/:id", (req, res) => {
    const user = getAuthUserFromReq(req);
    if (!user) {
      return res.status(401).json({ error: "Unauthorized. Please login to manage favorites." });
    }
    const { id } = req.params;
    const deleted = deleteFavorite(user.id, id);
    if (!deleted) {
      return res.status(404).json({ error: "Favorite location not found or unauthorized." });
    }
    res.json({ success: true });
  });

  // API: Admin Logs (Admin Only)
  app.get("/api/admin/logs", (req, res) => {
    const user = getAuthUserFromReq(req);
    if (!user || user.role !== "admin") {
      return res.status(403).json({ error: "Access Denied. Admins only." });
    }
    const logs = listLogs();
    const users = listUsers();
    res.json({ logs, users });
  });

  // Integrate Vite dev middleware
  if (process.env.NODE_ENV !== "production") {
    console.log("Vite loading in developmental middlewareMode");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express application successfully booted on host 0.0.0.0:${PORT}`);
  });
}

startServer();
