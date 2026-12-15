"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Flag, Send } from "lucide-react";
import type { ChatMessage, ConversationSummary } from "@/lib/domain/types";
import { REPORT_CATEGORY_OPTIONS } from "@/lib/domain/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn, formatRelativeTime } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function ChatThreadClient({
  initialConversation,
  initialMessages,
  viewerId,
  enableSupabaseRealtime,
}: {
  initialConversation: ConversationSummary;
  initialMessages: ChatMessage[];
  viewerId: string;
  enableSupabaseRealtime: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [messages, setMessages] = React.useState(initialMessages);
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const bottomRef = React.useRef<HTMLDivElement | null>(null);

  // Safety dialogs
  const [reportOpen, setReportOpen] = React.useState(false);
  const [blockOpen, setBlockOpen] = React.useState(false);
  const [reportCategory, setReportCategory] = React.useState("harassment");
  const [reportDesc, setReportDesc] = React.useState("");

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Realtime subscription via Supabase or fallback sync
  React.useEffect(() => {
    if (enableSupabaseRealtime) {
      try {
        const supabase = createSupabaseBrowserClient();
        const channel = supabase
          .channel(`conv:${initialConversation.id}`)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "messages",
              filter: `conversation_id=eq.${initialConversation.id}`,
            },
            (payload) => {
              const row = payload.new as {
                id: string;
                conversation_id: string;
                sender_id: string;
                body: string;
                created_at: string;
              };
              setMessages((prev) =>
                prev.some((m) => m.id === row.id)
                  ? prev
                  : [
                      ...prev,
                      {
                        id: row.id,
                        conversationId: row.conversation_id,
                        senderId: row.sender_id,
                        body: row.body,
                        createdAt: row.created_at,
                        editedAt: null,
                        deletedAt: null,
                      },
                    ]
              );
            }
          )
          .subscribe();

        return () => {
          supabase.removeChannel(channel);
        };
      } catch {
        // Ignore if realtime not configured
      }
    }

    const timer = setInterval(async () => {
      const res = await fetch(`/api/messages/${initialConversation.id}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [initialConversation.id, enableSupabaseRealtime]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setSending(true);
    const res = await fetch(`/api/messages/${initialConversation.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: trimmed }),
    });
    const data = await res.json();
    setSending(false);
    if (!res.ok) {
      toast({ kind: "error", title: "Message failed", description: data.error });
      return;
    }
    setDraft("");
    setMessages((prev) =>
      prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
    );
  }

  async function handleBlock() {
    const res = await fetch("/api/safety/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        blockedId: initialConversation.peer.id,
        reason: "Blocked from conversation",
      }),
    });
    if (res.ok) {
      toast({ kind: "info", title: "User blocked" });
      router.push("/messages");
      router.refresh();
    }
  }

  async function handleReport(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/safety/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportedUserId: initialConversation.peer.id,
        category: reportCategory,
        description: reportDesc,
        contextType: "conversation",
        contextId: initialConversation.id,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ kind: "error", title: "Report failed", description: data.error });
      return;
    }
    toast({ kind: "success", title: "Report submitted to campus moderators" });
    setReportOpen(false);
    setReportDesc("");
  }

  const peer = initialConversation.peer;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/messages"
          className="text-sm font-medium text-[#737C7D] hover:text-[#17252C]"
        >
          ← All conversations
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}>
            <Flag className="h-3.5 w-3.5 mr-1" />
            Report
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setBlockOpen(true)}>
            <Ban className="h-3.5 w-3.5 mr-1 text-[#B84A39]" />
            Block
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden flex flex-col h-[70vh] min-h-[460px]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E3DFD6] bg-[#FAF9F6] px-5 py-3.5">
          <Link href={`/profile/${peer.id}`} className="flex items-center gap-3">
            <Avatar src={peer.avatarUrl} name={peer.fullName} size="md" />
            <div>
              <p className="font-display text-base font-semibold text-[#17252C] hover:underline">
                {peer.fullName}
              </p>
              <p className="text-xs text-[#737C7D]">
                {peer.branchCode ?? "NITJ"} · {peer.academicYearLabel}
              </p>
            </div>
          </Link>
        </div>

        {/* Thread */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-3 bg-[#FBF9F5]">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6">
              <p className="font-display text-base font-semibold text-[#17252C]">
                Start the conversation
              </p>
              <p className="mt-1 text-xs text-[#737C7D] max-w-sm">
                Say hello or suggest a public study spot like the Central
                Library or Reading Room.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const mine = m.senderId === viewerId;
              return (
                <div
                  key={m.id}
                  className={cn("flex", mine ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                      mine
                        ? "bg-[#17252C] text-[#F5F3EE] rounded-br-sm"
                        : "bg-white border border-[#E3DFD6] text-[#263238] rounded-bl-sm"
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    <p
                      className={cn(
                        "mt-1 text-[10px]",
                        mine ? "text-[#A8B9A8]" : "text-[#737C7D]"
                      )}
                    >
                      {formatRelativeTime(m.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="border-t border-[#E3DFD6] bg-white p-3.5 flex items-center gap-2.5"
        >
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a message..."
            maxLength={2000}
            aria-label="Message input"
          />
          <Button type="submit" loading={sending} disabled={!draft.trim()}>
            <Send className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">Send</span>
          </Button>
        </form>
      </Card>

      <Dialog
        open={blockOpen}
        onClose={() => setBlockOpen(false)}
        title={`Block ${peer.fullName}?`}
        description="Blocking hides you from each other across discovery and sessions, and stops all messages."
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setBlockOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleBlock}>
            Block user
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={`Report ${peer.fullName}`}
        description="Reports are reviewed confidentially by campus moderators."
      >
        <form onSubmit={handleReport} className="space-y-4">
          <div>
            <Label>Reason</Label>
            <Select
              value={reportCategory}
              onChange={(e) => setReportCategory(e.target.value)}
            >
              {REPORT_CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Details</Label>
            <Textarea
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              placeholder="Describe what happened..."
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger">
              Submit report
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
