import { http, USE_MOCK, unwrapError } from "./client";
import { randomDelay } from "@/mocks";
import * as mockAuth from "@/mocks/auth";

/** Maps any legacy role string ("admin", "user", "distributor") to ADMIN or DISTRIBUTOR. */
export function normalizeRole(role) {
  return mockAuth.normalizeRole(role);
}

function normalizeUser(user) {
  if (!user) return user;
  return {
    ...user,
    city: user.city ?? null,
    role: normalizeRole(user.role),
    must_change_password: Boolean(user.must_change_password),
  };
}

/** POST /auth/login -> { token, user: { id, name, email, role, company, must_change_password } } */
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

/** POST /auth/change-password -> { token, user } (fresh token, must_change_password=false) */
export async function changePassword({ current_password, new_password }) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const session = await mockAuth.changePassword({ current_password, new_password });
    return { ...session, user: normalizeUser(session.user) };
  }
  const { data } = await http.post("/auth/change-password", { current_password, new_password });
  return { ...data, user: normalizeUser(data?.user) };
}

/** POST /auth/complete-profile -> { token, user } */
export async function completeProfile({ name, company, city, new_password }) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const session = await mockAuth.completeProfile({ name, company, city, new_password });
    return { ...session, user: normalizeUser(session.user) };
  }
  const { data } = await http.post("/auth/complete-profile", { name, company, city, new_password });
  return { ...data, user: normalizeUser(data?.user) };
}

export async function logout() {
  if (USE_MOCK) return mockAuth.logout();
  await http.post("/auth/logout");
  return { detail: "Signed out." };
}

export { unwrapError };