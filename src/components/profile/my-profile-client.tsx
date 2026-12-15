"use client";

import * as React from "react";
import { Upload } from "lucide-react";
import type { CampusMetadata } from "@/lib/data/repo-types";
import type { ConnectionIntention, PublicProfile, StudyStyle } from "@/lib/domain/types";
import {
  INTENTION_OPTIONS,
  STUDY_STYLE_OPTIONS,
  STUDY_TIMING_OPTIONS,
  profileUpdateSchema,
} from "@/lib/domain/validation";
import { cn, formatIntentionLabel, formatStudyStyleLabel } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function MyProfileClient({
  initialProfile,
  metadata,
}: {
  initialProfile: PublicProfile;
  metadata: CampusMetadata;
}) {
  const { toast } = useToast();
  const [profile, setProfile] = React.useState(initialProfile);
  const [editing, setEditing] = React.useState(false);

  const [fullName, setFullName] = React.useState(profile.fullName);
  const [avatarUrl, setAvatarUrl] = React.useState(profile.avatarUrl ?? "");
  const [branchId, setBranchId] = React.useState(profile.branchId ?? "");
  const [academicYearId, setAcademicYearId] = React.useState(profile.academicYearId ?? "");
  const [bio, setBio] = React.useState(profile.bio);
  const [interestIds, setInterestIds] = React.useState<string[]>(
    profile.interests.map((i) => i.id)
  );
  const [intentions, setIntentions] = React.useState<ConnectionIntention[]>(
    profile.intentions
  );
  const [hobbiesText, setHobbiesText] = React.useState(profile.hobbies.join(", "));
  const [favouriteMusic, setFavouriteMusic] = React.useState(
    profile.favouriteMusic ?? ""
  );
  const [favouriteMovies, setFavouriteMovies] = React.useState(
    profile.favouriteMovies ?? ""
  );
  const [instagramUsername, setInstagramUsername] = React.useState(
    profile.instagramUsername ?? ""
  );
  const [preferredStudyTimings, setPreferredStudyTimings] = React.useState<string[]>(
    profile.preferredStudyTimings
  );
  const [preferredStudyLocationId, setPreferredStudyLocationId] = React.useState(
    profile.preferredStudyLocationId ?? ""
  );
  const [preferredStudyStyle, setPreferredStudyStyle] = React.useState<StudyStyle | "">(
    profile.preferredStudyStyle ?? "silent_study"
  );
  const [availabilityNote, setAvailabilityNote] = React.useState(
    profile.availabilityNote ?? ""
  );
  const [saving, setSaving] = React.useState(false);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/uploads/avatar", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      toast({ kind: "error", title: "Upload failed", description: data.error });
      return;
    }
    setAvatarUrl(data.avatarUrl);
    toast({ kind: "success", title: "Photo ready — save profile to apply" });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      fullName,
      avatarUrl: avatarUrl || undefined,
      branchId,
      academicYearId,
      bio,
      interestIds,
      intentions,
      hobbies: hobbiesText.split(",").map((s) => s.trim()).filter(Boolean),
      favouriteMusic,
      favouriteMovies,
      instagramUsername,
      preferredStudyTimings,
      preferredStudyLocationId,
      preferredStudyStyle: preferredStudyStyle || null,
      availabilityNote,
    };

    const parsed = profileUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      toast({
        kind: "error",
        title: "Validation error",
        description: parsed.error.issues[0]?.message,
      });
      return;
    }

    setSaving(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      toast({ kind: "error", title: "Save failed", description: data.error });
      return;
    }
    setProfile(data.profile);
    setEditing(false);
    toast({ kind: "success", title: "Profile updated" });
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold text-[#17252C]">
          My Profile
        </h1>
        <Button
          variant={editing ? "outline" : "primary"}
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? "Cancel editing" : "Edit profile"}
        </Button>
      </div>

      {!editing ? (
        <Card>
          <CardContent className="pt-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <Avatar src={profile.avatarUrl} name={profile.fullName} size="xl" />
              <div>
                <h2 className="font-display text-2xl font-bold text-[#17252C]">
                  {profile.fullName}
                </h2>
                <p className="text-sm text-[#737C7D] mt-0.5">
                  {profile.branchName ?? profile.branchCode ?? "NIT Jalandhar"} ·{" "}
                  {profile.academicYearLabel}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {profile.intentions.map((intent) => (
                    <Badge key={intent} variant="lavender">
                      {formatIntentionLabel(intent)}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#737C7D]">
                Introduction
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#263238]">
                {profile.bio}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#737C7D]">
                Interests
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profile.interests.map((i) => (
                  <Badge key={i.id} variant="sage">
                    {i.name}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 rounded-2xl bg-[#F5F3EE] p-4 text-sm">
              <div>
                <span className="text-xs text-[#737C7D] block">Study preference</span>
                <span className="font-medium text-[#17252C]">
                  {formatStudyStyleLabel(profile.preferredStudyStyle)}
                  {profile.preferredStudyLocationName
                    ? ` · ${profile.preferredStudyLocationName}`
                    : ""}
                </span>
              </div>
              <div>
                <span className="text-xs text-[#737C7D] block">Availability</span>
                <span className="font-medium text-[#17252C]">
                  {profile.availabilityNote ||
                    profile.preferredStudyTimings.join(", ") ||
                    "Not specified"}
                </span>
              </div>
              {profile.hobbies.length > 0 && (
                <div>
                  <span className="text-xs text-[#737C7D] block">Hobbies</span>
                  <span>{profile.hobbies.join(", ")}</span>
                </div>
              )}
              {profile.favouriteMusic && (
                <div>
                  <span className="text-xs text-[#737C7D] block">Music</span>
                  <span>{profile.favouriteMusic}</span>
                </div>
              )}
              {profile.favouriteMovies && (
                <div>
                  <span className="text-xs text-[#737C7D] block">Movies / shows</span>
                  <span>{profile.favouriteMovies}</span>
                </div>
              )}
              {profile.instagramUsername && (
                <div>
                  <span className="text-xs text-[#737C7D] block">
                    Instagram (controlled in Settings)
                  </span>
                  <span>@{profile.instagramUsername}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Edit profile</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-5">
              <div className="flex items-center gap-4">
                <Avatar src={avatarUrl} name={fullName} size="lg" />
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5D0C5] bg-white px-3 py-1.5 text-xs font-medium cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  Change photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label>Full name</Label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
                <div>
                  <Label>Branch</Label>
                  <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                    {metadata.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Academic Year</Label>
                  <Select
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

              <div>
                <Label>Introduction</Label>
                <Textarea value={bio} onChange={(e) => setBio(e.target.value)} />
              </div>

              <div>
                <Label>Intentions</Label>
                <div className="flex flex-wrap gap-2">
                  {INTENTION_OPTIONS.map((opt) => {
                    const selected = intentions.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setIntentions((prev) =>
                            prev.includes(opt.value)
                              ? prev.length > 1
                                ? prev.filter((x) => x !== opt.value)
                                : prev
                              : [...prev, opt.value]
                          )
                        }
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer",
                          selected
                            ? "border-[#17252C] bg-[#17252C] text-[#F5F3EE]"
                            : "border-[#D9D4C9] bg-white"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label>Interests</Label>
                <div className="flex flex-wrap gap-1.5">
                  {metadata.interests.map((interest) => {
                    const selected = interestIds.includes(interest.id);
                    return (
                      <button
                        key={interest.id}
                        type="button"
                        onClick={() =>
                          setInterestIds((prev) =>
                            prev.includes(interest.id)
                              ? prev.filter((x) => x !== interest.id)
                              : prev.length >= 8
                                ? prev
                                : [...prev, interest.id]
                          )
                        }
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs cursor-pointer",
                          selected
                            ? "border-[#17252C] bg-[#17252C] text-white"
                            : "border-[#D9D4C9] bg-white"
                        )}
                      >
                        {interest.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Study style</Label>
                  <Select
                    value={preferredStudyStyle}
                    onChange={(e) => setPreferredStudyStyle(e.target.value as StudyStyle)}
                  >
                    {STUDY_STYLE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Preferred campus location</Label>
                  <Select
                    value={preferredStudyLocationId}
                    onChange={(e) => setPreferredStudyLocationId(e.target.value)}
                  >
                    <option value="">Any approved space</option>
                    {metadata.locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Availability note</Label>
                  <Input
                    value={availabilityNote}
                    onChange={(e) => setAvailabilityNote(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Hobbies (comma-separated)</Label>
                  <Input
                    value={hobbiesText}
                    onChange={(e) => setHobbiesText(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Favourite music</Label>
                  <Input
                    value={favouriteMusic}
                    onChange={(e) => setFavouriteMusic(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Favourite movies</Label>
                  <Input
                    value={favouriteMovies}
                    onChange={(e) => setFavouriteMovies(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>Instagram username</Label>
                  <Input
                    value={instagramUsername}
                    onChange={(e) => setInstagramUsername(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label>Preferred study timings</Label>
                <div className="flex flex-wrap gap-2">
                  {STUDY_TIMING_OPTIONS.map((t) => {
                    const selected = preferredStudyTimings.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() =>
                          setPreferredStudyTimings((prev) =>
                            prev.includes(t)
                              ? prev.filter((x) => x !== t)
                              : [...prev, t]
                          )
                        }
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs cursor-pointer",
                          selected
                            ? "border-[#496A49] bg-[#E9EFE9]"
                            : "border-[#D9D4C9] bg-white"
                        )}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="submit" loading={saving}>
                  Save changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
