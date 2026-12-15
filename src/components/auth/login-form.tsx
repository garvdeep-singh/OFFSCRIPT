"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@/lib/domain/validation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { z } from "zod";

type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm({
  isUnconfigured,
  isLocalDemo,
}: {
  isUnconfigured: boolean;
  isLocalDemo: boolean;
}) {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginValues) {
    setServerError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error ?? "Unable to sign in.");
      return;
    }
    router.push(data.nextPath || "/discover");
    router.refresh();
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl">Welcome back</CardTitle>
        <CardDescription>
          Sign in with your verified NIT Jalandhar institutional email.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isUnconfigured && (
          <div className="mb-4 rounded-xl border border-[#EAC6BC] bg-[#FBF1EE] p-3 text-xs text-[#8F3527]">
            Supabase credentials are not configured in <code>.env.local</code> yet. Check <code>README.md</code> for setup instructions.
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="email">NITJ Email</Label>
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
            <div className="flex items-center justify-between mb-1.5">
              <Label htmlFor="password" className="mb-0">
                Password
              </Label>
              <Link
                href="/forgot-password"
                className="text-xs text-[#737C7D] hover:text-[#17252C] underline underline-offset-4"
              >
                Forgot password?
              </Link>
            </div>
            <Input id="password" type="password" {...register("password")} />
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
            Log in
          </Button>
        </form>

        {isLocalDemo && (
          <div className="mt-5 rounded-xl border border-[#E3DFD6] bg-[#F5F3EE] p-3.5 text-xs space-y-2">
            <p className="font-semibold text-[#17252C]">
              Local Dev Demo Accounts (Password: OffscriptDemo!2026)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "Aarav (CSE)", email: "demo.aarav@nitj.ac.in" },
                { label: "Meera (ECE)", email: "demo.meera@nitj.ac.in" },
                { label: "Admin", email: "demo.admin@nitj.ac.in" },
              ].map((demo) => (
                <button
                  key={demo.email}
                  type="button"
                  onClick={() => {
                    setValue("email", demo.email);
                    setValue("password", "OffscriptDemo!2026");
                  }}
                  className="rounded-lg border border-[#D5D0C5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#17252C] hover:bg-[#ECE9E1] cursor-pointer"
                >
                  {demo.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-[#737C7D]">
          New to OFFSCRIPT?{" "}
          <Link href="/signup" className="font-medium text-[#17252C] underline underline-offset-4">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
