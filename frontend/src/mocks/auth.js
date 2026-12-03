import { readSession } from "@/lib/session";
import { mockError } from "./index";

/** Normalizes legacy role strings ("admin", "user", etc.) to ADMIN or DISTRIBUTOR. */
export function normalizeRole(role) {
  const value = String(role || "").trim().toUpperCase();
  if (value === "ADMIN") return "ADMIN";
  if (value === "USER" || value === "DISTRIBUTOR") return "DISTRIBUTOR";
  return value || "DISTRIBUTOR";
}

export const DEMO_USERS = [
  {
    id: "usr_1042",
    name: "Ananya Rao",
    email: "distributor@demo.com",
    password: "demo1234",
    role: "DISTRIBUTOR",
    company: "Medisys West Diagnostics",
  },
  {
    id: "usr_9001",
    name: "Dr. Vikram Shah",
    email: "admin@demo.com",
    password: "demo1234",
    role: "ADMIN",
    company: "Biorad Medisys",
  },
];

function publicUser({ password, role, ...user }) {
  return { ...user, role: normalizeRole(role) };
}

export async function login({ email, password }) {
  const match = DEMO_USERS.find(
    (user) => user.email.toLowerCase() === String(email || "").trim().toLowerCase()
  );
  if (!match || match.password !== password) {
    throw mockError("Invalid email or password.", 401);
  }
  return {
    token: `mock.${match.role.toLowerCase()}.${Date.now()}`,
    user: publicUser(match),
  };
}

export async function me() {
  const session = readSession();
  if (!session?.user) throw mockError("Not authenticated.", 401);
  return { ...session.user, role: normalizeRole(session.user.role) };
}

export async function logout() {
  return { detail: "Signed out." };
}