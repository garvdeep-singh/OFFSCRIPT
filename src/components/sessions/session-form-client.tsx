"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { STUDY_STYLE_OPTIONS, studySessionSchema } from "@/lib/domain/validation";
import type { CampusMetadata } from "@/lib/data/repo-types";
import type { StudySession, StudyStyle } from "@/lib/domain/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function SessionFormClient({
  metadata,
  existingSession,
  defaultDate = "",
  onSuccess,
}: {
  metadata: CampusMetadata;
  existingSession?: StudySession;
  defaultDate?: string;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [title, setTitle] = React.useState(existingSession?.title ?? "");
  const [description, setDescription] = React.useState(
    existingSession?.description ?? ""
  );
  const [sessionDate, setSessionDate] = React.useState(
    existingSession?.sessionDate ?? defaultDate
  );
  const [startTime, setStartTime] = React.useState(
    existingSession?.startTime ?? "17:30"
  );
  const [durationMinutes, setDurationMinutes] = React.useState(
    existingSession?.durationMinutes ?? 90
  );
  const [locationId, setLocationId] = React.useState(
    existingSession?.locationId ?? metadata.locations[0]?.id ?? ""
  );
  const [sessionType, setSessionType] = React.useState<StudyStyle>(
    existingSession?.sessionType ?? "silent_study"
  );
  const [maxParticipants, setMaxParticipants] = React.useState(
    existingSession?.maxParticipants ?? 4
  );
  const [subjectTag, setSubjectTag] = React.useState(
    existingSession?.subjectTag ?? ""
  );
  const [approvalRequired, setApprovalRequired] = React.useState(
    existingSession?.approvalRequired ?? false
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payload = {
      title,
      description,
      sessionDate,
      startTime,
      durationMinutes,
      locationId,
      sessionType,
      maxParticipants,
      subjectTag,
      approvalRequired,
    };

    const parsed = studySessionSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please review your inputs.");
      return;
    }

    setSubmitting(true);
    const url = existingSession
      ? `/api/sessions/${existingSession.id}`
      : "/api/sessions";
    const method = existingSession ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    const data = await res.json();
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error ?? "Unable to save study session.");
      return;
    }

    toast({
      kind: "success",
      title: existingSession ? "Study session updated" : "Study session created",
    });

    if (onSuccess) {
      onSuccess();
    } else {
      router.push(`/study-sessions/${data.session.id}`);
      router.refresh();
    }
  }

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="text-2xl">
          {existingSession ? "Edit study session" : "Host a campus study session"}
        </CardTitle>
        <CardDescription>
          Sessions are held in approved public NITJ spaces with clear seat limits.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="title">Session title *</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Quiet OS Exam Prep Sprint"
            />
          </div>

          <div>
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share what you're working on and what kind of vibe to expect."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="sessionDate">Date *</Label>
              <Input
                id="sessionDate"
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="startTime">Starting time *</Label>
              <Input
                id="startTime"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="durationMinutes">Duration (mins) *</Label>
              <Select
                id="durationMinutes"
                value={String(durationMinutes)}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
              >
                <option value="45">45 minutes</option>
                <option value="60">60 minutes</option>
                <option value="90">90 minutes</option>
                <option value="120">2 hours</option>
                <option value="180">3 hours</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="locationId">Campus location *</Label>
              <Select
                id="locationId"
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
              >
                {metadata.locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="sessionType">Session type *</Label>
              <Select
                id="sessionType"
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value as StudyStyle)}
              >
                {STUDY_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="maxParticipants">Max participants (including you)</Label>
              <Input
                id="maxParticipants"
                type="number"
                min={2}
                max={30}
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(Number(e.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="subjectTag">Subject or interest (optional)</Label>
              <Input
                id="subjectTag"
                value={subjectTag}
                onChange={(e) => setSubjectTag(e.target.value)}
                placeholder="e.g., Operating Systems, Fiction"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-[#E3DFD6] bg-[#F5F3EE] p-3.5 text-sm text-[#263238] cursor-pointer">
            <input
              type="checkbox"
              checked={approvalRequired}
              onChange={(e) => setApprovalRequired(e.target.checked)}
              className="mt-0.5 rounded border-[#D9D4C9]"
            />
            <span>
              <strong className="block text-[#17252C]">
                Require host approval before joining
              </strong>
              <span className="text-xs text-[#737C7D]">
                When enabled, students submit a join request that you approve or decline.
              </span>
            </span>
          </label>

          {error && (
            <div role="alert" className="rounded-xl border border-[#EAC6BC] bg-[#FBF1EE] p-3 text-xs text-[#8F3527]">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => router.back()}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {existingSession ? "Save changes" : "Publish study session"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
