"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

export function VerifyEmailClient({ email }: { email?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const token = searchParams.get("token");

  const [status, setStatus] = React.useState<"idle" | "verifying" | "verified" | "error">(
    token ? "verifying" : "idle"
  );
  const [error, setError] = React.useState<string | null>(null);
  const [localLink, setLocalLink] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (cancelled) return;
      if (!res.ok) {
        setStatus("error");
        setError(data.error ?? "Verification failed.");
      } else {
        setStatus("verified");
        toast({
          kind: "success",
          title: "Institutional email verified",
          description: "Let’s set up your OFFSCRIPT profile.",
        });
        setTimeout(() => {
          router.push("/onboarding");
          router.refresh();
        }, 800);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, router, toast]);

  async function handleResend() {
    setError(null);
    const res = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resend: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not resend verification email.");
      return;
    }
    if (data.localVerificationUrl) {
      setLocalLink(data.localVerificationUrl);
    }
    toast({
      kind: "info",
      title: "Verification email sent",
      description: "Check your @nitj.ac.in inbox.",
    });
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E9EFE9] text-[#17252C]">
          {status === "verified" ? (
            <CheckCircle2 className="h-5 w-5 text-[#496A49]" />
          ) : (
            <Mail className="h-5 w-5" />
          )}
        </div>
        <CardTitle>
          {status === "verified"
            ? "Email verified"
            : status === "verifying"
              ? "Verifying your NITJ email..."
              : "Check your @nitj.ac.in inbox"}
        </CardTitle>
        <CardDescription>
          {status === "verified"
            ? "Redirecting you to onboarding..."
            : email
              ? `Verification is pending for ${email}. Click the link in your email to unlock OFFSCRIPT.`
              : "Click the verification link sent to your NIT Jalandhar email address."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#EAC6BC] bg-[#FBF1EE] p-3 text-xs text-[#8F3527]">
            {error}
          </div>
        )}

        {localLink && (
          <div className="rounded-xl border border-[#C6D4C6] bg-[#E9EFE9] p-3 text-xs text-[#17252C]">
            Local link generated:{" "}
            <a href={localLink} className="font-semibold underline">
              Verify now
            </a>
          </div>
        )}

        {status !== "verified" && (
          <Button variant="outline" className="w-full" onClick={handleResend}>
            Resend verification email
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
