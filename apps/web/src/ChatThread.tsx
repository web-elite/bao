import {
  AssistantRuntimeProvider,
  ThreadPrimitive,
  useExternalStoreRuntime,
} from "@assistant-ui/react";
import { ArrowDown } from "lucide-react";
import { useMemo, type ReactNode, type RefObject } from "react";
import type { Turn } from "./api";

type Line = { id: string; role: "user" | "assistant"; content: string };
function convertMessage(line: Line) {
  return line;
}
export default function ChatThread({
  rows,
  running,
  cancel,
  submit,
  children,
  scrollRef,
  following,
  label,
}: {
  following: RefObject<boolean>;
  rows: Turn[];
  running: boolean;
  cancel: () => void;
  submit: (value: string) => Promise<void>;
  children: ReactNode;
  scrollRef: RefObject<HTMLDivElement | null>;
  label: string;
}) {
  const messages = useMemo(
    () =>
      rows.flatMap<Line>((m) => [
        { id: m.id + "-user", role: "user", content: m.prompt },
        { id: m.id + "-reply", role: "assistant", content: m.answer || "" },
      ]),
    [rows],
  );
  const runtime = useExternalStoreRuntime<Line>({
    messages,
    isRunning: running,
    convertMessage,
    onCancel: async () => cancel(),
    onNew: async (message) => {
      const text = message.content
        .map((part) => (part.type === "text" ? part.text : ""))
        .join("")
        .trim();
      if (text) await submit(text);
    },
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root className="bao-thread">
        <ThreadPrimitive.Viewport
          ref={scrollRef}
          className={
            "chat-area " + (rows.length ? "chat-active" : "chat-empty")
          }
          autoScroll={false}
          onScroll={(e) => {
            const el = e.currentTarget;
            following.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          }}
        >
          {children}
        </ThreadPrimitive.Viewport>
        {!!rows.length && (
          <ThreadPrimitive.ScrollToBottom
            aria-label={label}
            className="latest-turn"
          >
            <ArrowDown size={18} />
          </ThreadPrimitive.ScrollToBottom>
        )}
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}
