import { http, USE_MOCK, unwrapError } from "./client";
import { randomDelay } from "@/mocks";
import * as mockAuth from "@/mocks/auth";

/** POST /auth/login -> { token, user: { id, name, email, role, company } } */
export async function login({ email, password }) {
  if (USE_MOCK) {
    await randomDelay();
    return mockAuth.login({ email, password });
  }
  const { data } = await http.post("/auth/login", { email, password });
  return data;
}

/** GET /auth/me -> user */
export async function me() {
  if (USE_MOCK) {
    await randomDelay(200, 400);
    return mockAuth.me();
  }
  const { data } = await http.get("/auth/me");
  return data;
}

export async function logout() {
  if (USE_MOCK) return mockAuth.logout();
  await http.post("/auth/logout");
  return { detail: "Signed out." };
}

export { unwrapError };