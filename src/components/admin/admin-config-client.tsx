"use client";

import * as React from "react";
import type { CampusMetadata } from "@/lib/data/repo-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function AdminConfigClient({ metadata }: { metadata: CampusMetadata }) {
  const { toast } = useToast();
  const [branches, setBranches] = React.useState(metadata.branches);
  const [locations, setLocations] = React.useState(metadata.locations);
  const [announcements, setAnnouncements] = React.useState(metadata.announcements);

  const [branchCode, setBranchCode] = React.useState("");
  const [branchName, setBranchName] = React.useState("");
  const [locName, setLocName] = React.useState("");
  const [locBuilding, setLocBuilding] = React.useState("");
  const [annTitle, setAnnTitle] = React.useState("");
  const [annBody, setAnnBody] = React.useState("");

  async function addBranch(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "branch",
        payload: { code: branchCode, name: branchName, degreeType: "B.Tech" },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ kind: "error", title: "Failed", description: data.error });
      return;
    }
    setBranches((prev) => [...prev, data.item]);
    setBranchCode("");
    setBranchName("");
    toast({ kind: "success", title: "Academic branch added" });
  }

  async function addLocation(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "location",
        payload: { name: locName, building: locBuilding },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ kind: "error", title: "Failed", description: data.error });
      return;
    }
    setLocations((prev) => [...prev, data.item]);
    setLocName("");
    setLocBuilding("");
    toast({ kind: "success", title: "Campus location added" });
  }

  async function addAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "announcement",
        payload: { title: annTitle, body: annBody },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ kind: "error", title: "Failed", description: data.error });
      return;
    }
    setAnnouncements((prev) => [data.item, ...prev]);
    setAnnTitle("");
    setAnnBody("");
    toast({ kind: "success", title: "Announcement published" });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Academic branches ({branches.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {branches.map((b) => (
              <Badge key={b.id} variant="outline">
                {b.code} — {b.name}
              </Badge>
            ))}
          </div>
          <form onSubmit={addBranch} className="grid gap-2 pt-3 border-t border-[#F0EDE5]">
            <Label>Add branch</Label>
            <div className="flex gap-2">
              <Input
                value={branchCode}
                onChange={(e) => setBranchCode(e.target.value)}
                placeholder="Code (e.g., AI)"
                className="w-28"
                required
              />
              <Input
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="Full branch name"
                required
              />
              <Button type="submit" size="sm">
                Add
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Approved campus locations ({locations.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            {locations.map((l) => (
              <div
                key={l.id}
                className="rounded-xl border border-[#E3DFD6] px-3 py-2 text-sm"
              >
                <strong className="text-[#17252C]">{l.name}</strong>
                {l.building && (
                  <span className="text-xs text-[#737C7D]"> · {l.building}</span>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={addLocation} className="space-y-2 pt-3 border-t border-[#F0EDE5]">
            <Label>Add approved space</Label>
            <div className="flex gap-2">
              <Input
                value={locName}
                onChange={(e) => setLocName(e.target.value)}
                placeholder="Location name"
                required
              />
              <Input
                value={locBuilding}
                onChange={(e) => setLocBuilding(e.target.value)}
                placeholder="Building"
              />
              <Button type="submit" size="sm">
                Add
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Platform announcements</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-[#D4CAE6] bg-[#F1EEF7] p-3 text-sm"
              >
                <p className="font-semibold text-[#17252C]">{a.title}</p>
                <p className="text-xs text-[#263238] mt-1">{a.body}</p>
              </div>
            ))}
          </div>
          <form onSubmit={addAnnouncement} className="space-y-3">
            <div>
              <Label>Announcement title</Label>
              <Input
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                required
              />
            </div>
            <div>
              <Label>Message</Label>
              <Textarea
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                required
              />
            </div>
            <Button type="submit">Publish announcement</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
