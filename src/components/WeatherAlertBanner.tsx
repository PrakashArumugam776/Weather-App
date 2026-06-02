/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React from "react";
import { AlertTriangle, ShieldAlert, Info, X, Wind, CloudLightning, CloudSnow, Droplets } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { WeatherAlert } from "../types.js";

interface WeatherAlertBannerProps {
  alerts?: WeatherAlert[];
  onDismissAlert: (id: string) => void;
}

export default function WeatherAlertBanner({ alerts, onDismissAlert }: WeatherAlertBannerProps) {
  if (!alerts || alerts.length === 0) return null;

  const getAlertConfig = (level: "info" | "warning" | "danger", code: string) => {
    switch (level) {
      case "danger":
        return {
          bg: "bg-red-50 border-red-200",
          text: "text-red-900",
          mutedText: "text-red-700",
          iconColor: "text-red-600",
          badgeBg: "bg-red-100 text-red-800",
          icon: ShieldAlert,
        };
      case "warning":
        return {
          bg: "bg-amber-50 border-amber-200",
          text: "text-amber-900",
          mutedText: "text-amber-700",
          iconColor: "text-amber-600",
          badgeBg: "bg-amber-100 text-amber-800",
          icon: AlertTriangle,
        };
      default:
        return {
          bg: "bg-blue-50 border-blue-200",
          text: "text-blue-900",
          mutedText: "text-blue-700",
          iconColor: "text-blue-600",
          badgeBg: "bg-blue-100 text-blue-850 text-blue-800",
          icon: Info,
        };
    }
  };

  const getCodeIcon = (code: string) => {
    switch (code) {
      case "SEVERE_THUNDERSTORM":
        return CloudLightning;
      case "WINTER_STORM":
        return CloudSnow;
      case "FLASH_FLOOD":
        return Droplets;
      case "HIGH_WIND":
        return Wind;
      default:
        return null;
    }
  };

  return (
    <div className="w-full space-y-3" id="weather-alerts-banner-container">
      <AnimatePresence mode="popLayout">
        {alerts.map((alert, index) => {
          const config = getAlertConfig(alert.level, alert.code);
          const SpecificIcon = getCodeIcon(alert.code) || config.icon;

          return (
            <motion.div
              key={alert.id}
              initial={{ height: 0, opacity: 0, y: -20 }}
              animate={{ height: "auto", opacity: 1, y: 0 }}
              exit={{ height: 0, opacity: 0, y: -15 }}
              transition={{ type: "spring", stiffness: 500, damping: 30, opacity: { duration: 0.2 } }}
              className="overflow-hidden"
            >
              <div
                className={`relative flex flex-col md:flex-row items-start gap-4 p-5 rounded-2xl border ${config.bg} shadow-xs transition-all duration-300`}
                id={`alert-banner-${alert.id}`}
              >
                {/* Accent line on left side */}
                <div className={`absolute top-0 bottom-0 left-0 w-1.5 rounded-l-2xl ${
                  alert.level === "danger" ? "bg-red-500" : alert.level === "warning" ? "bg-amber-500" : "bg-blue-500"
                }`} />

                {/* Left Alert Icon with animation */}
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs ${config.iconColor}`}>
                  <SpecificIcon className="h-5 w-5 animate-pulse" />
                </div>

                {/* Central Alert Metadata and Message */}
                <div className="flex-1 min-w-0 pr-8">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className={`text-[10px] font-bold tracking-widest uppercase px-2 py-0.5 rounded-md ${config.badgeBg} font-mono`}>
                      {alert.code.replace("_", " ")}
                    </span>
                    {alert.sender && (
                      <span className="text-[10px] font-semibold text-slate-400 font-mono">
                        via {alert.sender}
                      </span>
                    )}
                  </div>
                  <h4 className={`text-base font-bold ${config.text} tracking-tight`}>
                    {alert.title}
                  </h4>
                  <p className={`mt-1 text-xs/relaxed font-medium ${config.mutedText}`}>
                    {alert.message}
                  </p>
                  
                  {alert.expires && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-[10px] font-bold font-mono text-slate-400">
                      <span>EXPIRATION COEFFICIENT:</span>
                      <span className="text-slate-500">{alert.expires.toUpperCase()}</span>
                    </div>
                  )}
                </div>

                {/* Dismiss dismiss-alert button */}
                <button
                  onClick={() => onDismissAlert(alert.id)}
                  className={`absolute top-4 right-4 p-1.5 rounded-lg border border-transparent hover:bg-white hover:shadow-xs transition-colors cursor-pointer text-slate-400 hover:text-slate-700`}
                  title="Acknowledge atmospheric warning"
                  id={`alert-btn-dismiss-${alert.id}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
