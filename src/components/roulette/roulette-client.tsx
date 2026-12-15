"use client";

import * as React from "react";
import Link from "next/link";
import { Clock, Sparkles, UserPlus, Users } from "lucide-react";
import { STUDY_STYLE_OPTIONS } from "@/lib/domain/validation";
import type { PublicProfile, StudySession, StudyStyle, UserPreferences } from "@/lib/domain/types";
import { formatStudyStyleLabel } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface RouletteResults {
  studentMatches: Array<{
    profile: PublicProfile;
    score: number;
    matchReasons: string[];
    connectionStatus: string;
  }>;
  sessionMatches: Array<{
    session: StudySession;
    score: number;
    matchReasons: string[];
  }>;
}

export function RouletteClient({
  initialPreferences,
}: {
  initialPreferences: UserPreferences | undefined;
}) {
  const { toast } = useToast();

  const [optedIn, setOptedIn] = React.useState(
    initialPreferences?.studyRouletteOptIn ?? false
  );
  const [timeMode, setTimeMode] = React.useState<"now" | "later_today" | "this_week">("now");
  const [sessionType, setSessionType] = React.useState<StudyStyle>(
    initialPreferences?.rouletteSessionType ?? "casual_study_and_conversation"
  );
  const [durationMinutes, setDurationMinutes] = React.useState(
    initialPreferences?.rouletteDurationMinutes ?? 60
  );
  const [subject, setSubject] = React.useState(
    initialPreferences?.rouletteSubject ?? ""
  );
  const [groupPreference, setGroupPreference] = React.useState<
    "individual" | "group" | "either"
  >(initialPreferences?.rouletteGroupPreference ?? "either");

  const [searching, setSearching] = React.useState(false);
  const [results, setResults] = React.useState<RouletteResults | null>(null);
  const [sentIds, setSentIds] = React.useState<string[]>([]);

  async function toggleOptIn() {
    const next = !optedIn;
    setOptedIn(next);
    const res = await fetch("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studyRouletteOptIn: next,
        rouletteWindow: timeMode === "now" ? "now" : "today_evening",
        rouletteSessionType: sessionType,
        rouletteDurationMinutes: durationMinutes,
        rouletteGroupPreference: groupPreference,
        rouletteSubject: subject || null,
      }),
    });
    if (res.ok) {
      toast({
        kind: "success",
        title: next
          ? "Opted into Study Roulette"
          : "Paused Study Roulette visibility",
      });
    }
  }

  async function runRoulette(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    const res = await fetch("/api/study-roulette", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        timeMode,
        sessionType,
        durationMinutes,
        subject,
        groupPreference,
      }),
    });
    const data = await res.json();
    setSearching(false);
    if (res.ok) {
      setResults(data);
    } else {
      toast({ kind: "error", title: "Could not search", description: data.error });
    }
  }

  async function sendInvite(receiverId: string, name: string) {
    const res = await fetch("/api/connections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        receiverId,
        introNote: `Matched via Study Roulette (${formatStudyStyleLabel(sessionType)}, ${durationMinutes} min${subject ? ` · ${subject}` : ""})`,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ kind: "error", title: "Request failed", description: data.error });
      return;
    }
    setSentIds((prev) => [...prev, receiverId]);
    toast({
      kind: "success",
      title: "Study invitation sent",
      description: `Waiting for ${name} to accept.`,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge variant="lavender">Signature Feature</Badge>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#17252C]">
            Study Roulette
          </h1>
          <p className="mt-1 text-sm text-[#737C7D]">
            Find opted-in students or open sessions matching your window—consent
            is always required before connecting.
          </p>
        </div>

        <Button
          variant={optedIn ? "sage" : "outline"}
          onClick={toggleOptIn}
        >
          {optedIn ? "Opted in for Study Roulette" : "Opt in to be discoverable"}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Set your study window</CardTitle>
          <CardDescription>
            Transparent rule-based matching across availability, study vibe, and
            shared interests.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={runRoulette} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <Label>When</Label>
              <Select
                value={timeMode}
                onChange={(e) => setTimeMode(e.target.value as typeof timeMode)}
              >
                <option value="now">Available now</option>
                <option value="later_today">Later today</option>
                <option value="this_week">This week</option>
              </Select>
            </div>
            <div>
              <Label>Session type</Label>
              <Select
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
            <div>
              <Label>Duration</Label>
              <Select
                value={String(durationMinutes)}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
              >
                <option value="45">45 minutes</option>
                <option value="60">60 minutes</option>
                <option value="90">90 minutes</option>
                <option value="120">2 hours</option>
              </Select>
            </div>
            <div>
              <Label>Format</Label>
              <Select
                value={groupPreference}
                onChange={(e) =>
                  setGroupPreference(e.target.value as typeof groupPreference)
                }
              >
                <option value="either">Individual or group</option>
                <option value="individual">1-on-1 study partner</option>
                <option value="group">Group study session</option>
              </Select>
            </div>
            <div>
              <Label>Subject (optional)</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., DSA, Thermodynamics"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-5 flex justify-end pt-1">
              <Button type="submit" size="lg" loading={searching} className="gap-2">
                <Sparkles className="h-4 w-4" />
                Find someone to study with.
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {results && (
        <div className="space-y-8">
          {results.studentMatches.length === 0 && results.sessionMatches.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-6 w-6" />}
              title="No matching opted-in study partners right now"
              description="Try broadening your format to 'Individual or group' or create a public Study Session for others to join."
              action={
                <Link href="/study-sessions/create">
                  <Button>Create a study session</Button>
                </Link>
              }
            />
          ) : (
            <>
              {results.studentMatches.length > 0 && (
                <div className="space-y-3">
                  <h2 className="font-display text-lg font-semibold text-[#17252C]">
                    Opted-in campus students
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    {results.studentMatches.map(({ profile, score, matchReasons, connectionStatus }) => {
                      const invited = sentIds.includes(profile.id);
                      return (
                        <Card key={profile.id}>
                          <CardContent className="pt-6 space-y-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <Avatar src={profile.avatarUrl} name={profile.fullName} size="md" />
                                <div>
                                  <Link
                                    href={`/profile/${profile.id}`}
                                    className="font-display text-base font-semibold text-[#17252C] hover:underline"
                                  >
                                    {profile.fullName}
                                  </Link>
                                  <p className="text-xs text-[#737C7D]">
                                    {profile.branchCode} · {profile.academicYearLabel}
                                  </p>
                                </div>
                              </div>
                              <Badge variant="lavender">{score}% fit</Badge>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {matchReasons.map((r) => (
                                <Badge key={r} variant="sage">
                                  {r}
                                </Badge>
                              ))}
                            </div>
                            <div className="flex gap-2">
                              <Link href={`/profile/${profile.id}`} className="flex-1">
                                <Button variant="outline" size="sm" className="w-full">
                                  Inspect profile
                                </Button>
                              </Link>
                              {connectionStatus === "none" && !invited ? (
                                <Button
                                  size="sm"
                                  className="flex-1 gap-1.5"
                                  onClick={() => sendInvite(profile.id, profile.fullName)}
                                >
                                  <UserPlus className="h-3.5 w-3.5" />
                                  Send study invite
                                </Button>
                              ) : (
                                <Button size="sm" variant="secondary" disabled className="flex-1">
                                  {invited ? "Invite sent" : "Already connected/pending"}
                                </Button>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}

              {results.sessionMatches.length > 0 && (
                <div className="space-y-3">
                  <h2 className="font-display text-lg font-semibold text-[#17252C]">
                    Matching open study sessions
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    {results.sessionMatches.map(({ session, score, matchReasons }) => (
                      <Card key={session.id}>
                        <CardContent className="pt-6 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-display text-base font-semibold text-[#17252C]">
                                {session.title}
                              </h3>
                              <p className="text-xs text-[#737C7D] mt-0.5 flex items-center gap-2">
                                <Clock className="h-3.5 w-3.5" />
                                {session.sessionDate} · {session.startTime} · {session.locationName}
                              </p>
                            </div>
                            <Badge variant="sage">{score}% fit</Badge>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {matchReasons.map((r) => (
                              <Badge key={r} variant="outline">
                                {r}
                              </Badge>
                            ))}
                          </div>
                          <div className="flex items-center justify-between pt-2">
                            <span className="text-xs text-[#737C7D] inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5" />
                              {session.confirmedCount}/{session.maxParticipants} seats
                            </span>
                            <Link href={`/study-sessions/${session.id}`}>
                              <Button size="sm">View session</Button>
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
