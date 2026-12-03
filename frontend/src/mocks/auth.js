import { readSession } from "@/lib/session";
import { loadMockState, registerMockReset, saveMockState } from "./storage";
import { mockError } from "./index";

/** Normalizes legacy role strings ("admin", "user", etc.) to ADMIN or DISTRIBUTOR. */
export function normalizeRole(role) {
  const value = String(role || "").trim().toUpperCase();
  if (value === "ADMIN") return "ADMIN";
  if (value === "USER" || value === "DISTRIBUTOR") return "DISTRIBUTOR";
  return value || "DISTRIBUTOR";
}

const INITIAL_DEMO_USERS = [
  {
    id: "usr_1042",
    name: "Ananya Rao",
    email: "distributor@demo.com",
    password: "demo1234",
    role: "DISTRIBUTOR",
    company: "Medisys West Diagnostics",
    must_change_password: false,
  },
  {
    id: "usr_9001",
    name: "Dr. Vikram Shah",
    email: "admin@demo.com",
    password: "demo1234",
    role: "ADMIN",
    company: "Biorad Medisys",
    must_change_password: false,
  },
  {
    id: "usr_1043",
    name: "New Distributor",
    email: "newdistributor@demo.com",
    password: "temp1234",
    role: "DISTRIBUTOR",
    company: "Apex Diagnostics",
    must_change_password: true,
  },
];

export const DEMO_USERS = loadMockState("users", INITIAL_DEMO_USERS);

function persistUsers() {
  saveMockState("users", DEMO_USERS);
}

registerMockReset(() => {
  DEMO_USERS.splice(0, DEMO_USERS.length, ...JSON.parse(JSON.stringify(INITIAL_DEMO_USERS)));
});

function publicUser({ password, role, must_change_password, ...user }) {
  return {
    ...user,
    role: normalizeRole(role),
    must_change_password: Boolean(must_change_password),
  };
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
  const match = DEMO_USERS.find(
    (user) => user.email.toLowerCase() === String(session.user.email || "").toLowerCase()
  );
  if (match) return publicUser(match);
  return {
    ...session.user,
    role: normalizeRole(session.user.role),
    must_change_password: Boolean(session.user.must_change_password),
  };
}

export async function changePassword({ current_password, new_password }) {
  const session = readSession();
  if (!session?.user) throw mockError("Not authenticated.", 401);
  const match = DEMO_USERS.find(
    (user) => user.email.toLowerCase() === String(session.user.email || "").toLowerCase()
  );
  if (!match) throw mockError("User not found.", 404);
  if (match.password !== current_password) {
    throw mockError("Current password is incorrect.", 400);
  }
  if (!new_password || new_password.length < 8 || !/[A-Za-z]/.test(new_password) || !/[0-9]/.test(new_password)) {
    throw mockError("New password must be at least 8 characters with a letter and a number.", 400);
  }
  if (new_password === current_password) {
    throw mockError("New password must differ from your current password.", 400);
  }
  match.password = new_password;
  match.must_change_password = false;
  persistUsers();
  return {
    token: `mock.${match.role.toLowerCase()}.${Date.now()}`,
    user: publicUser(match),
  };
}

/** Creates or updates a mock distributor user's temporary password in mock mode. */
export function setMockUserTemporaryPassword({ name, email, company, temporary_password }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const existing = DEMO_USERS.find((user) => user.email.toLowerCase() === normalizedEmail);
  if (existing) {
    existing.password = temporary_password;
    existing.must_change_password = true;
    if (name) existing.name = name;
    if (company) existing.company = company;
  } else {
    DEMO_USERS.push({
      id: `usr_${Date.now()}`,
      name,
      email: normalizedEmail,
      password: temporary_password,
      role: "DISTRIBUTOR",
      company,
      must_change_password: true,
    });
  }
  persistUsers();
}

export async function logout() {
  return { detail: "Signed out." };
}