import axios from "axios";
import { clearSession, getToken, readSession, writeSession } from "@/lib/session";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";

// Mock mode is the default until the FastAPI backend is connected.
// Set VITE_USE_MOCK=false to talk to the real API.
export const USE_MOCK = String(import.meta.env.VITE_USE_MOCK ?? "true") !== "false";

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { "Content-Type": "application/json" },
});

http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

function redirectTo(path) {
  if (typeof window === "undefined") return;
  if (window.location.pathname === path) return;
  window.location.assign(path);
}

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || "";
    // A failed sign-in stays on the form: the credentials are wrong, not the session.
    const isLogin = url.startsWith("/auth/login");

    if (status === 401 && !isLogin) {
      clearSession();
      redirectTo("/login");
    }

    if (status === 403 && !isLogin) {
      if (error?.response?.data?.detail === "password_change_required") {
        const session = readSession();
        if (session?.user) {
          writeSession({ ...session, user: { ...session.user, must_change_password: true } });
        }
        redirectTo("/change-password");
      } else {
        redirectTo("/forbidden");
      }
    }

    return Promise.reject(error);
  }
);

/** True when the request never reached the server (offline, DNS, timeout). */
export function isNetworkError(error) {
  return Boolean(error) && !error.response;
}

/** Normalises the backend error contract: { "detail": "message" } or 422 { "detail": [...] }. */
export function unwrapError(error) {
  if (!error) return "Something went wrong. Please try again.";

  const data = error.response?.data;
  const detail = data?.detail;

  if (Array.isArray(detail)) {
    const messages = detail.map((item) => item?.msg).filter(Boolean);
    return messages.length ? messages.join(" ") : "Please check the highlighted fields.";
  }

  if (typeof detail === "string" && detail) return detail;
  if (typeof data?.message === "string" && data.message) return data.message;
  if (typeof error.detail === "string" && error.detail) return error.detail;
  if (isNetworkError(error)) return "Can't reach the server. Check your connection and try again.";

  return error.message || "Something went wrong. Please try again.";
}

/**
 * Maps a FastAPI 422 body to per-field messages:
 * { detail: [{ loc: ["body", "email"], msg: "Invalid email" }] } -> { email: "Invalid email" }
 */
export function fieldErrors(error) {
  const detail = error?.response?.data?.detail;
  if (!Array.isArray(detail)) return {};

  return detail.reduce((acc, item) => {
    const loc = Array.isArray(item?.loc) ? item.loc : [];
    const key = [...loc]
      .reverse()
      .find((part) => typeof part === "string" && !["body", "query", "path", "header"].includes(part));
    if (key) acc[key] = item?.msg || "Invalid value.";
    return acc;
  }, {});
}