import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

function loadEnvLocal(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const out: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return out;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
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
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  throw new Error("Supabase credentials missing from .env.local for E2E test");
}

const adminClient = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const createdUserIds: string[] = [];

test.afterAll(async () => {
  for (const uid of createdUserIds) {
    await adminClient.auth.admin.deleteUser(uid);
  }
});

test.describe("OFFSCRIPT End-to-End Campus Journey (Hosted Supabase)", () => {
  test("public landing, non-NITJ rejection, onboarding, matching, messaging, study sessions, Study Roulette, and mobile layout", async ({
    browser,
  }) => {
    const tag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const password = "CampusPass!2026";
    const emailA = `e2e.isha.${tag}@nitj.ac.in`;
    const emailB = `e2e.rohan.${tag}@nitj.ac.in`;
    const nameA = `Isha Sharma ${tag}`;
    const nameB = `Rohan Mehta ${tag}`;

    // Provision two verified @nitj.ac.in test accounts in Supabase Auth (avoids SMTP rate limit)
    const { data: uA, error: errA } = await adminClient.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { full_name: nameA },
    });
    if (errA || !uA.user) throw new Error(errA?.message ?? "Failed to create E2E user A");
    createdUserIds.push(uA.user.id);

    const { data: uB, error: errB } = await adminClient.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { full_name: nameB },
    });
    if (errB || !uB.user) throw new Error(errB?.message ?? "Failed to create E2E user B");
    createdUserIds.push(uB.user.id);

    // 1. Public Homepage + Route Guard
    const pageA = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await pageA.goto("/");
    await expect(
      pageA.getByRole("heading", {
        name: /Your next favourite person might be studying in the next aisle/i,
      })
    ).toBeVisible();
    await expect(
      pageA.getByRole("main").getByRole("link", { name: "Find your people" })
    ).toBeVisible();

    await pageA.goto("/discover");
    await expect(pageA).toHaveURL(/\/login/);

    // 2. Reject non-@nitj.ac.in signup in UI
    await pageA.goto("/signup");
    await pageA.getByLabel("Full name").fill(nameA);
    await pageA.getByLabel("NITJ Institutional Email").fill("isha@gmail.com");
    await pageA.getByLabel("Password").fill(password);
    await pageA.getByRole("button", { name: "Create campus account" }).click();
    await expect(pageA.getByText(/@nitj.ac.in/i).first()).toBeVisible();

    // 3. Log in as Student A and complete Onboarding
    await pageA.goto("/login");
    await pageA.getByLabel("NITJ Email").fill(emailA);
    await pageA.getByLabel("Password").fill(password);
    await pageA.getByRole("main").getByRole("button", { name: "Log in" }).click();
    await expect(pageA).toHaveURL(/\/onboarding/, { timeout: 15000 });

    await pageA.getByLabel("Short introduction *").fill(
      "Third-year CSE student looking for quiet Central Library sprints and indie cinema chats."
    );
    await pageA.getByRole("button", { name: "Product Design" }).click();
    await pageA.getByRole("button", { name: "Indie Music" }).click();
    await pageA
      .getByRole("button", { name: /Complete onboarding & explore campus/i })
      .click();
    await expect(pageA).toHaveURL(/\/discover/, { timeout: 15000 });

    // Non-admin cannot access /admin
    await pageA.goto("/admin");
    await expect(pageA).toHaveURL(/\/discover/);

    // 4. Student B logs in on mobile viewport (390x844) & completes Onboarding
    const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pageB = await ctxB.newPage();
    await pageB.goto("/login");
    await pageB.getByLabel("NITJ Email").fill(emailB);
    await pageB.getByLabel("Password").fill(password);
    await pageB.getByRole("main").getByRole("button", { name: "Log in" }).click();
    await expect(pageB).toHaveURL(/\/onboarding/, { timeout: 15000 });

    await pageB.getByLabel("Short introduction *").fill(
      "ECE sophomore exploring product design, chess, and evening Reading Room focus blocks."
    );
    await pageB.getByRole("button", { name: "Product Design" }).click();
    await pageB.getByRole("button", { name: "Chess" }).click();
    await pageB
      .getByRole("button", { name: /Complete onboarding & explore campus/i })
      .click();
    await expect(pageB).toHaveURL(/\/discover/, { timeout: 15000 });
    await expect(pageB.getByLabel("Mobile navigation")).toBeVisible();

    // 5. Student A discovers Student B and sends connection request
    await pageA.goto("/discover");
    await pageA.getByPlaceholder(/Search by name/i).fill(nameB);
    await pageA.getByRole("button", { name: "Apply" }).click();
    await expect(pageA.getByText(nameB)).toBeVisible();
    await pageA.getByRole("button", { name: "Connect" }).first().click();
    await pageA.getByLabel("Optional intro note").fill("Hi Rohan, want to study this week?");
    await pageA.getByRole("button", { name: "Send request" }).click();

    // 6. Student B accepts on /matches
    await pageB.goto("/matches");
    await expect(pageB.getByText(nameA)).toBeVisible();
    await pageB.getByRole("button", { name: "Accept" }).first().click();
    await expect(pageB.getByRole("button", { name: "Message" }).first()).toBeVisible();

    // 7. Exchange messages in real conversation on Supabase
    await pageB.getByRole("button", { name: "Message" }).first().click();
    await expect(pageB).toHaveURL(/\/messages\/.+/);
    await pageB.getByLabel("Message input").fill("Hey Isha! Central Library at 5 PM works.");
    await pageB.getByRole("button", { name: "Send" }).click();
    await expect(
      pageB.getByText("Hey Isha! Central Library at 5 PM works.")
    ).toBeVisible();

    await pageA.goto("/messages");
    await pageA.getByText(nameB).first().click();
    await expect(
      pageA.getByText("Hey Isha! Central Library at 5 PM works.")
    ).toBeVisible();

    // 8. Student A creates a study session, Student B joins
    await pageA.goto("/study-sessions/create");
    await pageA.getByLabel("Session title *").fill(`E2E Focus Block ${tag}`);
    await pageA
      .getByLabel("Description *")
      .fill("Silent 90-minute study sprint in the Central Library.");
    await pageA.getByRole("button", { name: "Publish study session" }).click();
    await expect(pageA).toHaveURL(/\/study-sessions\/(?!create)[a-zA-Z0-9-]+$/);
    const sessionUrl = pageA.url();

    await pageB.goto(sessionUrl);
    await pageB.getByRole("button", { name: "Join study session" }).click();
    await expect(pageB.getByRole("button", { name: "Leave session" })).toBeVisible();

    // 9. Study Roulette executes against Supabase
    await pageA.goto("/study-roulette");
    await pageA.getByRole("button", { name: /Find someone to study with/i }).click();
    await expect(
      pageA.getByText(/Opted-in campus students|Matching open study sessions|No matching opted-in/i).first()
    ).toBeVisible();

    await ctxB.close();
    await pageA.close();
  });
});
