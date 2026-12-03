import { http, USE_MOCK } from "./client";
import { randomDelay } from "@/mocks";
import { mockProducts, mockTickets, persistMockData } from "@/mocks/data";

/** GET /tickets?status=&priority=&category= -> { items } */
export async function listTickets({ status, priority, category } = {}) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const items = mockTickets.filter(
      (ticket) =>
        (!status || status === "all" || ticket.status === status) &&
        (!priority || priority === "all" || ticket.priority === priority) &&
        (!category || category === "all" || ticket.category === category)
    );
    return { items };
  }
  const { data } = await http.get("/tickets", { params: { status, priority, category } });
  return data;
}

/** GET /tickets/{id} */
export async function getTicket(id) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    return mockTickets.find((ticket) => ticket.id === id) ?? null;
  }
  const { data } = await http.get(`/tickets/${id}`);
  return data;
}

/** POST /tickets */
export async function createTicket({
  subject,
  description,
  priority = "medium",
  category = "Other",
  product_id = null,
  attachments = [],
}) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const now = new Date().toISOString();
    const product = mockProducts.find((item) => item.id === product_id);
    const ticket = {
      id: `TKT-${String(mockTickets.length + 1).padStart(4, "0")}`,
      distributor_id: "dstr_101",
      distributor_name: "Medisys West Diagnostics",
      subject,
      description,
      product_id,
      product_name: product?.sku ?? "—",
      category,
      priority,
      status: "open",
      created_at: now,
      updated_at: now,
      assigned_to: null,
      attachments: attachments.map((file) => ({ name: file.name, size_kb: Math.round(file.size / 1024) })),
      timeline: [{ status: "open", at: now, note: "Request received by Biorad support." }],
      thread: [
        { id: `msg_${Date.now()}`, author: "Ananya Rao", role: "distributor", body: description, at: now },
      ],
    };
    mockTickets.unshift(ticket);
    persistMockData.tickets();
    return ticket;
  }

  const { data } = await http.post("/tickets", {
    subject,
    description,
    priority,
    category,
    product_id,
    attachments: attachments.map((file) => file.name),
  });
  return data;
}

/** POST /tickets/{id}/comments */
export async function addComment(id, body) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const now = new Date().toISOString();
    const comment = { id: `cmt_${Date.now()}`, ticket_id: id, body, at: now };
    const ticket = mockTickets.find((item) => item.id === id);
    if (ticket) {
      ticket.thread = [...(ticket.thread || []), { ...comment, author: "Ananya Rao", role: "distributor" }];
      ticket.updated_at = now;
      persistMockData.tickets();
    }
    return comment;
  }
  const { data } = await http.post(`/tickets/${id}/comments`, { body });
  return data;
}

const STATUS_LABEL = { open: "Open", in_progress: "In progress", resolved: "Resolved" };

/** PATCH /tickets/{id} -> updated ticket (status, assignment, priority) */
export async function updateTicket(id, patch) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const ticket = mockTickets.find((item) => item.id === id);
    if (!ticket) throw new Error("Ticket not found");
    const now = new Date().toISOString();

    if (patch.status && patch.status !== ticket.status) {
      ticket.timeline = [
        ...(ticket.timeline || []),
        {
          status: patch.status,
          at: now,
          note: patch.note || `Moved to ${STATUS_LABEL[patch.status] || patch.status} by support.`,
        },
      ];
      ticket.status = patch.status;
    }
    if (patch.assigned_to !== undefined) ticket.assigned_to = patch.assigned_to || null;
    if (patch.priority) ticket.priority = patch.priority;
    ticket.updated_at = now;
    persistMockData.tickets();

    return { ...ticket, timeline: [...(ticket.timeline || [])], thread: [...(ticket.thread || [])] };
  }
  const { data } = await http.patch(`/tickets/${id}`, patch);
  return data;
}

/** POST /tickets/{id}/replies -> updated ticket with the new support message */
export async function addSupportReply(id, body, author = "Biorad support") {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const ticket = mockTickets.find((item) => item.id === id);
    if (!ticket) throw new Error("Ticket not found");
    const now = new Date().toISOString();
    ticket.thread = [...(ticket.thread || []), { id: `msg_${Date.now()}`, author, role: "support", body, at: now }];
    ticket.updated_at = now;
    persistMockData.tickets();
    return { ...ticket, timeline: [...(ticket.timeline || [])], thread: [...ticket.thread] };
  }
  const { data } = await http.post(`/tickets/${id}/replies`, { body, author });
  return data;
}