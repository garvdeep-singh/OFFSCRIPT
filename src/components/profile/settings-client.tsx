"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import type { UserBlock, UserPreferences } from "@/lib/domain/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function SettingsClient({
  initialPreferences,
  initialBlocks,
}: {
  initialPreferences: UserPreferences;
  initialBlocks: UserBlock[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [prefs, setPrefs] = React.useState(initialPreferences);
  const [blocks, setBlocks] = React.useState(initialBlocks);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteReason, setDeleteReason] = React.useState("");

  async function togglePref(key: keyof UserPreferences) {
    const nextVal = !prefs[key];
    setPrefs((prev) => ({ ...prev, [key]: nextVal }));
    const res = await fetch("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: nextVal }),
    });
    if (res.ok) {
      toast({ kind: "success", title: "Privacy preference saved" });
    }
  }

  async function handleUnblock(blockedId: string) {
    const res = await fetch("/api/safety/blocks", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blockedId }),
    });
    if (res.ok) {
      setBlocks((prev) => prev.filter((b) => b.blockedId !== blockedId));
      toast({ kind: "info", title: "User unblocked" });
    }
  }

  async function handleDeactivate() {
    const res = await fetch("/api/profile/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "deactivate" }),
    });
    if (res.ok) {
      toast({ kind: "info", title: "Account deactivated" });
      router.push("/");
      router.refresh();
    }
  }

  async function handleDeletionRequest() {
    const res = await fetch("/api/profile/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "request_deletion",
        reason: deleteReason,
      }),
    });
    if (res.ok) {
      toast({
        kind: "info",
        title: "Account deletion requested",
        description: "Your profile has been hidden immediately.",
      });
      router.push("/");
      router.refresh();
    }
  }

  const toggleRows: Array<{
    key: keyof UserPreferences;
    title: string;
    desc: string;
  }> = [
    {
      key: "discoverable",
      title: "Appear in campus discovery",
      desc: "Turn off to pause discovery while keeping existing matches and chats.",
    },
    {
      key: "studyRouletteOptIn",
      title: "Opt into Study Roulette",
      desc: "Allow compatible students looking for a study session to see you in Study Roulette.",
    },
    {
      key: "showAvailability",
      title: "Show availability note",
      desc: "Let other verified NITJ students see your study timings and availability.",
    },
    {
      key: "showMusicMovies",
      title: "Show music & movie tastes",
      desc: "Display your favourite music and movies on your profile card.",
    },
    {
      key: "showInstagram",
      title: "Share Instagram username",
      desc: "Hidden by default. Only enable if you want verified peers to see your handle.",
    },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#17252C]">
          Settings, Privacy &amp; Safety
        </h1>
        <p className="mt-1 text-sm text-[#737C7D]">
          Control who discovers you, manage blocked accounts, and review safety guidance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Discovery &amp; profile visibility</CardTitle>
          <CardDescription>
            Your @nitj.ac.in email address is never shown publicly to other students.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-[#F0EDE5]">
          {toggleRows.map((row) => (
            <div
              key={row.key}
              className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
            >
              <div>
                <p className="text-sm font-medium text-[#17252C]">{row.title}</p>
                <p className="text-xs text-[#737C7D] mt-0.5">{row.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(prefs[row.key])}
                onClick={() => togglePref(row.key)}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                  prefs[row.key] ? "bg-[#17252C]" : "bg-[#D5D0C5]"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                    prefs[row.key] ? "translate-x-5.5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card id="safety">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#496A49]" />
            Offline meeting safety reminders
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-[#263238] space-y-2">
          <p>• Prefer public campus spaces such as the Central Library or Reading Room.</p>
          <p>• Respect personal boundaries and never share sensitive personal details early.</p>
          <p>• You can leave any study session, remove a match, block, or report anytime.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Blocked accounts ({blocks.length})</CardTitle>
          <CardDescription>
            Blocked students cannot discover you, message you, or view your sessions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {blocks.length === 0 ? (
            <p className="text-sm text-[#737C7D]">You have not blocked anyone.</p>
          ) : (
            <div className="space-y-2.5">
              {blocks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl border border-[#E3DFD6] px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-[#17252C]">
                      {b.blockedProfile?.fullName ?? b.blockedId}
                    </p>
                    <p className="text-xs text-[#737C7D]">
                      {b.blockedProfile?.branchCode ?? "NITJ"}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleUnblock(b.blockedId)}
                  >
                    Unblock
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account deactivation &amp; deletion</CardTitle>
          <CardDescription>
            Deactivation pauses your account until you sign back in. Deletion
            removes you from discovery immediately and queues permanent erasure.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={handleDeactivate}>
            Deactivate account
          </Button>
          <Button variant="danger" onClick={() => setDeleteDialogOpen(true)}>
            Request account deletion
          </Button>
        </CardContent>
      </Card>

      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        title="Request permanent account deletion?"
        description="Your profile will be hidden immediately and scheduled for removal."
      >
        <div className="space-y-4">
          <Textarea
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder="Optional feedback on why you are leaving..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDeletionRequest}>
              Confirm deletion request
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
