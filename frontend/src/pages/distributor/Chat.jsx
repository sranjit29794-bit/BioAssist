import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Menu, PanelRight } from "lucide-react";
import Button from "@/components/kit/Button";
import ErrorState from "@/components/kit/ErrorState";
import toast from "@/components/kit/toast";
import ChatEmptyState from "@/components/distributor/chat/ChatEmptyState";
import Composer from "@/components/distributor/chat/Composer";
import ConversationList from "@/components/distributor/chat/ConversationList";
import MessageThread from "@/components/distributor/chat/MessageThread";
import SourcesPanel from "@/components/distributor/chat/SourcesPanel";
import { useAuth } from "@/context/AuthContext";
import { askQuestion, createConversation, listConversations, listMessages } from "@/api/chat";
import { unwrapError } from "@/api/client";
import { listProducts } from "@/api/products";
import { greeting } from "@/lib/format";
import { cn } from "@/lib/utils";

const uid = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const normalize = (message) => ({ ...message, status: "done", revealed: 9999, sources: message.sources || [] });

export default function Chat() {
  const { q, product_id: routeProductId } = useSearch({ from: "/_authed/app/chat" });
  const navigate = useNavigate();
  const { user } = useAuth();
  const firstName = user?.name?.split(" ")[0] || "there";

  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState(routeProductId || "");
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState("");
  const [loadingThread, setLoadingThread] = useState(false);
  const [pending, setPending] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [panel, setPanel] = useState({ sources: [], highlightId: null });
  const [listError, setListError] = useState(null);
  const [listKey, setListKey] = useState(0);

  const scrollRef = useRef(null);

  useEffect(() => {
    let active = true;
    setListError(null);
    listConversations()
      .then((result) => {
        if (active) setConversations(result.items);
      })
      .catch((error) => {
        if (active) setListError(error);
      });
    listProducts()
      .then((result) => {
        if (active) setProducts(result.items || []);
      })
      .catch(() => {
        if (active) setProducts([]);
      });
    return () => {
      active = false;
    };
  }, [listKey]);

  useEffect(() => {
    if (routeProductId) setSelectedProductId(routeProductId);
  }, [routeProductId]);

  const latestSources = useMemo(() => {
    const last = [...messages].reverse().find((message) => message.role === "assistant" && message.sources?.length);
    return last?.sources ?? [];
  }, [messages]);

  const activeConversation = conversations.find((conversation) => conversation.id === activeId);
  const busy = pending || messages.some((message) => message.status === "thinking" || message.status === "streaming");

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const streaming = messages.find((message) => message.status === "streaming");
    if (!streaming) return undefined;
    const total = streaming.content.trim().split(/\s+/).length;
    if (streaming.revealed >= total) {
      setMessages((prev) =>
        prev.map((message) => (message.id === streaming.id ? { ...message, status: "done", revealed: total } : message))
      );
      return undefined;
    }
    const timer = setTimeout(() => {
      setMessages((prev) =>
        prev.map((message) =>
          message.id === streaming.id ? { ...message, revealed: Math.min(total, message.revealed + 3) } : message
        )
      );
    }, 22);
    return () => clearTimeout(timer);
  }, [messages]);

  const applyAnswer = (id, question, result) => {
    setMessages((prev) =>
      prev.map((message) =>
        message.id === id
          ? {
              ...message,
              status: result.abstained ? "done" : "streaming",
              content: result.answer,
              abstained: result.abstained,
              suggest_ticket: result.suggest_ticket,
              sources: result.sources || [],
              revealed: 0,
              question,
              created_at: result.created_at,
            }
          : message
      )
    );
    setPanel({ sources: result.sources || [], highlightId: null });
  };

  const send = async (raw) => {
    const text = raw.trim();
    if (!text || busy) return;
    setPending(true);
    setListOpen(false);

    let assistantId = null;
    try {
      let conversationId = activeId;
      if (!conversationId) {
        const conversation = await createConversation(text.slice(0, 52));
        setConversations((prev) => [conversation, ...prev]);
        setActiveId(conversation.id);
        conversationId = conversation.id;
      }

      assistantId = uid("a");
      setMessages((prev) => [
        ...prev,
        { id: uid("u"), role: "user", content: text, created_at: new Date().toISOString() },
        { id: assistantId, role: "assistant", status: "thinking", content: "", revealed: 0, sources: [] },
      ]);

      const result = await askQuestion({
        question: text,
        conversation_id: conversationId,
        product_id: selectedProductId || null,
      });
      applyAnswer(assistantId, text, result);
      setConversations((prev) =>
        prev.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                title: conversation.title === "New chat" ? text.slice(0, 52) : conversation.title,
                preview: result.answer.slice(0, 64),
                updated_at: new Date().toISOString(),
              }
            : conversation
        )
      );
    } catch (error) {
      if (assistantId) {
        setMessages((prev) => prev.filter((message) => message.id !== assistantId));
      }
      toast.error("Message not sent", unwrapError(error));
    } finally {
      setPending(false);
    }
  };

  const sendRef = useRef(null);
  sendRef.current = send;
  const handledQ = useRef(null);

  useEffect(() => {
    if (!q || handledQ.current === q) return;
    handledQ.current = q;
    sendRef.current?.(q);
    navigate({ to: "/app/chat", search: {}, replace: true });
  }, [q, navigate]);

  const selectConversation = async (id) => {
    setActiveId(id);
    setListOpen(false);
    setLoadingThread(true);
    try {
      const result = await listMessages(id);
      const items = result.items.map(normalize);
      setMessages(items);
      const last = [...items].reverse().find((message) => message.role === "assistant" && message.sources?.length);
      setPanel({ sources: last?.sources ?? [], highlightId: null });
    } catch (error) {
      setMessages([]);
      toast.error("Conversation unavailable", unwrapError(error));
    } finally {
      setLoadingThread(false);
    }
  };

  const newChat = async () => {
    try {
      const conversation = await createConversation("New chat");
      setConversations((prev) => [conversation, ...prev]);
      setActiveId(conversation.id);
      setMessages([]);
      setPanel({ sources: [], highlightId: null });
      setSourcesOpen(false);
      setListOpen(false);
    } catch (error) {
      toast.error("Couldn't start a chat", unwrapError(error));
    }
  };

  const feedback = (id, value) =>
    setMessages((prev) =>
      prev.map((message) =>
        message.id === id ? { ...message, feedback: message.feedback === value ? null : value } : message
      )
    );

  const copy = async (message) => {
    try {
      await navigator.clipboard.writeText(message.content);
      toast.success("Copied", "Answer copied to the clipboard.");
    } catch {
      toast.info("Copy unavailable", "Select the answer text and copy it manually.");
    }
  };

  const regenerate = async (id) => {
    const index = messages.findIndex((message) => message.id === id);
    const previousQuestion = [...messages.slice(0, index)].reverse().find((message) => message.role === "user")?.content;
    if (!previousQuestion || busy) return;
    setPending(true);
    setMessages((prev) =>
      prev.map((message) =>
        message.id === id
          ? { ...message, status: "thinking", content: "", revealed: 0, sources: [], abstained: false }
          : message
      )
    );
    try {
      const result = await askQuestion({
        question: previousQuestion,
        conversation_id: activeId,
        product_id: selectedProductId || null,
      });
      applyAnswer(id, previousQuestion, result);
    } catch (error) {
      setMessages((prev) => prev.filter((message) => message.id !== id));
      toast.error("Regenerate failed", unwrapError(error));
    } finally {
      setPending(false);
    }
  };

  const openSource = (message, source) => {
    setPanel({ sources: message.sources || [], highlightId: source.id });
    setSourcesOpen(true);
  };

  const filteredConversations = conversations.filter((conversation) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return `${conversation.title} ${conversation.preview}`.toLowerCase().includes(query);
  });

  return (
    <div className="relative flex h-[calc(100dvh-196px)] min-h-[460px] overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card">
      <ConversationList
        conversations={filteredConversations}
        activeId={activeId}
        onSelect={selectConversation}
        onNew={newChat}
        search={search}
        onSearch={setSearch}
        onClose={() => setListOpen(false)}
        className={cn(
          "absolute inset-y-0 left-0 z-30 w-[82%] max-w-[300px] shrink-0 border-r shadow-lift transition-transform duration-300 lg:static lg:z-auto lg:w-[258px] lg:max-w-none lg:translate-x-0 lg:shadow-none",
          listOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      />

      <div className="relative flex min-w-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-14 shrink-0 items-center gap-2 border-b border-slate-200/70 px-3 sm:px-4">
            <button
              type="button"
              onClick={() => setListOpen(true)}
              aria-label="Open conversations"
              className="flex size-8 items-center justify-center rounded-lg text-ink/50 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="size-4" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-[13.5px] font-semibold text-ink">
                {activeConversation?.title || "New conversation"}
              </p>
              <p className="truncate text-[10.5px] text-ink/40">
                {messages.length > 0
                  ? "Grounded answers with cited document passages"
                  : "Answers come only from approved Biorad Medisys documents"}
              </p>
            </div>
            <select
              value={selectedProductId}
              onChange={(event) => setSelectedProductId(event.target.value)}
              aria-label="Scope AI search to product"
              className="hidden h-9 max-w-[220px] rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] text-ink focus:border-aqua focus:outline-none focus:ring-2 focus:ring-aqua/15 sm:block"
            >
              <option value="">All products (auto-detect)</option>
              {products.map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.sku ? `${prod.sku} · ` : ""}{prod.name}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if (sourcesOpen) {
                  setSourcesOpen(false);
                } else {
                  setPanel({ sources: latestSources, highlightId: null });
                  setSourcesOpen(true);
                }
              }}
              className="shrink-0"
              aria-pressed={sourcesOpen}
            >
              <PanelRight className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sources</span>
              {latestSources.length > 0 && (
                <span className="rounded-full bg-brand/10 px-1.5 font-mono text-[10px] text-brand">
                  {latestSources.length}
                </span>
              )}
            </Button>
          </div>

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto bg-canvas/50 px-3 py-4 sm:px-5">
            {listError ? (
              <div className="mx-auto w-full max-w-3xl">
                <ErrorState
                  compact
                  message={unwrapError(listError)}
                  onRetry={() => setListKey((key) => key + 1)}
                />
              </div>
            ) : loadingThread ? (
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
                <div className="h-10 w-2/3 animate-pulse rounded-2xl bg-slate-200/60" />
                <div className="ml-auto h-16 w-1/2 animate-pulse rounded-2xl bg-slate-200/40" />
                <div className="h-24 w-3/4 animate-pulse rounded-2xl bg-slate-200/60" />
              </div>
            ) : messages.length === 0 ? (
              <ChatEmptyState firstName={firstName} greeting={greeting()} onAsk={send} />
            ) : (
              <MessageThread
                messages={messages}
                onSourceClick={openSource}
                onFeedback={feedback}
                onCopy={copy}
                onRegenerate={regenerate}
              />
            )}
          </div>

          <Composer onSend={send} disabled={busy} />
        </div>

        {sourcesOpen && (
          <SourcesPanel
            sources={panel.sources}
            highlightId={panel.highlightId}
            onClose={() => setSourcesOpen(false)}
            className="absolute inset-y-0 right-0 z-20 w-[min(340px,90%)] shrink-0 border-l shadow-lift xl:static xl:z-auto xl:w-[330px] xl:shadow-none"
          />
        )}
      </div>
    </div>
  );
}