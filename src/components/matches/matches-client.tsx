"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, HeartHandshake, MessageSquare, Trash2, X } from "lucide-react";
import type { Connection, ConnectionRequest } from "@/lib/domain/types";
import { formatRelativeTime, cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";

interface MatchesClientProps {
  initialIncoming: ConnectionRequest[];
  initialOutgoing: ConnectionRequest[];
  initialAccepted: Connection[];
  initialHistory: ConnectionRequest[];
}

export function MatchesClient({
  initialIncoming,
  initialOutgoing,
  initialAccepted,
  initialHistory,
}: MatchesClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = React.useState<"incoming" | "accepted" | "outgoing" | "history">(
    initialIncoming.length > 0 ? "incoming" : "accepted"
  );
  const [incoming, setIncoming] = React.useState(initialIncoming);
  const [outgoing, setOutgoing] = React.useState(initialOutgoing);
  const [accepted, setAccepted] = React.useState(initialAccepted);
  const [history, setHistory] = React.useState(initialHistory);
  const [removeTarget, setRemoveTarget] = React.useState<Connection | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/connections");
    if (res.ok) {
      const data = await res.json();
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
      setAccepted(data.accepted);
      setHistory(data.history);
    }
  }

  async function handleRequestAction(
    requestId: string,
    action: "accepted" | "declined" | "cancelled"
  ) {
    setBusyId(requestId);
    const res = await fetch(`/api/connections/requests/${requestId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    setBusyId(null);

    if (!res.ok) {
      toast({ kind: "error", title: "Action failed", description: data.error });
      return;
    }

    toast({
      kind: "success",
      title:
        action === "accepted"
          ? "Mutual match created"
          : action === "declined"
            ? "Request declined"
            : "Request cancelled",
    });

    await refresh();
    if (action === "accepted" && data.conversationId) {
      setTab("accepted");
      router.refresh();
    }
  }

  async function handleRemoveConnection() {
    if (!removeTarget) return;
    const res = await fetch(`/api/connections/${removeTarget.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ kind: "info", title: "Connection removed" });
      setRemoveTarget(null);
      await refresh();
    }
  }

  const tabs = [
    { id: "incoming" as const, label: "Incoming", count: incoming.length },
    { id: "accepted" as const, label: "Matches", count: accepted.length },
    { id: "outgoing" as const, label: "Outgoing", count: outgoing.length },
    { id: "history" as const, label: "Declined / Cancelled", count: history.length },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#17252C]">
          Matches &amp; Requests
        </h1>
        <p className="mt-1 text-sm text-[#737C7D]">
          Every connection is mutual. Messages unlock only after both students say yes.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors cursor-pointer",
              tab === t.id
                ? "bg-[#17252C] text-[#F5F3EE]"
                : "bg-white border border-[#E3DFD6] text-[#263238] hover:bg-[#FAF9F6]"
            )}
          >
            <span>{t.label}</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[11px]",
                tab === t.id ? "bg-white/20 text-white" : "bg-[#F0EDE5] text-[#737C7D]"
              )}
            >
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "incoming" && (
        incoming.length === 0 ? (
          <EmptyState
            icon={<HeartHandshake className="h-6 w-6" />}
            title="No incoming requests right now"
            description="Good connections take time. Keep exploring students across NIT Jalandhar."
            action={
              <Link href="/discover">
                <Button variant="outline">Explore Discover</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {incoming.map((req) => (
              <Card key={req.id}>
                <CardContent className="pt-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/profile/${req.senderId}`} className="flex items-center gap-3">
                      <Avatar
                        src={req.sender?.avatarUrl}
                        name={req.sender?.fullName ?? "Student"}
                        size="md"
                      />
                      <div>
                        <p className="font-display text-base font-semibold text-[#17252C] hover:underline">
                          {req.sender?.fullName}
                        </p>
                        <p className="text-xs text-[#737C7D]">
                          {req.sender?.branchCode ?? "NITJ"} · {req.sender?.academicYearLabel}
                        </p>
                      </div>
                    </Link>
                    <span className="text-xs text-[#737C7D]">
                      {formatRelativeTime(req.createdAt)}
                    </span>
                  </div>
                  {req.introNote && (
                    <p className="rounded-xl bg-[#F5F3EE] p-3 text-sm text-[#263238]">
                      &ldquo;{req.introNote}&rdquo;
                    </p>
                  )}
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1.5"
                      loading={busyId === req.id}
                      onClick={() => handleRequestAction(req.id, "declined")}
                    >
                      <X className="h-4 w-4" />
                      Decline
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1 gap-1.5"
                      loading={busyId === req.id}
                      onClick={() => handleRequestAction(req.id, "accepted")}
                    >
                      <Check className="h-4 w-4" />
                      Accept
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      {tab === "accepted" && (
        accepted.length === 0 ? (
          <EmptyState
            icon={<HeartHandshake className="h-6 w-6" />}
            title="Good connections take time. Keep exploring."
            description="Once you accept a connection request or someone accepts yours, you can message each other here."
            action={
              <Link href="/discover">
                <Button>Discover students</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {accepted.map((conn) => (
              <Card key={conn.id}>
                <CardContent className="pt-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/profile/${conn.peer?.id}`}
                      className="flex items-center gap-3"
                    >
                      <Avatar
                        src={conn.peer?.avatarUrl}
                        name={conn.peer?.fullName ?? "Match"}
                        size="md"
                      />
                      <div>
                        <p className="font-display text-base font-semibold text-[#17252C] hover:underline">
                          {conn.peer?.fullName}
                        </p>
                        <p className="text-xs text-[#737C7D]">
                          {conn.peer?.branchCode ?? "NITJ"} · {conn.peer?.academicYearLabel}
                        </p>
                      </div>
                    </Link>
                    <Badge variant="sage">Connected</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    {conn.conversationId && (
                      <Link href={`/messages/${conn.conversationId}`} className="flex-1">
                        <Button size="sm" className="w-full gap-1.5">
                          <MessageSquare className="h-3.5 w-3.5" />
                          Message
                        </Button>
                      </Link>
                    )}
                    <Link href={`/profile/${conn.peer?.id}`}>
                      <Button variant="outline" size="sm">
                        Profile
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Remove connection"
                      onClick={() => setRemoveTarget(conn)}
                    >
                      <Trash2 className="h-4 w-4 text-[#B84A39]" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      {tab === "outgoing" && (
        outgoing.length === 0 ? (
          <EmptyState
            title="No outgoing pending requests"
            description="Requests you send to other students appear here until they respond."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {outgoing.map((req) => (
              <Card key={req.id}>
                <CardContent className="pt-6 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Avatar
                      src={req.receiver?.avatarUrl}
                      name={req.receiver?.fullName ?? "Student"}
                      size="md"
                    />
                    <div>
                      <p className="font-display text-sm font-semibold text-[#17252C]">
                        {req.receiver?.fullName}
                      </p>
                      <p className="text-xs text-[#737C7D]">
                        Sent {formatRelativeTime(req.createdAt)}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={busyId === req.id}
                    onClick={() => handleRequestAction(req.id, "cancelled")}
                  >
                    Cancel request
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      {tab === "history" && (
        history.length === 0 ? (
          <EmptyState
            title="No declined or cancelled requests"
            description="Past resolved requests will appear here."
          />
        ) : (
          <div className="space-y-3">
            {history.map((req) => (
              <Card key={req.id}>
                <CardContent className="py-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-[#17252C]">
                      {req.sender?.fullName} → {req.receiver?.fullName}
                    </p>
                    <p className="text-xs text-[#737C7D]">
                      {formatRelativeTime(req.updatedAt)}
                    </p>
                  </div>
                  <Badge variant="outline">{req.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      <Dialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title="Remove connection?"
        description={`Removing ${removeTarget?.peer?.fullName ?? "this student"} will revoke private messaging between you two.`}
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setRemoveTarget(null)}>
            Keep connection
          </Button>
          <Button variant="danger" onClick={handleRemoveConnection}>
            Remove connection
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
