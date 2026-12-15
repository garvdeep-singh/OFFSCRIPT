"use client";

import * as React from "react";
import Link from "next/link";
import {
  Clock,
  Filter,
  MapPin,
  Search,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import type { CampusMetadata } from "@/lib/data/repo-types";
import type { DiscoveryCandidate } from "@/lib/domain/types";
import { INTENTION_OPTIONS, STUDY_STYLE_OPTIONS } from "@/lib/domain/validation";
import { formatIntentionLabel, formatStudyStyleLabel } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";

interface DiscoverClientProps {
  initialCandidates: DiscoveryCandidate[];
  initialTotal: number;
  metadata: CampusMetadata;
}

export function DiscoverClient({
  initialCandidates,
  initialTotal,
  metadata,
}: DiscoverClientProps) {
  const { toast } = useToast();

  const [candidates, setCandidates] = React.useState(initialCandidates);
  const [total, setTotal] = React.useState(initialTotal);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(false);

  // Filters
  const [search, setSearch] = React.useState("");
  const [branchId, setBranchId] = React.useState("");
  const [academicYearId, setAcademicYearId] = React.useState("");
  const [interestId, setInterestId] = React.useState("");
  const [studyStyle, setStudyStyle] = React.useState("");
  const [intention, setIntention] = React.useState("");
  const [availabilityOnly, setAvailabilityOnly] = React.useState(false);
  const [showFilters, setShowFilters] = React.useState(false);

  // Connect modal
  const [connectTarget, setConnectTarget] = React.useState<DiscoveryCandidate | null>(null);
  const [introNote, setIntroNote] = React.useState("");
  const [sending, setSending] = React.useState(false);

  async function fetchFeed(targetPage = 1) {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("page", String(targetPage));
    params.set("pageSize", "12");
    if (search.trim()) params.set("search", search.trim());
    if (branchId) params.set("branchId", branchId);
    if (academicYearId) params.set("academicYearId", academicYearId);
    if (interestId) params.set("interestId", interestId);
    if (studyStyle) params.set("studyStyle", studyStyle);
    if (intention) params.set("intention", intention);
    if (availabilityOnly) params.set("availabilityOnly", "true");

    const res = await fetch(`/api/discover?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setCandidates(data.candidates);
      setTotal(data.total);
      setPage(data.page);
    }
    setLoading(false);
  }

  function clearFilters() {
    setSearch("");
    setBranchId("");
    setAcademicYearId("");
    setInterestId("");
    setStudyStyle("");
    setIntention("");
    setAvailabilityOnly(false);
    setTimeout(() => fetchFeed(1), 0);
  }

  async function handleSkip(targetId: string) {
    setCandidates((prev) => prev.filter((c) => c.profile.id !== targetId));
    const res = await fetch("/api/discover/skip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId: targetId }),
    });
    if (res.ok) {
      toast({ kind: "info", title: "Profile skipped" });
    }
  }

  async function handleSendConnection() {
    if (!connectTarget) return;
    setSending(true);
    const res = await fetch("/api/connections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        receiverId: connectTarget.profile.id,
        introNote,
      }),
    });
    const data = await res.json();
    setSending(false);
    if (!res.ok) {
      toast({ kind: "error", title: "Could not send request", description: data.error });
      return;
    }
    setCandidates((prev) =>
      prev.filter((c) => c.profile.id !== connectTarget.profile.id)
    );
    toast({
      kind: "success",
      title: "Connection request sent",
      description: `Waiting for ${connectTarget.profile.fullName} to respond.`,
    });
    setConnectTarget(null);
    setIntroNote("");
  }

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#17252C]">
            Discover campus
          </h1>
          <p className="mt-1 text-sm text-[#737C7D]">
            Good things happen when you step outside your usual circle.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/study-roulette">
            <Button variant="lavender" size="sm" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Try Study Roulette
            </Button>
          </Link>
        </div>
      </div>

      {/* Announcements */}
      {metadata.announcements.length > 0 && (
        <div className="rounded-2xl border border-[#D4CAE6] bg-[#F1EEF7] px-4 py-3 text-xs text-[#17252C]">
          <span className="font-semibold">{metadata.announcements[0].title}:</span>{" "}
          {metadata.announcements[0].body}
        </div>
      )}

      {/* Search & Filters Bar */}
      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#737C7D] absolute left-3.5 top-3" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") fetchFeed(1);
                }}
                placeholder="Search by name, branch, interest, or bio..."
                className="pl-9"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setShowFilters((v) => !v)}
                className="gap-1.5"
              >
                <Filter className="h-4 w-4" />
                Filters
              </Button>
              <Button onClick={() => fetchFeed(1)}>Apply</Button>
            </div>
          </div>

          {showFilters && (
            <div className="grid gap-3 pt-3 border-t border-[#F0EDE5] sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <Label>Branch</Label>
                <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                  <option value="">All branches</option>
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
                  <option value="">All years</option>
                  {metadata.academicYears.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Shared Interest</Label>
                <Select value={interestId} onChange={(e) => setInterestId(e.target.value)}>
                  <option value="">Any interest</option>
                  {metadata.interests.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Study Style</Label>
                <Select value={studyStyle} onChange={(e) => setStudyStyle(e.target.value)}>
                  <option value="">Any study style</option>
                  {STUDY_STYLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Intention</Label>
                <Select value={intention} onChange={(e) => setIntention(e.target.value)}>
                  <option value="">All intentions</option>
                  {INTENTION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end justify-between gap-2 pb-1">
                <label className="inline-flex items-center gap-2 text-sm text-[#263238] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={availabilityOnly}
                    onChange={(e) => setAvailabilityOnly(e.target.checked)}
                    className="rounded border-[#D9D4C9]"
                  />
                  Has availability listed
                </label>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-medium text-[#737C7D] hover:text-[#17252C] underline cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Grid */}
      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-14 w-14 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-9 w-full" />
            </Card>
          ))}
        </div>
      ) : candidates.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="Your next connection hasn't appeared yet."
          description="Try adjusting your preferences or resetting filters to explore more students across NIT Jalandhar."
          action={
            <Button variant="outline" onClick={clearFilters}>
              Reset discovery filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {candidates.map((item) => {
              const p = item.profile;
              const sharedSet = new Set(
                item.compatibility.sharedInterestNames.map((n) => n.toLowerCase())
              );

              return (
                <Card
                  key={p.id}
                  data-testid={`discover-card-${p.id}`}
                  className="flex flex-col justify-between transition-shadow hover:shadow-md"
                >
                  <CardContent className="pt-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/profile/${p.id}`}
                        className="flex items-center gap-3 group"
                      >
                        <Avatar src={p.avatarUrl} name={p.fullName} size="lg" />
                        <div>
                          <h2 className="font-display text-base font-semibold text-[#17252C] group-hover:underline">
                            {p.fullName}
                          </h2>
                          <p className="text-xs text-[#737C7D]">
                            {p.branchCode ?? "NITJ"} · {p.academicYearLabel ?? "Student"}
                          </p>
                        </div>
                      </Link>
                      <Badge variant="lavender" title="Rule-based compatibility overlap">
                        {item.compatibility.score}% overlap
                      </Badge>
                    </div>

                    <p className="text-sm leading-relaxed text-[#263238] line-clamp-3">
                      {p.bio}
                    </p>

                    {/* Intentions */}
                    <div className="flex flex-wrap gap-1.5">
                      {p.intentions.map((intent) => (
                        <Badge key={intent} variant="outline">
                          {formatIntentionLabel(intent)}
                        </Badge>
                      ))}
                    </div>

                    {/* Interests */}
                    <div className="flex flex-wrap gap-1.5">
                      {p.interests.slice(0, 5).map((interest) => {
                        const isShared = sharedSet.has(interest.name.toLowerCase());
                        return (
                          <Badge
                            key={interest.id}
                            variant={isShared ? "sage" : "default"}
                          >
                            {isShared ? `★ ${interest.name}` : interest.name}
                          </Badge>
                        );
                      })}
                    </div>

                    {/* Study Details & Availability */}
                    <div className="space-y-1.5 pt-2 border-t border-[#F0EDE5] text-xs text-[#737C7D]">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {formatStudyStyleLabel(p.preferredStudyStyle)}
                          {p.preferredStudyLocationName
                            ? ` · ${p.preferredStudyLocationName}`
                            : ""}
                        </span>
                      </div>
                      {(p.availabilityNote || p.preferredStudyTimings.length > 0) && (
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {p.availabilityNote || p.preferredStudyTimings[0]}
                          </span>
                        </div>
                      )}
                    </div>
                  </CardContent>

                  <div className="px-6 pb-5 pt-2 flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSkip(p.id)}
                      aria-label={`Skip ${p.fullName}`}
                      className="px-2.5"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                    <Link href={`/profile/${p.id}`} className="flex-1">
                      <Button variant="secondary" size="sm" className="w-full">
                        View profile
                      </Button>
                    </Link>
                    <Button
                      size="sm"
                      className="flex-1 gap-1.5"
                      onClick={() => setConnectTarget(item)}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Connect
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          {total > 12 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => fetchFeed(page - 1)}
              >
                Previous
              </Button>
              <span className="text-xs text-[#737C7D]">
                Page {page} of {Math.ceil(total / 12)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= Math.ceil(total / 12)}
                onClick={() => fetchFeed(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}

      {/* Connect Dialog */}
      <Dialog
        open={Boolean(connectTarget)}
        onClose={() => setConnectTarget(null)}
        title={`Connect with ${connectTarget?.profile.fullName ?? ""}`}
        description="Send a thoughtful connection request. Messaging unlocks only if they accept."
      >
        <div className="space-y-4">
          {connectTarget?.compatibility.reasons.length ? (
            <div className="rounded-xl bg-[#F5F3EE] p-3 text-xs text-[#263238]">
              <p className="font-medium text-[#17252C]">Why you might click:</p>
              <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[#737C7D]">
                {connectTarget.compatibility.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <Label htmlFor="introNote">Optional intro note</Label>
            <Textarea
              id="introNote"
              value={introNote}
              onChange={(e) => setIntroNote(e.target.value)}
              placeholder="Hey! Saw you also study at the Central Library around 5 PM..."
              maxLength={280}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConnectTarget(null)}>
              Cancel
            </Button>
            <Button loading={sending} onClick={handleSendConnection}>
              Send request
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
