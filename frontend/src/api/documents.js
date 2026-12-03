import { http, USE_MOCK } from "./client";
import { randomDelay } from "@/mocks";
import { mockDocumentFields, mockDocuments, persistMockData } from "@/mocks/data";

/** GET /documents -> { items } */
export async function listDocuments() {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    return { items: [...mockDocuments] };
  }
  const { data } = await http.get("/documents");
  return data;
}

/** POST /documents/analyse (multipart) -> extracted fields for the uploaded file */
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

    const fields = (mockDocumentFields[doc_type] || mockDocumentFields["GST Certificate"]).map((field) => ({
      ...field,
    }));
    const document = {
      id: `doc_${Date.now()}`,
      name: file.name,
      doc_type,
      status: fields.every((field) => field.found) ? "complete" : "incomplete",
      size_kb: Math.round(file.size / 1024),
      uploaded_at: new Date().toISOString(),
      fields,
    };
    mockDocuments.unshift(document);
    persistMockData.documents();
    return document;
  }

  const form = new FormData();
  form.append("file", file);
  form.append("doc_type", doc_type);
  const { data } = await http.post("/documents/analyse", form, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (event) => {
      if (onProgress && event.total) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    },
  });
  return data;
}