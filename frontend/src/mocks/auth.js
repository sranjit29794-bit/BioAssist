import { readSession } from "@/lib/session";
import { loadMockState, registerMockReset, saveMockState } from "./storage";
import { mockDistributors, persistMockData } from "./data";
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
    city: "Pune",
    must_change_password: false,
  },
  {
    id: "usr_9001",
    name: "Dr. Vikram Shah",
    email: "admin@demo.com",
    password: "demo1234",
    role: "ADMIN",
    company: "Biorad Medisys",
    city: null,
    must_change_password: false,
  },
  {
    id: "usr_1043",
    name: "New Distributor",
    email: "newdistributor@demo.com",
    password: "temp1234",
    role: "DISTRIBUTOR",
    company: "Apex Diagnostics",
    city: null,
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

function publicUser({ password, role, must_change_password, city, ...user }) {
  return {
    ...user,
    city: city ?? null,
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

export async function completeProfile({ name, company, city, new_password }) {
  const session = readSession();
  if (!session?.user) throw mockError("Not authenticated.", 401);
  const match = DEMO_USERS.find(
    (user) => user.email.toLowerCase() === String(session.user.email || "").toLowerCase()
  );
  if (!match) throw mockError("User not found.", 404);
  if (normalizeRole(match.role) !== "DISTRIBUTOR") {
    throw mockError("Insufficient permissions", 403);
  }
  if (!match.must_change_password) {
    throw mockError("Profile is already completed; ask an admin to reset your password if needed", 403);
  }

  const trimmedName = String(name || "").trim();
  const trimmedCompany = String(company || "").trim();
  const trimmedCity = String(city || "").trim();
  if (trimmedName.length < 2 || trimmedName.length > 100) {
    throw mockError("Full name must be between 2 and 100 characters.", 422);
  }
  if (trimmedCompany.length < 2 || trimmedCompany.length > 100) {
    throw mockError("Company name must be between 2 and 100 characters.", 422);
  }
  if (trimmedCity.length < 2 || trimmedCity.length > 100) {
    throw mockError("City must be between 2 and 100 characters.", 422);
  }
  if (!new_password || new_password.length < 8 || !/[A-Za-z]/.test(new_password) || !/[0-9]/.test(new_password)) {
    throw mockError("New password must be at least 8 characters with at least one letter and one number.", 422);
  }
  if (new_password === match.password) {
    throw mockError("New password must differ from temporary password", 400);
  }

  match.name = trimmedName;
  match.company = trimmedCompany;
  match.city = trimmedCity;
  match.password = new_password;
  match.must_change_password = false;
  persistUsers();

  const dist = mockDistributors.find(
    (item) => item.email.toLowerCase() === match.email.toLowerCase()
  );
  if (dist) {
    dist.name = trimmedName;
    dist.company = trimmedCompany;
    dist.city = trimmedCity;
    dist.must_change_password = false;
    persistMockData.distributors();
  }

  return {
    token: `mock.${match.role.toLowerCase()}.${Date.now()}`,
    user: publicUser(match),
  };
}

/** Creates or updates a mock distributor user's temporary password in mock mode. */
export function setMockUserTemporaryPassword({ email, temporary_password }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const existing = DEMO_USERS.find((user) => user.email.toLowerCase() === normalizedEmail);
  if (existing) {
    existing.password = temporary_password;
    existing.must_change_password = true;
  } else {
    DEMO_USERS.push({
      id: `usr_${Date.now()}`,
      name: normalizedEmail.split("@")[0] || normalizedEmail,
      email: normalizedEmail,
      password: temporary_password,
      role: "DISTRIBUTOR",
      company: "",
      city: null,
      must_change_password: true,
    });
  }
  persistUsers();
}

export async function logout() {
  return { detail: "Signed out." };
}