import { http, USE_MOCK } from "./client";
import { mockError, randomDelay } from "@/mocks";
import { DEMO_USERS, setMockUserTemporaryPassword } from "@/mocks/auth";
import {
  mockDistributors,
  mockManuals,
  mockProducts,
  mockQuestionsPerDay,
  mockResolution,
  mockSystemHealth,
  mockTeam,
  mockTickets,
  mockTicketsByCategory,
  mockTopProducts,
  mockUnanswered,
  persistMockData,
} from "@/mocks/data";

const rate = (part, total) => (total ? Math.round((part / total) * 1000) / 10 : 0);

const dayLabel = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });

/* ------------------------------------------------------------------ dashboard */

/** GET /admin/overview -> counters, trends, charts, latest tickets and health */
export async function getAdminOverview() {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const week = mockQuestionsPerDay.slice(-7);
    const questions = week.reduce((sum, day) => sum + day.questions, 0);
    const abstained = week.reduce((sum, day) => sum + day.abstained, 0);

    return {
      stats: {
        total_distributors: mockDistributors.length,
        open_tickets: mockTickets.filter((ticket) => ticket.status !== "resolved").length,
        indexed_manuals: mockManuals.filter((manual) => manual.status === "indexed").length,
        questions_this_week: questions,
        abstain_rate: rate(abstained, questions),
      },
      trends: {
        total_distributors: 8,
        open_tickets: -14,
        indexed_manuals: 6,
        questions_this_week: 13,
        abstain_rate: -0.6,
      },
      sparks: {
        total_distributors: [7, 8, 8, 9, 10, 11, 12],
        open_tickets: [5, 5, 4, 4, 3, 3, 2],
        indexed_manuals: [4, 5, 5, 6, 7, 7, 8],
        questions_this_week: week.map((day) => day.questions),
        abstain_rate: [13.2, 12.8, 12.1, 11.6, 11.2, 10.8, 10.4],
      },
      questions_per_day: week.map((day) => ({
        label: dayLabel(day.date),
        questions: day.questions,
        abstained: day.abstained,
      })),
      tickets_by_category: mockTicketsByCategory,
      latest_tickets: [...mockTickets]
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .slice(0, 4),
      system_health: mockSystemHealth,
    };
  }
  const { data } = await http.get("/admin/overview");
  return data;
}

/* -------------------------------------------------------------- distributors */

/** GET /admin/distributors?status= -> { items } */
export async function listDistributors({ status } = {}) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const items = mockDistributors.filter(
      (distributor) => !status || status === "all" || distributor.status === status
    );
    return { items };
  }
  const { data } = await http.get("/admin/distributors", { params: { status } });
  return data;
}

function generateTempPassword() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  let out = "Tmp";
  for (let i = 0; i < 4; i += 1) {
    out += letters[Math.floor(Math.random() * letters.length)];
  }
  for (let i = 0; i < 3; i += 1) {
    out += digits[Math.floor(Math.random() * digits.length)];
  }
  return out;
}

/** POST /admin/distributors -> { distributor, temporary_password } */
export async function createDistributor({ email }) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const duplicate =
      mockDistributors.some((item) => item.email.toLowerCase() === normalizedEmail) ||
      DEMO_USERS.some((item) => item.email.toLowerCase() === normalizedEmail);
    if (duplicate) {
      throw mockError("Email already registered", 409);
    }
    const temporary_password = generateTempPassword();
    const distributor = {
      id: `dstr_${Date.now()}`,
      name: normalizedEmail.split("@")[0] || normalizedEmail,
      email: normalizedEmail,
      company: "",
      city: null,
      status: "active",
      must_change_password: true,
      onboarding_percent: 0,
      open_tickets: 0,
      joined_at: new Date().toISOString(),
    };
    mockDistributors.unshift(distributor);
    persistMockData.distributors();
    setMockUserTemporaryPassword({ email: normalizedEmail, temporary_password });
    return { distributor, temporary_password };
  }
  const { data } = await http.post("/admin/distributors", { email: String(email || "").trim() });
  return data;
}

/** POST /admin/distributors/{id}/reset-password -> { temporary_password } */
export async function resetDistributorPassword(id) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const distributor = mockDistributors.find((item) => item.id === id);
    if (!distributor) throw mockError("Distributor not found", 404);
    const temporary_password = generateTempPassword();
    distributor.must_change_password = true;
    persistMockData.distributors();
    setMockUserTemporaryPassword({
      email: distributor.email,
      temporary_password,
    });
    return { temporary_password };
  }
  const { data } = await http.post(`/admin/distributors/${id}/reset-password`);
  return data;
}

/** PATCH /admin/distributors/{id} */
export async function updateDistributor(id, patch) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const distributor = mockDistributors.find((item) => item.id === id);
    if (!distributor) throw new Error("Distributor not found");
    Object.assign(distributor, patch);
    persistMockData.distributors();
    return { ...distributor };
  }
  const { data } = await http.patch(`/admin/distributors/${id}`, patch);
  return data;
}

/* ----------------------------------------------------------------- knowledge */

function schedulePipeline(manual, totalMs) {
  setTimeout(() => {
    if (manual.status === "uploaded") {
      manual.status = "processing";
      persistMockData.manuals();
    }
  }, 900);
  setTimeout(() => {
    if (manual.status === "processing") {
      manual.status = "indexed";
      manual.chunks = 180 + Math.round(Math.random() * 220);
      manual.indexed_at = new Date().toISOString();
      persistMockData.manuals();
    }
  }, totalMs);
}

let demoPipelineStarted = false;

function ensureDemoPipeline() {
  if (demoPipelineStarted) return;
  demoPipelineStarted = true;
  const manual = mockManuals.find((item) => item.id === "man_207");
  if (!manual || manual.status !== "processing") return;
  setTimeout(() => {
    manual.status = "indexed";
    manual.chunks = 96;
    manual.indexed_at = new Date().toISOString();
    persistMockData.manuals();
  }, 9000);
}

/** GET /admin/knowledge -> { items } */
export async function listManuals() {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    ensureDemoPipeline();
    return { items: mockManuals.map((manual) => ({ ...manual })) };
  }
  const { data } = await http.get("/admin/knowledge");
  return data;
}

/** POST /admin/knowledge/extract-product (multipart) */
export async function extractProductFromManual(file) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const stem = file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
    return {
      file_name: file.name,
      page_count: 1,
      extracted: {
        name: stem,
        model_number: "",
        manufacturer: "Biorad Medisys",
        sku: "",
        category: "",
        description: "",
        specs: [],
      },
      existing_categories: [...new Set(mockProducts.map((p) => p.category))],
    };
  }
  const form = new FormData();
  form.append("file", file);
  const { data } = await http.post("/admin/knowledge/extract-product", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

/** POST /admin/knowledge (multipart) */
export async function uploadManual({
  file,
  product_id,
  title,
  version,
  document_type = "Operator Manual",
  onProgress,
}) {
  if (USE_MOCK) {
    let uploaded = 0;
    const timer = onProgress
      ? setInterval(() => {
          uploaded = Math.min(100, uploaded + 10);
          onProgress(uploaded);
        }, 50)
      : null;

    await randomDelay(300, 600);
    if (timer) clearInterval(timer);
    if (onProgress) onProgress(100);

    const product = mockProducts.find((item) => item.id === product_id);
    const manual = {
      id: `man_${Date.now()}`,
      title: title?.trim() || file.name.replace(/\.pdf$/i, ""),
      document_type,
      product_id,
      product_name: product?.name ?? "Unknown",
      product_sku: product?.sku ?? "—",
      version: version?.trim() || "v1.0",
      is_active: true,
      file_name: file.name,
      size_kb: Math.max(1, Math.round(file.size / 1024)),
      pages: null,
      chunks: 0,
      status: "uploaded",
      uploaded_at: new Date().toISOString(),
      indexed_at: null,
    };
    mockManuals.unshift(manual);
    persistMockData.manuals();
    schedulePipeline(manual, 10000);
    return manual;
  }
  const form = new FormData();
  form.append("file", file);
  form.append("product_id", product_id);
  form.append("title", title);
  form.append("version", version);
  form.append("document_type", document_type);
  const { data } = await http.post("/admin/knowledge", form, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (event) => {
      if (onProgress && event.total) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    },
  });
  return data;
}

/** PATCH /admin/knowledge/{id}/status */
export async function toggleManualStatus(id, is_active) {
  if (USE_MOCK) {
    await randomDelay(200, 400);
    const manual = mockManuals.find((item) => item.id === id);
    if (manual) {
      manual.is_active = Boolean(is_active);
      persistMockData.manuals();
    }
    return manual;
  }
  const { data } = await http.patch(`/admin/knowledge/${id}/status`, { is_active });
  return data;
}

/** POST /admin/knowledge/{id}/reindex */
export async function reindexManual(id) {
  if (USE_MOCK) {
    await randomDelay(200, 400);
    const manual = mockManuals.find((item) => item.id === id);
    if (manual) {
      manual.status = "processing";
      schedulePipeline(manual, 4000);
    }
    return manual;
  }
  const { data } = await http.post(`/admin/knowledge/${id}/reindex`);
  return data;
}

/** DELETE /admin/knowledge/{id} */
export async function deleteManual(id) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const index = mockManuals.findIndex((manual) => manual.id === id);
    if (index >= 0) {
      mockManuals.splice(index, 1);
      persistMockData.manuals();
    }
    return { detail: "Manual deleted." };
  }
  const { data } = await http.delete(`/admin/knowledge/${id}`);
  return data;
}

/** POST /admin/products/{id}/video (multipart) */
export async function uploadProductVideo({ product_id, file, onProgress }) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await http.post(`/admin/products/${product_id}/video`, form, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (event) => {
      if (onProgress && event.total) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    },
  });
  return data;
}

/** DELETE /admin/products/{id}/video */
export async function deleteProductVideo(product_id) {
  const { data } = await http.delete(`/admin/products/${product_id}/video`);
  return data;
}

/** Download a protected backend file with JWT header */
export async function downloadProtectedFile(url, filename) {
  const apiRel = url.startsWith("/api/") ? url.slice(4) : url;
  const response = await http.get(apiRel, { responseType: "blob" });
  const blobUrl = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = filename || "document.pdf";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
}

/* ----------------------------------------------------------------- analytics */

/** GET /admin/analytics?range=7|14|30 */
export async function getAnalytics({ range = "30" } = {}) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const days = Number(range) || 30;
    const series = mockQuestionsPerDay.slice(-days);
    const questions = series.reduce((sum, day) => sum + day.questions, 0);
    const abstained = series.reduce((sum, day) => sum + day.abstained, 0);

    return {
      range: String(days),
      questions_over_time: series.map((day) => ({
        label: dayLabel(day.date),
        questions: day.questions,
        abstained: day.abstained,
      })),
      totals: { questions, abstained },
      abstain_rate: rate(abstained, questions),
      top_products: mockTopProducts,
      resolution: mockResolution,
      top_unanswered: mockUnanswered,
    };
  }
  const { data } = await http.get("/admin/analytics", { params: { range } });
  return data;
}

/** GET /admin/team -> support engineers who can own a ticket */
export async function listTeam() {
  if (USE_MOCK) return { items: [...mockTeam] };
  const { data } = await http.get("/admin/team");
  return data;
}