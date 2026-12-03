import AssistantMessage from "./AssistantMessage";

function UserBubble({ message }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-signature-primary px-4 py-2.5 text-[13.5px] leading-relaxed text-white shadow-glow">
        <p className="whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  );
}

export default function MessageThread({ messages, onSourceClick, onFeedback, onCopy, onRegenerate }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      {messages.map((message) =>
        message.role === "user" ? (
          <UserBubble key={message.id} message={message} />
        ) : (
          <AssistantMessage
            key={message.id}
            message={message}
            onSourceClick={onSourceClick}
            onFeedback={onFeedback}
            onCopy={onCopy}
            onRegenerate={onRegenerate}
          />
        )
      )}
    </div>
  );
}