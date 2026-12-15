import fs from "fs";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";

function loadEnvLocal(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const out: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return out;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    const commentIdx = val.indexOf(" #");
    if (commentIdx !== -1) val = val.slice(0, commentIdx).trim();
    val = val.replace(/^["']|["']$/g, "");
    out[key] = val;
  }
  return out;
}

const env = loadEnvLocal();
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing Supabase environment variables in .env.local");
}

function makeAnonClient(): SupabaseClient {
  return createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const createdUserIds: string[] = [];

async function createVerifiedCampusUser(
  email: string,
  password: string,
  fullName: string
): Promise<{ id: string; client: SupabaseClient; email: string }> {
  // Create via real Auth Admin API (which triggers handle_new_auth_user)
  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) {
    throw new Error(`Failed creating test user ${email}: ${error?.message}`);
  }
  createdUserIds.push(data.user.id);

  const client = makeAnonClient();
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) {
    throw new Error(`Failed signing in test user ${email}: ${signIn.error.message}`);
  }

  // Complete minimal onboarding profile so user appears active
  const { data: branch } = await adminClient
    .from("academic_branches")
    .select("id")
    .limit(1)
    .single();
  const { data: year } = await adminClient
    .from("academic_years")
    .select("id")
    .limit(1)
    .single();

  const { error: profErr } = await client
    .from("profiles")
    .update({
      branch_id: branch?.id,
      academic_year_id: year?.id,
      bio: "Automated RLS security test profile.",
      onboarding_completed: true,
    })
    .eq("id", data.user.id);
  if (profErr) {
    throw new Error(`Failed updating profile for ${email}: ${profErr.message}`);
  }

  return { id: data.user.id, client, email };
}

async function run() {
  const runTag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const password = "RlsTestUser!2026";
  const results: Array<{ check: string; status: "PASSED" | "FAILED"; detail: string }> = [];

  try {
    // 1. Non-@nitj.ac.in signup rejected at database level via real Supabase Auth signUp
    {
      const anon = makeAnonClient();
      const { data, error } = await anon.auth.signUp({
        email: `intruder.${runTag}@gmail.com`,
        password,
        options: { data: { full_name: "External Intruder" } },
      });
      if (data.user?.id) createdUserIds.push(data.user.id);
      assert.ok(error, "Expected non-@nitj.ac.in signup to be rejected by DB trigger");
      results.push({
        check: "1. Non-@nitj.ac.in signup rejected at DB level",
        status: "PASSED",
        detail: `Rejected with auth error: "${error.message}"`,
      });
    }

    // Create 3 real @nitj.ac.in test users (A, B, C)
    const userA = await createVerifiedCampusUser(
      `rls.a.${runTag}@nitj.ac.in`,
      password,
      "RLS Test User A"
    );
    const userB = await createVerifiedCampusUser(
      `rls.b.${runTag}@nitj.ac.in`,
      password,
      "RLS Test User B"
    );
    const userC = await createVerifiedCampusUser(
      `rls.c.${runTag}@nitj.ac.in`,
      password,
      "RLS Test User C"
    );

    // 7. Nobody can read another user's institutional email
    {
      const { data: leakedRows, error } = await userA.client
        .from("account_private")
        .select("user_id, institutional_email")
        .neq("user_id", userA.id);
      assert.ifError(error);
      assert.equal(
        leakedRows?.length ?? 0,
        0,
        "User A must never read another user's institutional email"
      );

      // Also verify profiles table does not expose email column
      const { data: peerProf } = await userA.client
        .from("profiles")
        .select("*")
        .eq("id", userB.id)
        .single();
      assert.equal("email" in (peerProf ?? {}), false);
      assert.equal("institutional_email" in (peerProf ?? {}), false);

      results.push({
        check: "7. Nobody can read another user's institutional email",
        status: "PASSED",
        detail: `account_private query for other users returned ${leakedRows?.length ?? 0} rows; profiles contains no email columns`,
      });
    }

    // 3. A user cannot grant themselves admin
    {
      const { error } = await userA.client.from("admin_roles").insert({
        user_id: userA.id,
        role: "super_admin",
      });
      assert.ok(error, "Self-granting admin_roles row must fail RLS");
      results.push({
        check: "3. User cannot grant themselves admin",
        status: "PASSED",
        detail: `RLS rejected insert into admin_roles: "${error.message}"`,
      });
    }

    // 4. Messaging without an accepted connection fails
    {
      // B sends pending request to A (not yet accepted)
      const { data: pendingReq, error: reqErr } = await userB.client
        .from("connection_requests")
        .insert({
          sender_id: userB.id,
          receiver_id: userA.id,
          status: "pending",
        })
        .select("id")
        .single();
      assert.ifError(reqErr);

      // Attempt to forge a connection or conversation directly via userA client
      const [u1, u2] = userA.id < userB.id ? [userA.id, userB.id] : [userB.id, userA.id];
      const { error: forgeConnErr } = await userA.client.from("connections").insert({
        user_a_id: u1,
        user_b_id: u2,
        request_id: pendingReq.id,
      });
      assert.ok(forgeConnErr, "Forging connections row without accept RPC must fail RLS");

      // Also attempt to send message to a random UUID conversation_id
      const { error: msgErr } = await userA.client.from("messages").insert({
        conversation_id: "00000000-0000-4000-8000-000000000999",
        sender_id: userA.id,
        body: "Unauthorized message without connection",
      });
      assert.ok(msgErr, "Sending message without accepted connection must fail RLS");

      results.push({
        check: "4. Messaging without an accepted connection fails",
        status: "PASSED",
        detail: `Direct connection forge blocked ("${forgeConnErr.message}"); message insert blocked ("${msgErr.message}")`,
      });
    }

    // Establish B <-> C connection and send private message B -> C, then test check 2
    let convBCId: string;
    {
      const { data: reqBC, error: reqBCErr } = await userB.client
        .from("connection_requests")
        .insert({ sender_id: userB.id, receiver_id: userC.id, status: "pending" })
        .select("id")
        .single();
      assert.ifError(reqBCErr);

      const { data: convId, error: accErr } = await userC.client.rpc(
        "accept_connection_request",
        { p_request_id: reqBC.id }
      );
      assert.ifError(accErr);
      convBCId = convId as string;

      const { error: sendBCErr } = await userB.client.from("messages").insert({
        conversation_id: convBCId,
        sender_id: userB.id,
        body: "Secret study plan between B and C",
      });
      assert.ifError(sendBCErr);

      // 2. User A cannot read User B's messages
      const { data: aReadMsgs, error: aReadErr } = await userA.client
        .from("messages")
        .select("id, body")
        .eq("conversation_id", convBCId);
      assert.ifError(aReadErr);
      assert.equal(
        aReadMsgs?.length ?? 0,
        0,
        "User A must not be able to read B<->C messages"
      );

      // Also verify A cannot insert into B<->C conversation
      const { error: aInsertErr } = await userA.client.from("messages").insert({
        conversation_id: convBCId,
        sender_id: userA.id,
        body: "Injected message",
      });
      assert.ok(aInsertErr, "User A must not be able to insert into B<->C conversation");

      results.push({
        check: "2. User A cannot read User B's messages",
        status: "PASSED",
        detail: `User A SELECT on B<->C messages returned ${aReadMsgs?.length ?? 0} rows; INSERT rejected ("${aInsertErr.message}")`,
      });
    }

    // 5. Messaging a user who blocked you fails
    {
      // B blocks C
      const { error: blockErr } = await userB.client.from("user_blocks").insert({
        blocker_id: userB.id,
        blocked_id: userC.id,
        reason: "Security test block",
      });
      assert.ifError(blockErr);

      // C tries to message B in existing conversation convBCId
      const { error: blockedMsgErr } = await userC.client.from("messages").insert({
        conversation_id: convBCId,
        sender_id: userC.id,
        body: "Message after being blocked",
      });
      assert.ok(blockedMsgErr, "Messaging a user who blocked you must fail RLS");

      results.push({
        check: "5. Messaging a user who blocked you fails",
        status: "PASSED",
        detail: `Blocked sender INSERT rejected by RLS: "${blockedMsgErr.message}"`,
      });
    }

    // 6. Joining a full session fails (both via RPC and direct table INSERT)
    {
      const { data: college } = await adminClient
        .from("colleges")
        .select("id")
        .limit(1)
        .single();
      const { data: loc } = await adminClient
        .from("campus_locations")
        .select("id")
        .limit(1)
        .single();

      const futureDate = new Date(Date.now() + 48 * 60 * 60 * 1000);
      const sessionDate = futureDate.toISOString().slice(0, 10);

      const { data: sess, error: sessErr } = await userA.client
        .from("study_sessions")
        .insert({
          college_id: college!.id,
          host_id: userA.id,
          title: "RLS Capacity Test Session",
          description: "Testing max_participants=2 enforcement.",
          session_date: sessionDate,
          start_time: "18:00",
          starts_at: futureDate.toISOString(),
          duration_minutes: 60,
          location_id: loc!.id,
          session_type: "silent_study",
          max_participants: 2,
          approval_required: false,
        })
        .select("id")
        .single();
      assert.ifError(sessErr);

      // Host joins (seat 1 of 2)
      const { error: hostJoinErr } = await userA.client
        .from("session_participants")
        .insert({ session_id: sess.id, user_id: userA.id, status: "confirmed" });
      assert.ifError(hostJoinErr);

      // User B joins via RPC (seat 2 of 2 -> full)
      const { error: bJoinErr } = await userB.client.rpc("join_study_session", {
        p_session_id: sess.id,
      });
      assert.ifError(bJoinErr);

      const { count: confirmedNow } = await adminClient
        .from("session_participants")
        .select("*", { count: "exact", head: true })
        .eq("session_id", sess.id)
        .eq("status", "confirmed");
      assert.equal(confirmedNow, 2, "Session should have 2 confirmed participants");

      // User C tries RPC join -> must fail
      const { error: cRpcErr } = await userC.client.rpc("join_study_session", {
        p_session_id: sess.id,
      });
      assert.ok(cRpcErr, "Joining full session via RPC must fail");

      // User C tries direct REST insert -> must also fail via trigger
      const { error: cDirectErr } = await userC.client
        .from("session_participants")
        .insert({ session_id: sess.id, user_id: userC.id, status: "confirmed" });
      assert.ok(cDirectErr, "Joining full session via direct INSERT must fail");

      results.push({
        check: "6. Joining a full session fails",
        status: "PASSED",
        detail: `RPC rejected ("${cRpcErr.message}"); direct INSERT rejected ("${cDirectErr.message}")`,
      });
    }

    console.log("\n=== SUPABASE RLS SECURITY VERIFICATION ===");
    for (const r of results) {
      console.log(`[${r.status}] ${r.check} -> ${r.detail}`);
    }

    // Catalog audit: RLS enabled on all public tables, Realtime publication, avatars bucket
    const { data: auditReport, error: auditErr } = await adminClient.rpc(
      "get_security_audit_report"
    );
    assert.ifError(auditErr);
    const tablesRls = (auditReport.tables_rls ?? []) as Array<{
      tablename: string;
      rowsecurity: boolean;
    }>;
    const realtimeTables = (auditReport.realtime_tables ?? []) as string[];
    const storageBuckets = (auditReport.storage_buckets ?? []) as Array<{
      id: string;
      name: string;
      public: boolean;
      file_size_limit: number;
    }>;

    const disabledRls = tablesRls.filter((t) => !t.rowsecurity);
    assert.equal(disabledRls.length, 0, "Every public table must have RLS enabled");
    assert.ok(realtimeTables.includes("messages"), "messages must be in supabase_realtime");
    assert.ok(realtimeTables.includes("notifications"), "notifications must be in supabase_realtime");
    assert.ok(storageBuckets.some((b) => b.id === "avatars"), "avatars storage bucket must exist");

    console.log("\n=== SUPABASE CATALOG AUDIT ===");
    console.log(`Public tables with RLS enabled: ${tablesRls.length}/${tablesRls.length}`);
    console.log(`Realtime publication tables: ${JSON.stringify(realtimeTables)}`);
    console.log(`Storage buckets: ${JSON.stringify(storageBuckets)}`);
  } finally {
    // Cleanup every created test user (cascades profiles, sessions, messages, etc.)
    for (const uid of createdUserIds) {
      await adminClient.auth.admin.deleteUser(uid);
    }
    console.log(`\nCleaned up ${createdUserIds.length} temporary test user(s).`);
  }
}

run().catch((err) => {
  console.error("RLS SECURITY TEST FAILED:", err);
  process.exit(1);
});
