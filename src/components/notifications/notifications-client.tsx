"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import type { AppNotification } from "@/lib/domain/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";

export function NotificationsClient({
  initialNotifications,
}: {
  initialNotifications: AppNotification[];
}) {
  const { toast } = useToast();
  const [items, setItems] = React.useState(initialNotifications);

  async function markAllRead() {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast({ kind: "success", title: "All notifications marked as read" });
    }
  }

  async function markOneRead(id: string) {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    });
  }

  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#17252C]">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-[#737C7D]">
            Connection updates, messages, study session changes, and safety notices.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllRead} className="gap-1.5">
            <CheckCheck className="h-4 w-4" />
            Mark all as read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="You’re all caught up"
          description="New connection requests, accepted matches, messages, and study session updates will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const inner = (
              <Card
                className={cn(
                  "transition-colors",
                  !n.isRead && "border-[#C6D4C6] bg-[#F7FAF7]"
                )}
              >
                <CardContent className="py-4 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-1.5 h-2 w-2 rounded-full shrink-0",
                        n.isRead ? "bg-[#D9D4C9]" : "bg-[#496A49]"
                      )}
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#17252C]">
                        {n.title}
                      </p>
                      <p className="text-sm text-[#737C7D] mt-0.5">{n.body}</p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#737C7D] shrink-0">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </CardContent>
              </Card>
            );

            return n.linkUrl ? (
              <Link
                key={n.id}
                href={n.linkUrl}
                onClick={() => markOneRead(n.id)}
                className="block"
              >
                {inner}
              </Link>
            ) : (
              <div key={n.id} onClick={() => markOneRead(n.id)}>
                {inner}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
