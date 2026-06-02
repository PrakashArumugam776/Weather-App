/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Database,
  Users,
  Activity,
  Clock,
  Search,
  Filter,
  ArrowLeft,
  RefreshCw,
  AlertCircle
} from "lucide-react";
import { ApiRequestLog } from "../types.js";

interface AdminUserSummary {
  id: string;
  email: string;
  created_at: string;
  last_login?: string;
  role: string;
}

interface AdminPanelProps {
  token: string;
  onBack: () => void;
}

const COLORS = ["#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#6366f1"];

export default function AdminPanel({ token, onBack }: AdminPanelProps) {
  const [logs, setLogs] = useState<ApiRequestLog[]>([]);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters State
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEndpoint, setSelectedEndpoint] = useState("all");

  const fetchAdminData = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/logs", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        throw new Error("Unable to authenticate admin request. Access denied.");
      }
      const data = await response.json();
      setLogs(data.logs || []);
      setUsers(data.users || []);
    } catch (err: any) {
      setError(err.message || "An administrative check error occurred.");
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  useState(() => {
    fetchAdminData();
  });

  // Calculate high-level statistics
  const stats = useMemo(() => {
    if (logs.length === 0) {
      return { totalCalls: 0, avgLatency: 0, userCount: users.length, apiErrorCount: 0 };
    }
    const totalCalls = logs.length;
    const sumLatency = logs.reduce((acc, log) => acc + log.response_time_ms, 0);
    const avgLatency = Math.round(sumLatency / totalCalls);
    const userCount = users.length;
    
    return {
      totalCalls,
      avgLatency,
      userCount,
    };
  }, [logs, users]);

  // Aggregate stats for Endpoint Volume Chart
  const chartDataByEndpoint = useMemo(() => {
    const counts: { [key: string]: { count: number; sumTime: number } } = {};
    logs.forEach((log) => {
      // Simplify endpoints
      let cleanEndpoint = log.endpoint.replace("GET ", "").replace("POST ", "").replace("DELETE ", "");
      if (cleanEndpoint.startsWith("/api/weather/current")) {
        cleanEndpoint = "Weather (Main)";
      } else if (cleanEndpoint.startsWith("/api/weather/search")) {
        cleanEndpoint = "Search Auto";
      } else if (cleanEndpoint.startsWith("/api/user/favorites")) {
        cleanEndpoint = "Favorites Engine";
      } else if (cleanEndpoint.startsWith("/api/auth/")) {
        cleanEndpoint = "Auth Control";
      } else {
        cleanEndpoint = "Other";
      }

      if (!counts[cleanEndpoint]) {
        counts[cleanEndpoint] = { count: 0, sumTime: 0 };
      }
      counts[cleanEndpoint].count += 1;
      counts[cleanEndpoint].sumTime += log.response_time_ms;
    });

    return Object.keys(counts).map((key) => ({
      name: key,
      Requests: counts[key].count,
      AvgResponseTimeMs: Math.round(counts[key].sumTime / counts[key].count),
    }));
  }, [logs]);

  // Aggregate stats for distribution of logs by Hour of day
  const hourlyTrafficChart = useMemo(() => {
    const hours = Array.from({ length: 12 }, (_, i) => ({
      name: `${(i*2).toString().padStart(2, "0")}:00`,
      Calls: 0
    }));

    logs.forEach((log) => {
      const date = new Date(log.timestamp);
      const hour = date.getUTCHours();
      const bucket = Math.floor(hour / 2);
      if (bucket >= 0 && bucket < 12) {
        hours[bucket].Calls += 1;
      }
    });

    return hours;
  }, [logs]);

  // List of unique endpoints for table dropdown filters
  const uniqueEndpointsList = useMemo(() => {
    const list = new Set<string>();
    logs.forEach((log) => list.add(log.endpoint));
    return Array.from(list);
  }, [logs]);

  // Filtered standard query outputs
  const filteredLogs = useMemo(() => {
    return logs
      .filter((log) => {
        const matchesSearch =
          (log.email && log.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (log.user_id && log.user_id.toLowerCase().includes(searchTerm.toLowerCase()));
        const matchesEndpoint = selectedEndpoint === "all" || log.endpoint === selectedEndpoint;
        return matchesSearch && matchesEndpoint;
      })
      .reverse(); // Newest first
  }, [logs, searchTerm, selectedEndpoint]);

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 text-slate-800 font-sans antialiased" id="admin-panel-container">
      {/* Header Container */}
      <div className="max-w-7xl mx-auto mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <button
            onClick={onBack}
            className="group mb-2 flex items-center gap-1.5 text-xs text-blue-500 hover:text-blue-600 font-semibold transition-colors"
            id="admin-btn-back"
          >
            <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-0.5 transition-transform" />
            Return to Climate Hub
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Database className="h-6 w-6 text-blue-500" />
            Administrative Telemetry Node
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            System latency monitoring, user registries, and real-time call tracking
          </p>
        </div>

        <button
          onClick={fetchAdminData}
          disabled={loading}
          className="flex h-10 items-center justify-center gap-2 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-50 px-4 text-xs font-bold border border-slate-200 transition-colors cursor-pointer shadow-xs"
          id="admin-btn-refresh"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-slate-600 ${loading ? "animate-spin" : ""}`} />
          Pull Latency Reports
        </button>
      </div>

      {error ? (
        <div className="max-w-7xl mx-auto rounded-2xl bg-rose-50 border border-rose-250 p-6 text-center max-w-lg shadow-sm">
          <AlertCircle className="h-10 w-10 text-rose-500 mx-auto mb-3" />
          <h3 className="font-semibold text-lg text-rose-700">Authentication Failure</h3>
          <p className="text-sm text-slate-600 mt-1 mb-4">{error}</p>
          <button
            onClick={onBack}
            className="rounded-xl bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-250 cursor-pointer shadow-xs"
          >
            Return to Home
          </button>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Statistics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="admin-stats-grid">
            <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Total Operations</p>
                <div className="rounded-lg bg-blue-50 p-2 text-blue-500">
                  <Activity className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tracking-tight text-slate-900 font-mono">{stats.totalCalls}</span>
                <span className="text-xs text-slate-400">calls</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Average Latency</p>
                <div className="rounded-lg bg-indigo-50 p-2 text-indigo-500">
                  <Clock className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tracking-tight text-slate-900 font-mono">{stats.avgLatency}</span>
                <span className="text-xs text-slate-400">ms</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Registered Signups</p>
                <div className="rounded-lg bg-emerald-50 p-2 text-emerald-500">
                  <Users className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tracking-tight text-slate-900 font-mono">{stats.userCount}</span>
                <span className="text-xs text-slate-400">accounts</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Active Cache Entries</p>
                <div className="rounded-lg bg-amber-50 p-2 text-amber-500">
                  <Database className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tracking-tight text-slate-900 font-mono">
                  {logs.filter(l => l.endpoint.includes("/api/weather/current")).length}
                </span>
                <span className="text-xs text-slate-400">nodes</span>
              </div>
            </div>
          </div>

          {/* Graphical Analytics Node */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="admin-charts-grid">
            <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Traffic Volume & Server Latency</h3>
              <div className="h-64 w-full">
                {chartDataByEndpoint.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-450 italic">
                    Awaiting telemetry feeds...
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartDataByEndpoint}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px" }}
                        labelStyle={{ fontWeight: "bold", color: "#0f172a" }}
                      />
                      <Bar dataKey="Requests" fill="#3b82f6" radius={[4, 4, 0, 0]} name="API Calls count" />
                      <Bar dataKey="AvgResponseTimeMs" fill="#6366f1" radius={[4, 4, 0, 0]} name="Avg Latency (ms)" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">API Load Curve Over Last 24h</h3>
              <div className="h-64 w-full">
                {logs.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-450 italic">
                    Awaiting timeline analysis...
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={hourlyTrafficChart}>
                      <defs>
                        <linearGradient id="colorCalls" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                      <YAxis stroke="#94a3b8" fontSize={10} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px" }}
                        labelStyle={{ fontWeight: "bold", color: "#0f172a" }}
                      />
                      <Area
                         type="monotone"
                         dataKey="Calls"
                         stroke="#10b981"
                         fillOpacity={1}
                         fill="url(#colorCalls)"
                         strokeWidth={2}
                         name="Operations Count"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Logging Auditing Datatable */}
          <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wide">Database Transaction Logs</h3>
                <p className="text-xs text-slate-500 mt-0.5">Filter, search, and verify real API sessions</p>
              </div>

              {/* Filters Toolbar */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Search email or user ID */}
                <div className="relative w-48">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search User ID/email"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full rounded-lg border-none bg-slate-100 py-1.5 pl-9 pr-3 text-xs placeholder-slate-400 text-slate-800 focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>

                {/* Endpoint Filter */}
                <div className="relative">
                  <Filter className="absolute left-2.5 top-2.5 h-3 w-3 text-slate-400" />
                  <select
                    value={selectedEndpoint}
                    onChange={(e) => setSelectedEndpoint(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-6 text-xs text-slate-750 placeholder-slate-400 focus:ring-1 focus:ring-blue-500 focus:outline-none appearance-none cursor-pointer"
                  >
                    <option value="all">All Endpoints</option>
                    {uniqueEndpointsList.map((ep) => (
                      <option key={ep} value={ep}>
                        {ep}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Logs Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    <th className="p-3">Ref ID</th>
                    <th className="p-3">Email Node</th>
                    <th className="p-3">Endpoint Route</th>
                    <th className="p-3">Timestamp (UTC)</th>
                    <th className="p-3 text-right">Elapsed Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400 italic">
                        No transactions found matching criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.slice(0, 50).map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="p-3 font-mono text-[10px] text-slate-400">{log.id}</td>
                        <td className="p-3">
                          <span className="font-semibold text-slate-800">{log.email || "Guest"}</span>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-blue-650 text-blue-600">{log.endpoint}</td>
                        <td className="p-3 text-slate-500 font-mono text-[11px]">
                          {new Date(log.timestamp).toLocaleDateString()} {new Date(log.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="p-3 text-right font-mono">
                          <span
                            className={`rounded px-1.5 py-0.5 font-bold ${
                              log.response_time_ms > 200
                                ? "bg-amber-100 text-amber-700 font-semibold"
                                : "bg-emerald-100 text-emerald-700 font-semibold"
                            }`}
                          >
                            {log.response_time_ms} ms
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            
            {filteredLogs.length > 50 && (
              <p className="text-[10px] text-slate-400 text-center mt-3">
                Displaying the 50 most recent queries.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
