"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordSchema } from "@/lib/domain/validation";
import { PublicHeader } from "@/components/layout/public-header";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { z } from "zod";

type Values = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [sent, setSent] = React.useState(false);
  const [localResetUrl, setLocalResetUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(forgotPasswordSchema) });

  async function onSubmit(values: Values) {
    setError(null);
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Unable to request reset.");
      return;
    }
    if (data.localResetUrl) setLocalResetUrl(data.localResetUrl);
    setSent(true);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3EE]">
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Reset your password</CardTitle>
            <CardDescription>
              Enter your @nitj.ac.in email and we will send a recovery link.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sent ? (
              <div className="space-y-4 text-sm text-[#263238]">
                <p>
                  If an account matches that address, a password reset link has
                  been issued.
                </p>
                {localResetUrl && (
                  <div className="rounded-xl border border-[#C6D4C6] bg-[#E9EFE9] p-3 text-xs">
                    Local reset link:{" "}
                    <Link href={localResetUrl} className="font-semibold underline">
                      Open reset page
                    </Link>
                  </div>
                )}
                <Link href="/login" className="inline-block text-sm font-medium underline">
                  Back to login
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <Label htmlFor="email">NITJ Institutional Email</Label>
                  <Input id="email" type="email" placeholder="yourname@nitj.ac.in" {...register("email")} />
                  {errors.email && (
                    <p className="mt-1 text-xs text-[#B84A39]">{errors.email.message}</p>
                  )}
                </div>
                {error && <p className="text-xs text-[#B84A39]">{error}</p>}
                <Button type="submit" className="w-full" loading={isSubmitting}>
                  Send reset link
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
