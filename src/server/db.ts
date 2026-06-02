/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { User, FavoriteLocation, ApiRequestLog, WeatherReport } from "../types.js";

const DB_FILE = path.join(process.cwd(), "database.json");

interface WeatherCache {
  city_key: string; // "lat,lon" or search query
  data: WeatherReport;
  expires_at: string; // ISO timestamp
}

interface DatabaseSchema {
  users: User[];
  favorite_locations: FavoriteLocation[];
  weather_cache: WeatherCache[];
  api_request_logs: ApiRequestLog[];
}

// Global cached in-memory DB to prevent excessive disk reads
let cachedDb: DatabaseSchema | null = null;

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

export function initDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;

  let db: DatabaseSchema = {
    users: [],
    favorite_locations: [],
    weather_cache: [],
    api_request_logs: [],
  };

  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, "utf-8");
      try {
        db = JSON.parse(content);
      } catch (err) {
        console.error("Error parsing database file, resetting database", err);
      }
    } else {
      // Bootstrapped Admin seeding
      const defaultAdminEmail = "prakashbalaji7033@gmail.com";
      const adminId = "admin-sys-001";
      const adminUser: User = {
        id: adminId,
        email: defaultAdminEmail,
        password_hash: hashPassword("admin123"),
        created_at: new Date().toISOString(),
        role: "admin",
      };
      
      // Seed default favorite cities for admin/guests
      db.users.push(adminUser);
      db.favorite_locations.push(
        {
          id: "fav-seed-1",
          user_id: adminId,
          city_name: "London",
          lat: 51.5074,
          lon: -0.1278,
          custom_label: "Headquarters",
        },
        {
          id: "fav-seed-2",
          user_id: adminId,
          city_name: "New York",
          lat: 40.7128,
          lon: -74.006,
          custom_label: "US Office",
        }
      );
      
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
    }
  } catch (error) {
    console.error("Failed to initialize database file:", error);
  }

  cachedDb = db;
  return db;
}

export function saveDb(db: DatabaseSchema): void {
  try {
    cachedDb = db;
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
  } catch (error) {
    console.error("Failed to save database file:", error);
  }
}

// User-related CRUD operations
export function registerUser(email: string, password_plain: string): User {
  const db = initDb();
  
  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = db.users.find(u => u.email === normalizedEmail);
  if (existingUser) {
    throw new Error("User with that email already exists.");
  }

  // Auto assign admin role if matches bootstrapped user, else user role
  const role = normalizedEmail === "prakashbalaji7033@gmail.com" ? "admin" : "user";

  const newUser: User = {
    id: "user_" + Math.random().toString(36).substr(2, 9),
    email: normalizedEmail,
    password_hash: hashPassword(password_plain),
    created_at: new Date().toISOString(),
    role,
  };

  db.users.push(newUser);
  saveDb(db);
  return newUser;
}

export function loginUser(email: string, password_plain: string): User | null {
  const db = initDb();
  const normalizedEmail = email.toLowerCase().trim();
  const user = db.users.find(u => u.email === normalizedEmail);
  
  if (!user) return null;

  if (user.password_hash !== hashPassword(password_plain)) {
    return null;
  }

  user.last_login = new Date().toISOString();
  saveDb(db);
  return user;
}

export function getUserById(userId: string): User | null {
  const db = initDb();
  return db.users.find(u => u.id === userId) || null;
}

// Favorites-related operations
export function listFavorites(userId: string): FavoriteLocation[] {
  const db = initDb();
  return db.favorite_locations.filter(f => f.user_id === userId);
}

export function addFavorite(
  userId: string,
  cityName: string,
  lat: number,
  lon: number,
  customLabel?: string
): FavoriteLocation {
  const db = initDb();

  // Guard against duplicates
  const existing = db.favorite_locations.find(
    f => f.user_id === userId && f.city_name.toLowerCase() === cityName.toLowerCase()
  );
  if (existing) {
    return existing;
  }

  const newFavorite: FavoriteLocation = {
    id: "fav_" + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    city_name: cityName,
    lat,
    lon,
    custom_label: customLabel || undefined,
  };

  db.favorite_locations.push(newFavorite);
  saveDb(db);
  return newFavorite;
}

export function deleteFavorite(userId: string, favoriteId: string): boolean {
  const db = initDb();
  const initialLength = db.favorite_locations.length;
  
  db.favorite_locations = db.favorite_locations.filter(
    f => !(f.id === favoriteId && f.user_id === userId)
  );

  const deleted = db.favorite_locations.length < initialLength;
  if (deleted) {
    saveDb(db);
  }
  return deleted;
}

// Request logging operations
export function logRequest(
  userId: string | null,
  email: string | null,
  endpoint: string,
  responseTimeMs: number
): ApiRequestLog {
  const db = initDb();
  const newLog: ApiRequestLog = {
    id: "log_" + Math.random().toString(36).substr(2, 9),
    user_id: userId,
    email: email,
    endpoint,
    timestamp: new Date().toISOString(),
    response_time_ms: Math.round(responseTimeMs),
  };

  db.api_request_logs.push(newLog);
  
  // Truncate logs if they exceed 1000 items to conserve memory/disk space in our container
  if (db.api_request_logs.length > 1000) {
    db.api_request_logs = db.api_request_logs.slice(-1000);
  }

  saveDb(db);
  return newLog;
}

export function listLogs(): ApiRequestLog[] {
  const db = initDb();
  return db.api_request_logs;
}

export function listUsers(): Omit<User, "password_hash">[] {
  const db = initDb();
  return db.users.map(({ id, email, created_at, last_login, role }) => ({
    id,
    email,
    created_at,
    last_login,
    role,
  }));
}

// Caching operations
export function getCachedWeather(latitude: number, longitude: number): WeatherReport | null {
  const db = initDb();
  // Match coordinates to roughly 3 decimal places (approx. 100 meters precision) to account for slight float variations
  const latStr = latitude.toFixed(3);
  const lonStr = longitude.toFixed(3);
  const key = `${latStr},${lonStr}`;

  const cached = db.weather_cache.find(c => c.city_key === key);
  if (!cached) return null;

  const expirationDate = new Date(cached.expires_at);
  if (expirationDate.getTime() < Date.now()) {
    // Evict cache item
    db.weather_cache = db.weather_cache.filter(c => c.city_key !== key);
    saveDb(db);
    return null;
  }

  return cached.data;
}

export function setCachedWeather(
  latitude: number,
  longitude: number,
  data: WeatherReport,
  ttlMinutes: number = 10
): void {
  const db = initDb();
  const latStr = latitude.toFixed(3);
  const lonStr = longitude.toFixed(3);
  const key = `${latStr},${lonStr}`;

  const expires_at = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();

  // Filter out existing key if any
  db.weather_cache = db.weather_cache.filter(c => c.city_key !== key);
  
  db.weather_cache.push({
    city_key: key,
    data,
    expires_at,
  });

  saveDb(db);
}
