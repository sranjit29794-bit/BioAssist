import { http, USE_MOCK, unwrapError } from "./client";
import { randomDelay } from "@/mocks";
import * as mockAuth from "@/mocks/auth";

/** Maps any legacy role string ("admin", "user", "distributor") to ADMIN or DISTRIBUTOR. */
export function normalizeRole(role) {
  return mockAuth.normalizeRole(role);
}

function normalizeUser(user) {
  if (!user) return user;
  return { ...user, role: normalizeRole(user.role) };
}

/** POST /auth/login -> { token, user: { id, name, email, role, company } } */
export async function login({ email, password }) {
  if (USE_MOCK) {
    await randomDelay();
    const session = await mockAuth.login({ email, password });
    return { ...session, user: normalizeUser(session.user) };
  }
  const { data } = await http.post("/auth/login", { email, password });
  return { ...data, user: normalizeUser(data?.user) };
}

/** GET /auth/me -> user */
export async function me() {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    return normalizeUser(await mockAuth.me());
  }
  const { data } = await http.get("/auth/me");
  return normalizeUser(data);
}

export async function logout() {
  if (USE_MOCK) return mockAuth.logout();
  await http.post("/auth/logout");
  return { detail: "Signed out." };
}

export { unwrapError };