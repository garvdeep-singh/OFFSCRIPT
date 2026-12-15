"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, Calendar, Clock, MapPin, Plus, Search, Users } from "lucide-react";
import type { CampusMetadata } from "@/lib/data/repo-types";
import type { StudySession } from "@/lib/domain/types";
import { STUDY_STYLE_OPTIONS } from "@/lib/domain/validation";
import { formatStudyStyleLabel } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Select } from "@/components/ui/input";

export function SessionsBrowseClient({
  initialSessions,
  metadata,
}: {
  initialSessions: StudySession[];
  metadata: CampusMetadata;
}) {
  const [sessions, setSessions] = React.useState(initialSessions);
  const [search, setSearch] = React.useState("");
  const [date, setDate] = React.useState("");
  const [locationId, setLocationId] = React.useState("");
  const [sessionType, setSessionType] = React.useState("");
  const [onlyMine, setOnlyMine] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function applyFilters(nextOnlyMine = onlyMine) {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (date) params.set("date", date);
    if (locationId) params.set("locationId", locationId);
    if (sessionType) params.set("sessionType", sessionType);
    if (nextOnlyMine) params.set("onlyMine", "true");
    const res = await fetch(`/api/sessions?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setSessions(data.sessions);
    }
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#17252C]">
            Campus Study Sessions
          </h1>
          <p className="mt-1 text-sm text-[#737C7D]">
            Host or join structured sessions in approved public spaces at NIT Jalandhar.
          </p>
        </div>
        <Link href="/study-sessions/create">
          <Button className="gap-1.5">
            <Plus className="h-4 w-4" />
            Create study session
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Label>Search</Label>
            <div className="relative">
              <Search className="h-4 w-4 text-[#737C7D] absolute left-3 top-3" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Topic, title, or subject..."
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <Label>Date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label>Location</Label>
            <Select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              <option value="">All spaces</option>
              {metadata.locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Session type</Label>
            <Select value={sessionType} onChange={(e) => setSessionType(e.target.value)}>
              <option value="">All types</option>
              {STUDY_STYLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0EDE5]">
            <label className="inline-flex items-center gap-2 text-sm text-[#263238] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyMine}
                onChange={(e) => {
                  const val = e.target.checked;
                  setOnlyMine(val);
                  applyFilters(val);
                }}
                className="rounded border-[#D9D4C9]"
              />
              Show only sessions I host or joined
            </label>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setDate("");
                  setLocationId("");
                  setSessionType("");
                  setOnlyMine(false);
                  setTimeout(() => applyFilters(false), 0);
                }}
              >
                Reset
              </Button>
              <Button size="sm" loading={loading} onClick={() => applyFilters()}>
                Filter sessions
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sessions Grid */}
      {sessions.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No sessions found. Why not create the first one?"
          description="Set a time, pick the Central Library or Reading Room, and invite fellow NITJ students."
          action={
            <Link href="/study-sessions/create">
              <Button>Create study session</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {sessions.map((session) => {
            const seatsLeft = Math.max(
              0,
              session.maxParticipants - session.confirmedCount
            );
            return (
              <Card key={session.id} className="flex flex-col justify-between">
                <CardContent className="pt-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        <Badge variant="lavender">
                          {formatStudyStyleLabel(session.sessionType)}
                        </Badge>
                        {session.subjectTag && (
                          <Badge variant="sage">{session.subjectTag}</Badge>
                        )}
                        {session.viewerStatus === "confirmed" && (
                          <Badge variant="dark">Joined</Badge>
                        )}
                        {session.viewerStatus === "pending" && (
                          <Badge variant="outline">Pending approval</Badge>
                        )}
                      </div>
                      <Link
                        href={`/study-sessions/${session.id}`}
                        className="font-display text-lg font-semibold text-[#17252C] hover:underline"
                      >
                        {session.title}
                      </Link>
                    </div>
                  </div>

                  <p className="text-sm text-[#737C7D] line-clamp-2">
                    {session.description}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-xs text-[#263238] rounded-xl bg-[#F5F3EE] p-3">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#737C7D]" />
                      {session.sessionDate}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#737C7D]" />
                      {session.startTime} ({session.durationMinutes} min)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#737C7D]" />
                      {session.locationName}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[#737C7D]" />
                      {seatsLeft > 0
                        ? `${seatsLeft} of ${session.maxParticipants} seats left`
                        : "Session full"}
                    </span>
                  </div>
                </CardContent>

                <div className="px-6 pb-5 flex items-center justify-between border-t border-[#F0EDE5] pt-4">
                  <div className="flex items-center gap-2">
                    <Avatar
                      src={session.host?.avatarUrl}
                      name={session.host?.fullName ?? "Host"}
                      size="sm"
                    />
                    <span className="text-xs text-[#737C7D]">
                      Hosted by{" "}
                      <strong className="text-[#17252C] font-medium">
                        {session.host?.fullName ?? "Student"}
                      </strong>
                    </span>
                  </div>
                  <Link href={`/study-sessions/${session.id}`}>
                    <Button size="sm" variant="outline">
                      Open details
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
