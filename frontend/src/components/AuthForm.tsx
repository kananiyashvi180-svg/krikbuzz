"use client";

import { Eye, EyeOff, Lock, Mail, User as UserIcon, UserCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../lib/api";
import { PitchPulseLogo } from "./PitchPulseLogo";

export function AuthForm({
  initialMode = "login",
  redirectOnSuccess = "/profile",
}: {
  initialMode?: "login" | "signup";
  redirectOnSuccess?: string | null;
}) {
  const router = useRouter();
  const { login, signup } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      if (mode === "signup") {
        await signup(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      setPassword("");
      if (redirectOnSuccess) {
        router.push(redirectOnSuccess);
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="pp-card-hero rounded-3xl p-5 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <PitchPulseLogo showTagline />
          <div className="space-y-1 pt-1">
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">
              {mode === "login" ? "Sign in to PITCHPULSE" : "Join PITCHPULSE"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              {mode === "login"
                ? "Predict upcoming overs, chat live, and climb the fan leaderboard."
                : "Create your fan account for live predictions and stadium chat."}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 rounded-xl bg-[#040814] p-1 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
            }}
            className={`min-h-[42px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              mode === "login"
                ? "bg-gradient-to-r from-sky-400 to-blue-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setErrorMsg(null);
            }}
            className={`min-h-[42px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              mode === "signup"
                ? "bg-gradient-to-r from-sky-400 to-blue-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="text-xs font-semibold text-slate-300 block">
                Full Name
              </label>
              <div className="relative">
                <UserIcon className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full min-h-[44px] rounded-xl bg-[#040814] border border-white/15 focus:border-cyan-400 outline-none pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="text-xs font-semibold text-slate-300 block">
              Email Address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="fan@example.com"
                className="w-full min-h-[44px] rounded-xl bg-[#040814] border border-white/15 focus:border-cyan-400 outline-none pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="text-xs font-semibold text-slate-300 block">
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[44px] rounded-xl bg-[#040814] border border-white/15 focus:border-cyan-400 outline-none pl-10 pr-11 py-2.5 text-sm text-white placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 disabled:opacity-50 text-slate-950 font-bold text-sm py-3 cursor-pointer shadow-[0_0_24px_rgba(14,165,233,0.3)] transition-all"
          >
            {mode === "signup" ? (
              <>
                <UserPlus className="h-4 w-4" />
                {submitting ? "Creating account..." : "Create Account"}
              </>
            ) : (
              <>
                <UserCheck className="h-4 w-4" />
                {submitting ? "Signing in..." : "Sign In"}
              </>
            )}
          </button>
        </form>

        <div className="text-center text-xs text-slate-400">
          {mode === "login" ? (
            <>
              New to PITCHPULSE?{" "}
              <Link href="/signup" className="text-sky-300 hover:text-cyan-200 font-semibold">
                Create an account
              </Link>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <Link href="/login" className="text-sky-300 hover:text-cyan-200 font-semibold">
                Sign in
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
