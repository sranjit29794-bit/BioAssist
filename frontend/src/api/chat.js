import { http, USE_MOCK } from "./client";
import { randomDelay } from "@/mocks";
import { mockAnswer, mockConversations, mockMessages, persistMockChat } from "@/mocks/chat";

const uid = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

function mapSource(source, index) {
  const title = source.doc_title || source.document || "Approved manual";
  return {
    id: source.id || `src_${index}`,
    doc_id: source.doc_id || null,
    document: source.document || title,
    doc_title: title,
    version: source.version || "v1.0",
    doc_type: source.doc_type || "Manual",
    page: source.page ?? 1,
    section_heading: source.section_heading || null,
    product_id: source.product_id || null,
    product_name: source.product_name || null,
    snippet: source.snippet || "",
  };
}

/** GET /chat/conversations -> { items } */
export async function listConversations() {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const items = [...mockConversations].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return { items };
  }
  const { data } = await http.get("/chat/conversations");
  return data;
}

/** GET /chat/conversations/{id}/messages -> { items } */
export async function listMessages(conversation_id) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const items = (mockMessages[conversation_id] || []).map((msg) => ({
      ...msg,
      sources: (msg.sources || []).map(mapSource),
    }));
    return { items };
  }
  const { data } = await http.get(`/chat/conversations/${conversation_id}/messages`);
  return {
    ...data,
    items: (data?.items || []).map((msg) => ({
      ...msg,
      content: msg.content ?? msg.answer ?? "",
      sources: (msg.sources || []).map(mapSource),
    })),
  };
}

/** POST /chat/conversations -> conversation */
export async function createConversation(title = "New chat") {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const conversation = {
      id: uid("cnv"),
      title,
      preview: "",
      updated_at: new Date().toISOString(),
      message_count: 0,
    };
    mockConversations.unshift(conversation);
    mockMessages[conversation.id] = [];
    persistMockChat();
    return conversation;
  }
  const { data } = await http.post("/chat/conversations", { title });
  return data;
}

/** POST /chat/query -> { conversation_id, answer, sources:[{document,page,snippet}], product_id, abstained, suggest_ticket } */
export async function askQuestion({ question, conversation_id, product_id = null }) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const result = mockAnswer(question);
    const now = new Date().toISOString();
    const sources = (result.sources || []).map(mapSource);
    const assistant = {
      id: uid("m"),
      conversation_id,
      role: "assistant",
      answer: result.answer,
      content: result.answer,
      abstained: Boolean(result.abstained),
      suggest_ticket: Boolean(result.suggest_ticket),
      sources,
      created_at: now,
    };

    const conversation = mockConversations.find((item) => item.id === conversation_id);
    if (conversation) {
      const userMessage = {
        id: uid("m"),
        role: "user",
        content: question,
        created_at: now,
      };
      mockMessages[conversation_id] = [...(mockMessages[conversation_id] || []), userMessage, assistant];
      if (!conversation.title || conversation.title === "New chat") {
        conversation.title = question.slice(0, 52);
      }
      conversation.preview = result.answer.slice(0, 64);
      conversation.updated_at = now;
      conversation.message_count = mockMessages[conversation_id].length;
      persistMockChat();
    }

    return assistant;
  }

  const payload = { question, conversation_id };
  if (product_id) payload.product_id = product_id;
  const { data } = await http.post("/chat/query", payload);
  const answerText = data?.answer ?? data?.content ?? "";
  return {
    ...data,
    conversation_id: data?.conversation_id ?? conversation_id,
    answer: answerText,
    content: data?.content ?? answerText,
    product_id: data?.product_id ?? product_id,
    product_name: data?.product_name ?? null,
    abstained: Boolean(data?.abstained),
    suggest_ticket: Boolean(data?.suggest_ticket),
    sources: (data?.sources || []).map(mapSource),
  };
}