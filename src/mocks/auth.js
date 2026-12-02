import { readSession } from "@/lib/session";
import { mockError } from "./index";

export const DEMO_USERS = [
  {
    id: "usr_1042",
    name: "Ananya Rao",
    email: "distributor@biorad.demo",
    password: "demo1234",
    role: "DISTRIBUTOR",
    company: "Medisys West Diagnostics",
  },
  {
    id: "usr_9001",
    name: "Dr. Vikram Shah",
    email: "admin@biorad.demo",
    password: "demo1234",
    role: "ADMIN",
    company: "Biorad Medisys",
  },
];

function publicUser({ password, ...user }) {
  return user;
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
  return session.user;
}

export async function logout() {
  return { detail: "Signed out." };
}