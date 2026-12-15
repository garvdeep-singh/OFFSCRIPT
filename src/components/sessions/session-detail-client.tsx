"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, Check, Clock, MapPin, ShieldAlert, Users, X } from "lucide-react";
import type { CampusMetadata } from "@/lib/data/repo-types";
import type { StudySession } from "@/lib/domain/types";
import { formatStudyStyleLabel } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { SessionFormClient } from "./session-form-client";

export function SessionDetailClient({
  initialSession,
  viewerId,
  metadata,
}: {
  initialSession: StudySession;
  viewerId: string;
  metadata: CampusMetadata;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [session, setSession] = React.useState(initialSession);
  const [busy, setBusy] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [confirmCancel, setConfirmCancel] = React.useState(false);

  const isHost = session.hostId === viewerId;
  const seatsLeft = Math.max(0, session.maxParticipants - session.confirmedCount);

  async function reload() {
    const res = await fetch(`/api/sessions/${session.id}`);
    if (res.ok) {
      const data = await res.json();
      setSession(data.session);
    }
  }

  async function handleJoin() {
    setBusy(true);
    const res = await fetch(`/api/sessions/${session.id}/join`, { method: "POST" });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      toast({ kind: "error", title: "Could not join", description: data.error });
      return;
    }
    toast({
      kind: "success",
      title:
        data.status === "pending"
          ? "Join request sent to host"
          : "Seat confirmed!",
    });
    await reload();
  }

  async function handleLeave() {
    setBusy(true);
    const res = await fetch(`/api/sessions/${session.id}/leave`, { method: "POST" });
    setBusy(false);
    if (res.ok) {
      toast({ kind: "info", title: "You left this study session" });
      await reload();
    }
  }

  async function handleParticipantAction(
    targetUserId: string,
    action: "approve" | "decline" | "remove"
  ) {
    const res = await fetch(`/api/sessions/${session.id}/participants`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: targetUserId, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ kind: "error", title: "Action failed", description: data.error });
      return;
    }
    toast({ kind: "success", title: `Participant ${action}d` });
    await reload();
  }

  async function handleCancelSession() {
    setBusy(true);
    const res = await fetch(`/api/sessions/${session.id}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) {
      toast({ kind: "info", title: "Study session cancelled" });
      router.push("/study-sessions");
      router.refresh();
    }
  }

  if (editing) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
          ← Back to session details
        </Button>
        <SessionFormClient
          metadata={metadata}
          existingSession={session}
          onSuccess={async () => {
            setEditing(false);
            await reload();
          }}
        />
      </div>
    );
  }

  const confirmedParticipants = (session.participants ?? []).filter(
    (p) => p.status === "confirmed"
  );
  const pendingParticipants = (session.participants ?? []).filter(
    (p) => p.status === "pending"
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <Link
          href="/study-sessions"
          className="text-sm font-medium text-[#737C7D] hover:text-[#17252C]"
        >
          ← Back to Study Sessions
        </Link>
        {isHost && session.status === "upcoming" && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              Edit session
            </Button>
            <Button variant="danger" size="sm" onClick={() => setConfirmCancel(true)}>
              Cancel session
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap gap-2 mb-2">
            <Badge variant="lavender">
              {formatStudyStyleLabel(session.sessionType)}
            </Badge>
            {session.subjectTag && <Badge variant="sage">{session.subjectTag}</Badge>}
            <Badge variant={session.status === "cancelled" ? "warning" : "outline"}>
              {session.status}
            </Badge>
            {session.approvalRequired && (
              <Badge variant="outline">Host approval required</Badge>
            )}
          </div>
          <CardTitle className="text-2xl sm:text-3xl">{session.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-sm sm:text-base leading-relaxed text-[#263238]">
            {session.description}
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 rounded-2xl bg-[#F5F3EE] p-4 text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#737C7D]" />
              <span>{session.sessionDate}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#737C7D]" />
              <span>
                {session.startTime} ({session.durationMinutes} min)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#737C7D]" />
              <span>{session.locationName}</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#737C7D]" />
              <span>
                {session.confirmedCount}/{session.maxParticipants} confirmed ({seatsLeft} left)
              </span>
            </div>
          </div>

          {/* Join / Leave CTA */}
          {!isHost && session.status === "upcoming" && (
            <div className="flex flex-wrap items-center gap-3">
              {session.viewerStatus === "confirmed" ? (
                <Button variant="outline" loading={busy} onClick={handleLeave}>
                  Leave session
                </Button>
              ) : session.viewerStatus === "pending" ? (
                <div className="flex items-center gap-3">
                  <Badge variant="lavender">Join request pending host approval</Badge>
                  <Button variant="ghost" size="sm" loading={busy} onClick={handleLeave}>
                    Withdraw request
                  </Button>
                </div>
              ) : seatsLeft > 0 ? (
                <Button size="lg" loading={busy} onClick={handleJoin}>
                  {session.approvalRequired ? "Request to join session" : "Join study session"}
                </Button>
              ) : (
                <Button disabled>Session at full capacity</Button>
              )}
            </div>
          )}

          {/* Safety note */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#E3DFD6] bg-[#FAF9F6] p-4 text-xs text-[#737C7D]">
            <ShieldAlert className="h-4 w-4 text-[#17252C] shrink-0 mt-0.5" />
            <p>
              Campus meetup safety: Meet inside public spaces, respect everyone&apos;s
              study style, and you can leave any session whenever you wish.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Pending Requests (Host Only) */}
      {isHost && pendingParticipants.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending join requests ({pendingParticipants.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingParticipants.map((p) => (
              <div
                key={p.userId}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E3DFD6] p-3"
              >
                <Link href={`/profile/${p.userId}`} className="flex items-center gap-3">
                  <Avatar src={p.profile.avatarUrl} name={p.profile.fullName} size="sm" />
                  <div>
                    <p className="text-sm font-medium text-[#17252C]">
                      {p.profile.fullName}
                    </p>
                    <p className="text-xs text-[#737C7D]">
                      {p.profile.branchCode} · {p.profile.academicYearLabel}
                    </p>
                  </div>
                </Link>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleParticipantAction(p.userId, "decline")}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleParticipantAction(p.userId, "approve")}
                  >
                    <Check className="h-3.5 w-3.5 mr-1" />
                    Approve
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Confirmed Participants */}
      <Card>
        <CardHeader>
          <CardTitle>Confirmed participants ({confirmedParticipants.length})</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {confirmedParticipants.map((p) => (
            <div
              key={p.userId}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E3DFD6] p-3"
            >
              <Link href={`/profile/${p.userId}`} className="flex items-center gap-3">
                <Avatar src={p.profile.avatarUrl} name={p.profile.fullName} size="sm" />
                <div>
                  <p className="text-sm font-medium text-[#17252C]">
                    {p.profile.fullName}{" "}
                    {p.userId === session.hostId && (
                      <span className="text-[11px] text-[#737C7D]">(Host)</span>
                    )}
                  </p>
                  <p className="text-xs text-[#737C7D]">
                    {p.profile.branchCode} · {p.profile.academicYearLabel}
                  </p>
                </div>
              </Link>
              {isHost && p.userId !== session.hostId && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleParticipantAction(p.userId, "remove")}
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="Cancel this study session?"
        description="Confirmed participants will be notified immediately."
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirmCancel(false)}>
            Keep session
          </Button>
          <Button variant="danger" loading={busy} onClick={handleCancelSession}>
            Yes, cancel session
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
