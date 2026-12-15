"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Upload, Check } from "lucide-react";
import {
  INTENTION_OPTIONS,
  STUDY_STYLE_OPTIONS,
  STUDY_TIMING_OPTIONS,
  onboardingSchema,
} from "@/lib/domain/validation";
import type { CampusMetadata } from "@/lib/data/repo-types";
import type { ConnectionIntention, PublicProfile, StudyStyle } from "@/lib/domain/types";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const AVATAR_PRESETS = [
  "/avatars/demo-1.svg",
  "/avatars/demo-2.svg",
  "/avatars/demo-3.svg",
];

export function OnboardingWizard({
  initialProfile,
  metadata,
}: {
  initialProfile: PublicProfile | null;
  metadata: CampusMetadata;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [fullName, setFullName] = React.useState(initialProfile?.fullName ?? "");
  const [avatarUrl, setAvatarUrl] = React.useState(
    initialProfile?.avatarUrl ?? AVATAR_PRESETS[0]
  );
  const [branchId, setBranchId] = React.useState(
    initialProfile?.branchId ?? metadata.branches[0]?.id ?? ""
  );
  const [academicYearId, setAcademicYearId] = React.useState(
    initialProfile?.academicYearId ?? metadata.academicYears[0]?.id ?? ""
  );
  const [bio, setBio] = React.useState(initialProfile?.bio ?? "");
  const [interestIds, setInterestIds] = React.useState<string[]>(
    initialProfile?.interests.map((i) => i.id) ?? []
  );
  const [intentions, setIntentions] = React.useState<ConnectionIntention[]>(
    initialProfile?.intentions.length ? initialProfile.intentions : ["study_partner"]
  );

  // Optional fields
  const [instagramUsername, setInstagramUsername] = React.useState(
    initialProfile?.instagramUsername ?? ""
  );
  const [hobbiesText, setHobbiesText] = React.useState(
    initialProfile?.hobbies.join(", ") ?? ""
  );
  const [favouriteMusic, setFavouriteMusic] = React.useState(
    initialProfile?.favouriteMusic ?? ""
  );
  const [favouriteMovies, setFavouriteMovies] = React.useState(
    initialProfile?.favouriteMovies ?? ""
  );
  const [preferredStudyTimings, setPreferredStudyTimings] = React.useState<string[]>(
    initialProfile?.preferredStudyTimings ?? []
  );
  const [preferredStudyLocationId, setPreferredStudyLocationId] = React.useState(
    initialProfile?.preferredStudyLocationId ?? ""
  );
  const [preferredStudyStyle, setPreferredStudyStyle] = React.useState<StudyStyle | "">(
    initialProfile?.preferredStudyStyle ?? "silent_study"
  );
  const [availabilityNote, setAvailabilityNote] = React.useState(
    initialProfile?.availabilityNote ?? ""
  );

  const [uploading, setUploading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/uploads/avatar", { method: "POST", body: fd });
    const data = await res.json();
    setUploading(false);
    if (!res.ok) {
      setError(data.error ?? "Failed to upload image.");
      return;
    }
    setAvatarUrl(data.avatarUrl);
    toast({ kind: "success", title: "Profile picture uploaded" });
  }

  function toggleInterest(id: string) {
    setInterestIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= 8
          ? prev
          : [...prev, id]
    );
  }

  function toggleIntention(val: ConnectionIntention) {
    setIntentions((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]
    );
  }

  function toggleTiming(val: string) {
    setPreferredStudyTimings((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payload = {
      fullName,
      avatarUrl,
      branchId,
      academicYearId,
      bio,
      interestIds,
      intentions,
      instagramUsername,
      hobbies: hobbiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      favouriteMusic,
      favouriteMovies,
      preferredStudyTimings,
      preferredStudyLocationId,
      preferredStudyStyle: preferredStudyStyle || null,
      availabilityNote,
      availabilitySlots: [],
    };

    const parsed = onboardingSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please complete required fields.");
      return;
    }

    setSubmitting(true);
    const res = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    const data = await res.json();
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error ?? "Unable to save profile.");
      return;
    }

    toast({
      kind: "success",
      title: "Welcome to OFFSCRIPT",
      description: "Your profile is live on campus.",
    });
    router.push("/discover");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Build your campus profile</CardTitle>
          <CardDescription>
            Share who you are, how you like to study, and what kind of campus
            connections you are open to. You can edit any of this later.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Avatar */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 rounded-2xl bg-[#F5F3EE] p-4 border border-[#E3DFD6]">
            <Avatar src={avatarUrl} name={fullName || "Student"} size="xl" />
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#737C7D]">
                Profile picture (Required)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5D0C5] bg-white px-3 py-1.5 text-xs font-medium text-[#17252C] hover:bg-[#FAF9F6] cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? "Uploading..." : "Upload photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
                {AVATAR_PRESETS.map((preset, idx) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAvatarUrl(preset)}
                    className={cn(
                      "rounded-full p-0.5 border-2 cursor-pointer",
                      avatarUrl === preset ? "border-[#17252C]" : "border-transparent"
                    )}
                    title={`Minimal avatar ${idx + 1}`}
                  >
                    <Avatar src={preset} name={`Preset ${idx + 1}`} size="sm" />
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#737C7D]">
                JPG, PNG, or WebP up to 3 MB.
              </p>
            </div>
          </div>

          {/* Core Academics */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="fullName">Full name *</Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
              />
            </div>

            <div>
              <Label htmlFor="branchId">Academic branch *</Label>
              <Select
                id="branchId"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
              >
                {metadata.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="academicYearId">Current academic year *</Label>
              <Select
                id="academicYearId"
                value={academicYearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
              >
                {metadata.academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Bio */}
          <div>
            <Label htmlFor="bio">Short introduction *</Label>
            <Textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="What are you studying this semester? What makes a great library break conversation for you?"
            />
            <p className="mt-1 text-[11px] text-[#737C7D]">
              {bio.length}/400 characters (minimum 15)
            </p>
          </div>

          {/* Intentions */}
          <div>
            <Label>What are you open to? * (Select one or more)</Label>
            <div className="grid gap-2.5 sm:grid-cols-2 mt-1">
              {INTENTION_OPTIONS.map((opt) => {
                const selected = intentions.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleIntention(opt.value)}
                    className={cn(
                      "flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer",
                      selected
                        ? "border-[#17252C] bg-[#F5F3EE]"
                        : "border-[#E3DFD6] bg-white hover:bg-[#FAF9F6]"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                        selected
                          ? "bg-[#17252C] border-[#17252C] text-white"
                          : "border-[#C5BFB2]"
                      )}
                    >
                      {selected && <Check className="h-3 w-3" />}
                    </span>
                    <span>
                      <span className="block text-sm font-medium text-[#17252C]">
                        {opt.label}
                      </span>
                      <span className="block text-xs text-[#737C7D] mt-0.5">
                        {opt.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interests */}
          <div>
            <Label>Interests * (Choose 2 to 8)</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {metadata.interests.map((interest) => {
                const selected = interestIds.includes(interest.id);
                return (
                  <button
                    key={interest.id}
                    type="button"
                    onClick={() => toggleInterest(interest.id)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      selected
                        ? "border-[#17252C] bg-[#17252C] text-[#F5F3EE]"
                        : "border-[#D9D4C9] bg-white text-[#263238] hover:bg-[#F5F3EE]"
                    )}
                  >
                    {interest.name}
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Study & Personality Optional Details */}
      <Card>
        <CardHeader>
          <CardTitle>Study habits &amp; optional personality</CardTitle>
          <CardDescription>
            Optional details help surface better study-partner overlaps.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="preferredStudyStyle">Preferred study style</Label>
              <Select
                id="preferredStudyStyle"
                value={preferredStudyStyle}
                onChange={(e) => setPreferredStudyStyle(e.target.value as StudyStyle)}
              >
                {STUDY_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="preferredStudyLocationId">Preferred campus spot</Label>
              <Select
                id="preferredStudyLocationId"
                value={preferredStudyLocationId}
                onChange={(e) => setPreferredStudyLocationId(e.target.value)}
              >
                <option value="">Any approved campus location</option>
                {metadata.locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label>Preferred study timings</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {STUDY_TIMING_OPTIONS.map((timing) => {
                const selected = preferredStudyTimings.includes(timing);
                return (
                  <button
                    key={timing}
                    type="button"
                    onClick={() => toggleTiming(timing)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer",
                      selected
                        ? "border-[#496A49] bg-[#E9EFE9] text-[#17252C]"
                        : "border-[#D9D4C9] bg-white text-[#263238]"
                    )}
                  >
                    {timing}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="availabilityNote">Availability note (optional)</Label>
              <Input
                id="availabilityNote"
                value={availabilityNote}
                onChange={(e) => setAvailabilityNote(e.target.value)}
                placeholder="e.g., Weekdays after 5 PM"
              />
            </div>

            <div>
              <Label htmlFor="hobbiesText">Hobbies (comma-separated)</Label>
              <Input
                id="hobbiesText"
                value={hobbiesText}
                onChange={(e) => setHobbiesText(e.target.value)}
                placeholder="e.g., Sketching, Badminton"
              />
            </div>

            <div>
              <Label htmlFor="favouriteMusic">Favourite music</Label>
              <Input
                id="favouriteMusic"
                value={favouriteMusic}
                onChange={(e) => setFavouriteMusic(e.target.value)}
                placeholder="Artists or genres"
              />
            </div>

            <div>
              <Label htmlFor="favouriteMovies">Favourite movies / shows</Label>
              <Input
                id="favouriteMovies"
                value={favouriteMovies}
                onChange={(e) => setFavouriteMovies(e.target.value)}
                placeholder="e.g., Past Lives, Before Sunrise"
              />
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="instagramUsername">
                Instagram username (optional — hidden unless enabled in privacy settings)
              </Label>
              <Input
                id="instagramUsername"
                value={instagramUsername}
                onChange={(e) => setInstagramUsername(e.target.value)}
                placeholder="username (without @)"
              />
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-[#EAC6BC] bg-[#FBF1EE] p-3 text-xs text-[#8F3527]">
              {error}
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" size="lg" loading={submitting}>
              Complete onboarding &amp; explore campus
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
