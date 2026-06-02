/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { X, Mail, Lock, UserPlus, LogIn, RefreshCcw } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SessionData } from "../types.js";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (data: SessionData) => void;
}

export default function AuthModal({ isOpen, onClose, onAuthSuccess }: AuthModalProps) {
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleToggleMode = () => {
    setIsLoginMode(!isLoginMode);
    setIsForgotPassword(false);
    setError(null);
    setInfoMessage(null);
  };

  const handleForgotPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError("Please provide your email address.");
      return;
    }
    setError(null);
    setLoading(true);
    // Simulating password reset flow via timeout
    setTimeout(() => {
      setLoading(false);
      setInfoMessage("A mock password reset token has been sent to your inbox.");
    }, 1000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!email || !password) {
      setError("Please fill in all credentials.");
      return;
    }

    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      const endpoint = isLoginMode ? "/api/auth/login" : "/api/auth/register";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Authentication failed. Please verify credentials.");
      }

      // Successful login/registration
      onAuthSuccess(data);
      onClose();
    } catch (err: any) {
      setError(err.message || "A network error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        id="auth-modal-backdrop"
      />

      {/* Modal Card */}
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800"
        id="auth-modal-card"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          id="auth-modal-close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-500">
            {isLoginMode ? <LogIn className="h-6 w-6" /> : <UserPlus className="h-6 w-6" />}
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            {isForgotPassword
              ? "Recover Password"
              : isLoginMode
              ? "Access Weather Station"
              : "Create New Account"}
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            {isForgotPassword
              ? "We will dispatch a secure mock recovery link"
              : isLoginMode
              ? "Log in to track saved cities and inspect logs"
              : "Get personalized city microclimates and histories"}
          </p>
        </div>

        {/* Demo Account Indicator */}
        {isLoginMode && !isForgotPassword && (
          <div className="mb-4 rounded-xl bg-blue-50/50 border border-blue-100 p-3 text-xs text-slate-700">
            <p className="font-bold text-slate-800 mb-1">💡 Developer Admin Credentials:</p>
            <p className="font-mono text-blue-600">Email: prakashbalaji7033@gmail.com</p>
            <p className="font-mono text-blue-600 font-bold">Password: admin123</p>
          </div>
        )}

        <form onSubmit={isForgotPassword ? handleForgotPasswordSubmit : handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5" htmlFor="auth-email">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Mail className="h-4 w-4" />
              </span>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-xl border-none bg-slate-100 py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {!isForgotPassword && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider" htmlFor="auth-password">
                  Password
                </label>
                {isLoginMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(true);
                      setError(null);
                      setInfoMessage(null);
                    }}
                    className="text-xs text-blue-500 hover:text-blue-600 font-bold transition-colors cursor-pointer"
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  id="auth-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border-none bg-slate-100 py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-colors"
                />
              </div>
            </div>
          )}

          <AnimatePresence mode="popLayout">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="rounded-xl bg-rose-50 border border-rose-100 p-2.5 text-xs text-rose-700 font-semibold"
              >
                {error}
              </motion.div>
            )}

            {infoMessage && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="rounded-xl bg-emerald-50 border border-emerald-100 p-2.5 text-xs text-emerald-700 font-semibold"
              >
                {infoMessage}
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 py-2.5 text-sm font-bold text-white transition-colors cursor-pointer shadow-xs"
            id="auth-submit-btn"
          >
            {loading ? (
              <RefreshCcw className="h-4 w-4 animate-spin text-white" />
            ) : isForgotPassword ? (
              "Send Reset Link"
            ) : isLoginMode ? (
              "Sign In"
            ) : (
              "Create Station"
            )}
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-slate-500">
          {isForgotPassword ? (
            <button
              onClick={() => {
                setIsForgotPassword(false);
                setError(null);
                setInfoMessage(null);
              }}
              className="text-blue-500 hover:text-blue-600 font-bold transition-colors cursor-pointer"
            >
              Back to Sign In
            </button>
          ) : (
            <span className="space-x-1">
              <span>{isLoginMode ? "First time observing?" : "Welcome resident?"}</span>
              <button
                onClick={handleToggleMode}
                className="text-blue-500 hover:text-blue-600 font-bold transition-colors cursor-pointer"
              >
                {isLoginMode ? "Register Station" : "Sign In Here"}
              </button>
            </span>
          )}
        </div>
      </motion.div>
    </div>
  );
}
