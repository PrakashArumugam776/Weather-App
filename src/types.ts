/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = "guest" | "user" | "admin";

export interface User {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
  last_login?: string;
  role: UserRole;
}

export interface FavoriteLocation {
  id: string;
  user_id: string;
  city_name: string;
  lat: number;
  lon: number;
  custom_label?: string;
}

export interface ApiRequestLog {
  id: string;
  user_id: string | null;
  email: string | null;
  endpoint: string;
  timestamp: string;
  response_time_ms: number;
}

export interface WeatherConditionInfo {
  text: string;
  iconName: string; // Lucide icon identifier
}

export interface CurrentWeather {
  temp_c: number;
  feels_like_c: number;
  humidity: number;
  wind_kph: number;
  condition: string;
  weather_code: number;
  is_day: boolean;
  lat: number;
  lon: number;
  city_name: string;
  country?: string;
  timezone: string;
}

export interface HourlyForecastItem {
  time: string; // e.g. "08:00"
  temp_c: number;
  temp_f: number;
  weather_code: number;
}

export interface DailyForecastItem {
  day: string; // e.g. "Monday"
  max_c: number;
  min_c: number;
  max_f: number;
  min_f: number;
  condition: string;
  weather_code: number;
  date: string; // e.g. "2026-06-01"
}

export interface WeatherAlert {
  id: string;
  code: string;
  level: "info" | "warning" | "danger";
  title: string;
  message: string;
  expires?: string;
  sender?: string;
}

export interface WeatherReport {
  current: CurrentWeather;
  hourly: HourlyForecastItem[];
  forecast: DailyForecastItem[];
  alerts?: WeatherAlert[];
}

export interface SearchResult {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string; // State / Region
}

export interface SessionData {
  token: string;
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}
