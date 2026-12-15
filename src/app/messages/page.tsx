import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";
import { formatRelativeTime } from "@/lib/utils";

export const metadata = {
  title: "Messages",
};

export default async function MessagesPage() {
  const actor = await requireVerifiedUser();
  const repo = getRepository()!;
  const conversations = await repo.listConversations(actor.userId);

  return (
    <AuthenticatedPage>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#17252C]">
            Messages
          </h1>
          <p className="mt-1 text-sm text-[#737C7D]">
            Private one-to-one conversations with your accepted campus connections.
          </p>
        </div>

        {conversations.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-6 w-6" />}
            title="Your conversations will appear here once you connect."
            description="Send a connection request in Discover or Study Roulette. Messaging unlocks as soon as both students accept."
            action={
              <Link href="/discover">
                <Button>Discover students</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {conversations.map((conv) => (
              <Link key={conv.id} href={`/messages/${conv.id}`} className="block">
                <Card className="hover:border-[#C5BFB2] transition-colors">
                  <CardContent className="py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Avatar
                        src={conv.peer.avatarUrl}
                        name={conv.peer.fullName}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-display text-base font-semibold text-[#17252C] truncate">
                            {conv.peer.fullName}
                          </p>
                          <span className="text-xs text-[#737C7D]">
                            {conv.peer.branchCode}
                          </span>
                        </div>
                        <p className="text-sm text-[#737C7D] truncate mt-0.5">
                          {conv.lastMessagePreview ??
                            "Connected! Say hello or coordinate a library session."}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {conv.lastMessageAt && (
                        <span className="text-[11px] text-[#737C7D]">
                          {formatRelativeTime(conv.lastMessageAt)}
                        </span>
                      )}
                      {conv.unreadCount > 0 && (
                        <Badge variant="dark">{conv.unreadCount} new</Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AuthenticatedPage>
  );
}
