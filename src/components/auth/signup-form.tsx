"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { signupSchema } from "@/lib/domain/validation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import type { z } from "zod";

type SignupValues = z.infer<typeof signupSchema>;

export function SignupForm({ isUnconfigured }: { isUnconfigured: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [verificationLink, setVerificationLink] = React.useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
  });

  async function onSubmit(values: SignupValues) {
    setServerError(null);
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error ?? "Unable to register.");
      return;
    }
    toast({
      kind: "success",
      title: "Verification required",
      description: "Check your @nitj.ac.in inbox to verify your campus email.",
    });
    setSubmittedEmail(values.email);
    if (data.localVerificationUrl) {
      setVerificationLink(data.localVerificationUrl);
    } else {
      router.push("/verify-email");
    }
  }

  if (submittedEmail) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E9EFE9] text-[#17252C]">
            <MailCheck className="h-5 w-5" />
          </div>
          <CardTitle>Verify your @nitj.ac.in email</CardTitle>
          <CardDescription>
            We registered <strong>{submittedEmail}</strong>. You must verify
            ownership of your institutional email before accessing OFFSCRIPT.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {verificationLink ? (
            <div className="rounded-xl border border-[#C6D4C6] bg-[#E9EFE9] p-4 text-xs text-[#17252C] space-y-2">
              <p className="font-semibold">Local Development Verification Link</p>
              <p>
                No SMTP server is used in local dev mode. Click below to
                complete email verification:
              </p>
              <Link href={verificationLink} className="inline-block">
                <Button size="sm">Verify institutional email now</Button>
              </Link>
            </div>
          ) : (
            <p className="text-sm text-[#737C7D]">
              Open the verification link sent to your NITJ inbox, then return to
              complete onboarding.
            </p>
          )}
          <div className="pt-2">
            <Link href="/verify-email" className="text-sm font-medium text-[#17252C] underline underline-offset-4">
              Go to verification status
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl">Join OFFSCRIPT</CardTitle>
        <CardDescription>
          Exclusively for NIT Jalandhar students with a verified{" "}
          <code className="text-[#17252C]">@nitj.ac.in</code> address.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isUnconfigured && (
          <div className="mb-4 rounded-xl border border-[#EAC6BC] bg-[#FBF1EE] p-3 text-xs text-[#8F3527]">
            Supabase credentials are not configured yet in <code>.env.local</code>. Follow README.md to connect your project.
          </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              placeholder="e.g., Ananya Verma"
              {...register("fullName")}
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-[#B84A39]">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="email">NITJ Institutional Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="yourname@nitj.ac.in"
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-[#B84A39]">{errors.email.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="At least 8 characters with a number"
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-[#B84A39]">{errors.password.message}</p>
            )}
          </div>

          {serverError && (
            <div role="alert" className="rounded-xl border border-[#EAC6BC] bg-[#FBF1EE] p-3 text-xs text-[#8F3527]">
              {serverError}
            </div>
          )}

          <Button type="submit" className="w-full" size="lg" loading={isSubmitting} disabled={isUnconfigured}>
            Create campus account
          </Button>

          <p className="text-xs text-[#737C7D] leading-relaxed">
            By signing up, you agree to our{" "}
            <Link href="/terms" className="underline">Terms</Link>,{" "}
            <Link href="/privacy" className="underline">Privacy Policy</Link>, and{" "}
            <Link href="/community-guidelines" className="underline">Community Guidelines</Link>.
          </p>
        </form>

        <p className="mt-6 text-center text-sm text-[#737C7D]">
          Already verified?{" "}
          <Link href="/login" className="font-medium text-[#17252C] underline underline-offset-4">
            Log in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
