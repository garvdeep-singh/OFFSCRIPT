"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Flag, MessageSquare, UserPlus } from "lucide-react";
import { REPORT_CATEGORY_OPTIONS } from "@/lib/domain/validation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function PeerProfileActions({
  targetUserId,
  targetName,
  connectionStatus,
  pendingRequestId,
  conversationId,
}: {
  targetUserId: string;
  targetName: string;
  connectionStatus: "none" | "outgoing_pending" | "incoming_pending" | "connected";
  pendingRequestId?: string;
  conversationId?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [status, setStatus] = React.useState(connectionStatus);
  const [connectOpen, setConnectOpen] = React.useState(false);
  const [introNote, setIntroNote] = React.useState("");
  const [blockOpen, setBlockOpen] = React.useState(false);
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reportCategory, setReportCategory] = React.useState("harassment");
  const [reportDesc, setReportDesc] = React.useState("");

  async function sendRequest() {
    const res = await fetch("/api/connections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receiverId: targetUserId, introNote }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ kind: "error", title: "Could not connect", description: data.error });
      return;
    }
    setStatus("outgoing_pending");
    setConnectOpen(false);
    toast({ kind: "success", title: "Connection request sent" });
  }

  async function acceptIncoming() {
    if (!pendingRequestId) return;
    const res = await fetch(`/api/connections/requests/${pendingRequestId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "accepted" }),
    });
    if (res.ok) {
      toast({ kind: "success", title: "Connection accepted" });
      router.refresh();
    }
  }

  async function handleBlock() {
    const res = await fetch("/api/safety/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blockedId: targetUserId }),
    });
    if (res.ok) {
      toast({ kind: "info", title: `Blocked ${targetName}` });
      router.push("/discover");
      router.refresh();
    }
  }

  async function handleReport(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/safety/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportedUserId: targetUserId,
        category: reportCategory,
        description: reportDesc,
        contextType: "profile",
        contextId: targetUserId,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ kind: "error", title: "Report error", description: data.error });
      return;
    }
    toast({ kind: "success", title: "Report submitted" });
    setReportOpen(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {status === "connected" && conversationId ? (
        <Link href={`/messages/${conversationId}`}>
          <Button className="gap-1.5">
            <MessageSquare className="h-4 w-4" />
            Message
          </Button>
        </Link>
      ) : status === "outgoing_pending" ? (
        <Button variant="secondary" disabled>
          Request pending
        </Button>
      ) : status === "incoming_pending" ? (
        <Button onClick={acceptIncoming}>Accept connection request</Button>
      ) : (
        <Button onClick={() => setConnectOpen(true)} className="gap-1.5">
          <UserPlus className="h-4 w-4" />
          Connect
        </Button>
      )}

      <Button variant="outline" size="sm" onClick={() => setReportOpen(true)}>
        <Flag className="h-3.5 w-3.5 mr-1" />
        Report
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setBlockOpen(true)}>
        <Ban className="h-3.5 w-3.5 mr-1 text-[#B84A39]" />
        Block
      </Button>

      <Dialog
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        title={`Connect with ${targetName}`}
      >
        <div className="space-y-4">
          <Textarea
            value={introNote}
            onChange={(e) => setIntroNote(e.target.value)}
            placeholder="Optional intro note..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConnectOpen(false)}>
              Cancel
            </Button>
            <Button onClick={sendRequest}>Send request</Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={blockOpen}
        onClose={() => setBlockOpen(false)}
        title={`Block ${targetName}?`}
        description="You will no longer see each other in discovery, sessions, or messages."
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setBlockOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleBlock}>
            Confirm block
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={`Report ${targetName}`}
      >
        <form onSubmit={handleReport} className="space-y-4">
          <div>
            <Label>Category</Label>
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
            <Label>Description</Label>
            <Textarea
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              required
              placeholder="Explain what happened..."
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
