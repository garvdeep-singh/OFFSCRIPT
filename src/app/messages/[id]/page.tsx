import { redirect } from "next/navigation";
import { AuthenticatedPage } from "@/components/layout/authenticated-page";
import { ChatThreadClient } from "@/components/messages/chat-thread-client";
import { requireVerifiedUser } from "@/lib/auth/guards";
import { getRepository } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata = {
  title: "Conversation",
};

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireVerifiedUser();
  const repo = getRepository()!;
  const res = await repo.getConversationWithMessages(actor.userId, id);

  if (!res.ok || !res.data) {
    redirect("/messages");
  }

  return (
    <AuthenticatedPage>
      <ChatThreadClient
        initialConversation={res.data.conversation}
        initialMessages={res.data.messages}
        viewerId={actor.userId}
        enableSupabaseRealtime={isSupabaseConfigured()}
      />
    </AuthenticatedPage>
  );
}
