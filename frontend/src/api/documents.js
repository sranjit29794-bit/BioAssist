import { http, USE_MOCK } from "./client";
import { randomDelay } from "@/mocks";
import {
  mockDocumentFields,
  mockDocuments,
  mockOnboardingSteps,
  persistMockData,
} from "@/mocks/data";

function syncMockOnboardingFromDocs() {
  const latestByType = {};
  for (const doc of mockDocuments) {
    if (!latestByType[doc.doc_type]) latestByType[doc.doc_type] = doc;
  }

  for (const step of mockOnboardingSteps) {
    if (step.required_docs?.length) {
      step.required_docs = step.required_docs.map((item) => {
        const dt = item.doc_type || item.label;
        const latest = latestByType[dt];
        if (!latest) return { ...item, doc_type: dt, state: "missing", done: false, last_upload_id: null };
        if (latest.status === "complete") {
          return { ...item, doc_type: dt, state: "verified", done: true, last_upload_id: latest.id };
        }
        return { ...item, doc_type: dt, state: "rejected", done: false, last_upload_id: latest.id };
      });
      step.status = step.required_docs.every((d) => d.state === "verified") ? "done" : "not_started";
    }
  }

  const approval = mockOnboardingSteps.find((s) => s.label.toLowerCase() === "approval");
  if (approval) {
    const othersDone = mockOnboardingSteps
      .filter((s) => s.id !== approval.id)
      .every((s) => s.status === "done");
    approval.status = othersDone ? "done" : "not_started";
  }

  let firstPendingMarked = false;
  for (const step of mockOnboardingSteps) {
    if (step.status === "done") continue;
    if (!firstPendingMarked) {
      step.status = "in_progress";
      firstPendingMarked = true;
    } else {
      step.status = "not_started";
    }
  }
  persistMockData.onboarding();

  const doneCount = mockOnboardingSteps.filter((s) => s.status === "done").length;
  const nextStep = mockOnboardingSteps.find((s) => s.status !== "done") ?? null;
  return {
    progress_percent: Math.round((doneCount / mockOnboardingSteps.length) * 100),
    completed_steps: mockOnboardingSteps.filter((s) => s.status === "done").map((s) => s.label),
    next_step: nextStep?.label ?? null,
  };
}

/** GET /documents -> { items } */
export async function listDocuments() {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    return { items: [...mockDocuments] };
  }
  const { data } = await http.get("/documents");
  return data;
}

/** POST /documents/upload (multipart) -> extracted fields, status, reason, message, onboarding */
export async function analyzeDocument({ file, doc_type, onProgress }) {
  if (USE_MOCK) {
    let uploaded = 0;
    const timer = onProgress
      ? setInterval(() => {
          uploaded = Math.min(100, uploaded + 16);
          onProgress(uploaded);
        }, 50)
      : null;

    await randomDelay(300, 600);
    if (timer) clearInterval(timer);
    if (onProgress) onProgress(100);

    const lowerName = file.name.toLowerCase();
    const wrongDoc = lowerName.includes("wrong");
    const fields = (mockDocumentFields[doc_type] || mockDocumentFields["GST Certificate"]).map((field, idx) => ({
      ...field,
      found: wrongDoc ? false : lowerName.includes("incomplete") ? idx === 0 : lowerName.includes("complete") ? true : field.found,
      value: wrongDoc ? "—" : lowerName.includes("incomplete") && idx > 0 ? "—" : field.value,
    }));
    const missingFields = fields.filter((f) => !f.found).map((f) => f.label);
    const status = wrongDoc ? "rejected" : missingFields.length === 0 ? "complete" : "incomplete";
    const reason = wrongDoc ? "wrong_document" : status === "incomplete" ? "missing_fields" : null;
    const message = wrongDoc
      ? `This does not match the selected ${doc_type} format.`
      : status === "incomplete"
        ? "Required fields are missing. Please upload a corrected document."
        : "All required fields verified.";

    const document = {
      id: `doc_${Date.now()}`,
      name: file.name,
      doc_type,
      status,
      reason,
      message,
      size_kb: Math.max(1, Math.round(file.size / 1024)),
      uploaded_at: new Date().toISOString(),
      fields,
      missing_fields: missingFields,
    };
    mockDocuments.unshift(document);
    persistMockData.documents();
    document.onboarding = syncMockOnboardingFromDocs();
    return document;
  }

  const form = new FormData();
  form.append("file", file);
  form.append("doc_type", doc_type);
  const { data } = await http.post("/documents/upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 125000,
    onUploadProgress: (event) => {
      if (onProgress && event.total) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    },
  });
  return data;
}
