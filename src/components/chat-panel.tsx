"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Database, Send } from "lucide-react";
import { formatDate, isISODate, isMonthKey, monthLabel, parseISODate } from "@/lib/dates";
import { formatMoney, toMinor } from "@/lib/money";
import { buttonClass, cn, inputClass } from "./ui";

type ToolCall = { name: string; input: Record<string, unknown> };
type Message = { role: "user" | "assistant"; content: string; toolCalls?: ToolCall[]; notice?: string; error?: boolean };

function describeTool(call: ToolCall, currency: string): string {
  const i = call.input ?? {};
  const day = (v: unknown) => (typeof v === "string" && isISODate(v) ? formatDate(parseISODate(v), "long") : String(v));
  const month = (v: unknown) => (typeof v === "string" && isMonthKey(v) ? monthLabel(v) : String(v));
  const range = i.start_date && i.end_date ? ` from ${day(i.start_date)} to ${day(i.end_date)}` : "";
  const cat = typeof i.category === "string" ? ` (${i.category})` : "";
  switch (call.name) {
    case "get_spending":
      return `Totaled spending${range}${cat}`;
    case "list_transactions":
      return `Looked up transactions${range}${cat}`;
    case "get_budget_status":
      return `Checked budgets${i.month ? ` for ${month(i.month)}` : ""}`;
    case "get_goals":
      return "Checked savings goals";
    case "check_affordability":
      return `Ran an affordability check for ${typeof i.amount === "number" ? formatMoney(toMinor(i.amount), currency) : i.amount}${cat}`;
    case "compare_months":
      return `Compared ${month(i.month)}${i.compare_to ? ` with ${month(i.compare_to)}` : " with the month before"}`;
    default:
      return call.name;
  }
}

/** Renders the coach's plain-text reply: paragraphs, "- " bullets and **bold**. No HTML injection. */
function RichText({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="list-disc space-y-1 pl-5">
          {list.map((l, i) => (
            <li key={i}>{inline(l)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const bullet = line.match(/^(?:[-*•]|\d+\.)\s+(.*)$/);
    if (bullet) list.push(bullet[1]);
    else {
      flush();
      if (line) blocks.push(<p key={`p-${blocks.length}`}>{inline(line.replace(/^#+\s*/, ""))}</p>);
    }
  }
  flush();
  return <div className="space-y-2">{blocks}</div>;
}

function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

export function ChatPanel({
  suggestions,
  mode,
  currency,
}: {
  suggestions: string[];
  mode: "ai" | "basic";
  currency: string;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const next: Message[] = [...messages, { role: "user", content: question }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.filter((m) => !m.error).map(({ role, content }) => ({ role, content })),
        }),
      });
      const data = await res.json().catch(() => ({ error: "Unexpected response from the server." }));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setMessages([...next, { role: "assistant", content: data.reply, toolCalls: data.toolCalls, notice: data.notice }]);
    } catch (e) {
      setMessages([...next, { role: "assistant", content: (e as Error).message, error: true }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[62vh] flex-col overflow-hidden rounded-[20px] border border-line bg-surface shadow-card">
      <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite">
        {messages.length === 0 && (
          <div className="py-6 text-center">
            <Bot className="mx-auto size-10 text-accent-text" aria-hidden />
            <p className="t-title mt-4 text-ink">Ask about your money</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-2">
              {mode === "ai"
                ? "The coach looks up your real numbers before it answers."
                : "Free mode: I answer common questions about spending, budgets, goals and what you can afford, straight from your data."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-full border border-line px-3 py-1.5 text-sm text-ink-2 hover:border-accent hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) =>
          m.role === "user" ? (
            <div key={idx} className="flex justify-end">
              <p className="max-w-[85%] rounded-2xl rounded-br-md bg-button px-4 py-2.5 text-[15px] text-button-ink">{m.content}</p>
            </div>
          ) : (
            <div key={idx} className="flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft" aria-hidden>
                <Bot className="size-4 text-accent-text" />
              </span>
              <div className="min-w-0 max-w-[85%]">
                {m.notice && <p className="mb-1.5 text-xs text-warning-text">{m.notice}</p>}
                {m.toolCalls && m.toolCalls.length > 0 && (
                  <ul className="mb-1.5 space-y-0.5">
                    {m.toolCalls.map((t, i) => (
                      <li key={i} className="flex items-center gap-1.5 text-xs text-muted">
                        <Database className="size-3" aria-hidden /> {describeTool(t, currency)}
                      </li>
                    ))}
                  </ul>
                )}
                <div
                  className={cn(
                    "rounded-2xl rounded-tl-md px-4 py-2.5 text-sm leading-relaxed",
                    m.error ? "bg-critical-soft text-critical-text" : "bg-surface-2 text-ink",
                  )}
                >
                  <RichText text={m.content} />
                </div>
              </div>
            </div>
          ),
        )}

        {busy && (
          <div className="flex items-center gap-3 text-sm text-muted">
            <span className="flex size-8 items-center justify-center rounded-full bg-accent-soft" aria-hidden>
              <Bot className="size-4 animate-pulse text-accent-text" />
            </span>
            Checking your numbers…
          </div>
        )}
        <div ref={bottom} />
      </div>

      <form
        className="flex gap-2 border-t border-line bg-surface-2/40 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Can I afford a concert ticket this month?"
          aria-label="Your question"
          maxLength={1000}
          className={inputClass}
        />
        <button type="submit" disabled={busy || !input.trim()} className={buttonClass.primary} aria-label="Send">
          <Send className="size-4" />
        </button>
      </form>
    </div>
  );
}
