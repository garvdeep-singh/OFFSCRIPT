"use client";

import * as React from "react";
import { Search } from "lucide-react";
import type { AdminUserSummary } from "@/lib/data/repo-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function AdminUsersClient({
  initialUsers,
}: {
  initialUsers: AdminUserSummary[];
}) {
  const { toast } = useToast();
  const [users, setUsers] = React.useState(initialUsers);
  const [query, setQuery] = React.useState("");
  const [selectedUser, setSelectedUser] = React.useState<AdminUserSummary | null>(null);
  const [actionType, setActionType] = React.useState<"warning" | "suspend" | "ban" | "restore">("warning");
  const [reason, setReason] = React.useState("");

  async function searchUsers() {
    const res = await fetch(`/api/admin/users?q=${encodeURIComponent(query)}`);
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users);
    }
  }

  async function submitModeration(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetUserId: selectedUser.id,
        action: actionType,
        reason,
        suspendDays: 7,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ kind: "error", title: "Moderation failed", description: data.error });
      return;
    }
    toast({ kind: "success", title: `Applied ${actionType} to ${selectedUser.fullName}` });
    setSelectedUser(null);
    setReason("");
    await searchUsers();
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#737C7D] absolute left-3.5 top-3" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && searchUsers()}
            placeholder="Search by name, @nitj.ac.in email, or branch..."
            className="pl-9"
          />
        </div>
        <Button onClick={searchUsers}>Search</Button>
      </div>

      <div className="space-y-3">
        {users.map((u) => (
          <Card key={u.id}>
            <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-base font-semibold text-[#17252C]">
                    {u.fullName}
                  </p>
                  <Badge variant={u.accountStatus === "active" ? "sage" : "warning"}>
                    {u.accountStatus}
                  </Badge>
                  {u.emailVerified ? (
                    <Badge variant="outline">Verified</Badge>
                  ) : (
                    <Badge variant="warning">Unverified</Badge>
                  )}
                  {u.adminRole && <Badge variant="dark">{u.adminRole}</Badge>}
                </div>
                <p className="text-xs text-[#737C7D] mt-1">
                  {u.institutionalEmail} · {u.branchCode ?? "Unassigned"} ·{" "}
                  {u.academicYearLabel ?? "Year unset"}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedUser(u);
                    setActionType("warning");
                  }}
                >
                  Warn
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedUser(u);
                    setActionType("suspend");
                  }}
                >
                  Suspend (7d)
                </Button>
                {u.accountStatus === "active" ? (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setSelectedUser(u);
                      setActionType("ban");
                    }}
                  >
                    Ban
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="sage"
                    onClick={() => {
                      setSelectedUser(u);
                      setActionType("restore");
                    }}
                  >
                    Restore
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={`Moderation action: ${actionType} (${selectedUser?.fullName ?? ""})`}
        description="Every moderation action is logged in the audit trail and notifies the student."
      >
        <form onSubmit={submitModeration} className="space-y-4">
          <div>
            <Label>Documented reason *</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              placeholder="Explain the policy reason for this action..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSelectedUser(null)}>
              Cancel
            </Button>
            <Button type="submit" variant={actionType === "ban" ? "danger" : "primary"}>
              Confirm {actionType}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
