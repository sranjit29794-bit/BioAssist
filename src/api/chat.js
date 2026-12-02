import { http, USE_MOCK } from "./client";
import { randomDelay } from "@/mocks";
import { mockAnswer, mockConversations, mockMessages } from "@/mocks/chat";

const uid = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

/** GET /chat/conversations -> { items } */
export async function listConversations() {
  if (USE_MOCK) {
    await randomDelay(200, 400);
    const items = [...mockConversations].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return { items };
  }
  const { data } = await http.get("/chat/conversations");
  return data;
}

/** GET /chat/conversations/{id}/messages -> { items } */
export async function listMessages(conversation_id) {
  if (USE_MOCK) {
    await randomDelay(250, 450);
    return { items: [...(mockMessages[conversation_id] || [])] };
  }
  const { data } = await http.get(`/chat/conversations/${conversation_id}/messages`);
  return data;
}

/** POST /chat/conversations -> conversation */
export async function createConversation(title = "New chat") {
  if (USE_MOCK) {
    await randomDelay(150, 300);
    const conversation = {
      id: uid("cnv"),
      title,
      preview: "",
      updated_at: new Date().toISOString(),
      message_count: 0,
    };
    mockConversations.unshift(conversation);
    mockMessages[conversation.id] = [];
    return conversation;
  }
  const { data } = await http.post("/chat/conversations", { title });
  return data;
}

/** POST /chat/query -> grounded answer with cited sources */
export async function askQuestion({ question, conversation_id }) {
  if (USE_MOCK) {
    await randomDelay(700, 1200);
    const result = mockAnswer(question);
    const now = new Date().toISOString();
    const assistant = {
      id: uid("m"),
      role: "assistant",
      content: result.answer,
      abstained: result.abstained,
      suggest_ticket: result.suggest_ticket,
      sources: result.sources,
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
    }

    return assistant;
  }

  const { data } = await http.post("/chat/query", { question, conversation_id });
  return data;
}