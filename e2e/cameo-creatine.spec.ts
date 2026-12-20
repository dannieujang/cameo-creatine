import { expect, test, type Page } from "@playwright/test";

function attachConsoleGuards(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("/api/coach")) {
      errors.push(`http ${res.status()}: ${res.url()}`);
    }
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  return errors;
}

test.describe("CameoCreatine E2E Functional & QA Suite", () => {
  test("TC-01: Landing page loads cleanly and navigates into 6-week Interactive Demo", async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Master weighted calisthenics/i }),
    ).toBeVisible();

    await page.getByRole("link", { name: /Explore 6-Week Interactive Demo/i }).click();
    await expect(page).toHaveURL(/\/demo$/);

    // Latest demo bodyweight (72.5 kg), 6 sessions, and progression chart render cleanly
    await expect(page.getByText("72.5 kg").first()).toBeVisible();
    await expect(page.getByText("Progression Trend · Weighted Pull-Up")).toBeVisible();
    await expect(page.getByRole("img", { name: /Progression chart/i })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("TC-02: Unit toggle converts displayed bodyweight between kg and lb", async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);

    await page.goto("/demo");
    await expect(page.getByText("Dan · BW 72.5 kg")).toBeVisible();

    await page.getByRole("button", { name: "lb", exact: true }).click();
    await expect(page.getByText("Dan · BW 159.8 lb")).toBeVisible();

    await page.getByRole("button", { name: "kg", exact: true }).click();
    await expect(page.getByText("Dan · BW 72.5 kg")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("TC-03: Log working set, soft-delete it, and restore via 6-second Undo toast", async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);

    await page.goto("/demo");
    await page.getByRole("button", { name: /Log Workout/i }).click();

    await expect(page.getByRole("heading", { name: "Log Working Set" })).toBeVisible();

    // Count existing delete-set buttons in the active session list
    const deleteButtons = page.getByRole("button", { name: "Delete set" });
    const initialCount = await deleteButtons.count();

    // Log a new working set
    await page.getByRole("button", { name: "Log Set" }).click();
    await expect(page.getByText("Set logged!")).toBeVisible();
    await expect(deleteButtons).toHaveCount(initialCount + 1);

    // Delete the newly logged set -> Undo toast appears -> Click Undo -> set restored
    await deleteButtons.first().click();
    await expect(page.getByText("Removed set")).toBeVisible();
    await expect(deleteButtons).toHaveCount(initialCount);

    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(deleteButtons).toHaveCount(initialCount + 1);

    expect(errors).toEqual([]);
  });

  test("TC-04: Role-based UI locks Admin Studio for Athlete and unlocks Skill Tree authoring for Admin", async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);

    await page.goto("/demo");
    await page.getByRole("button", { name: /Admin Studio/i }).click();

    // Default role on /demo is Athlete -> locked screen shown
    await expect(page.getByRole("heading", { name: "Admin Studio (Coach Only)" })).toBeVisible();

    // Switch role to Admin (Coach) -> Admin Studio unlocks
    await page.getByRole("button", { name: /Admin \(Coach\)/i }).click();
    await expect(page.getByRole("heading", { name: "Add New Skill Tree" })).toBeVisible();

    // Add a new advanced movement (Planche)
    await page.getByPlaceholder("e.g., Planche or One-Arm Pull-Up").fill("Planche");
    await page
      .getByPlaceholder("Straight-arm protraction strength from tuck to full planche.")
      .fill("Straight-arm pushing skill progressing from tuck to full planche.");
    await page.getByRole("button", { name: "Create Skill Tree" }).click();

    await expect(page.getByText('Created skill tree "Planche"')).toBeVisible();

    // Verify new skill tree appears in Skill Trees tab
    await page.getByRole("button", { name: /Skill Trees/i }).click();
    await expect(page.getByRole("heading", { name: "Planche" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("TC-05: POST /api/coach enforces Zod validation (400) and returns structured JSON (200)", async ({
    request,
  }) => {
    // Invalid input (bodyweight below 30 kg minimum) must return HTTP 400
    const invalidRes = await request.post("/api/coach", {
      data: {
        skillTreeId: 1,
        bodyweightKg: 10,
      },
    });
    expect(invalidRes.status()).toBe(400);
    const invalidBody = (await invalidRes.json()) as { error?: string };
    expect(invalidBody.error).toBeTruthy();

    // Valid demo payload returns HTTP 200 with structured prescription schema
    const validRes = await request.post("/api/coach", {
      data: {
        skillTreeId: 1,
        focusStageId: 103,
        bodyweightKg: 72.5,
        goalNote: "Aiming for clean 4x5",
        demoPayload: {
          treeName: "Weighted Pull-Up",
          category: "strength",
          stageName: "Intermediate Weighted (+35% BW)",
          metricType: "weighted_reps",
          targetSummary: "4×5 @ +25.5 kg (RPE ≤ 8.5)",
          nextStageName: "Advanced Weighted (+55% BW)",
          readinessPct: 85,
          deloadSignal: false,
          recentSets: [
            {
              date: "2026-12-14",
              addedWeightKg: 25,
              reps: 5,
              holdSeconds: null,
              rpe: 8,
            },
          ],
        },
      },
    });
    expect(validRes.status()).toBe(200);
    const validBody = (await validRes.json()) as {
      prescription?: {
        recommendedSets: number;
        targetRpe: number;
        rationale: string;
        cues: string[];
      };
    };
    expect(validBody.prescription).toBeDefined();
    expect(validBody.prescription!.recommendedSets).toBeGreaterThanOrEqual(1);
    expect(validBody.prescription!.cues.length).toBeGreaterThanOrEqual(2);
  });

  test("TC-06: Coach UI handles mocked Gemini success and graceful 500 error recovery", async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);

    await page.goto("/demo");
    await page.getByRole("button", { name: "Gemini Coach", exact: true }).click();

    // 1) Mock live Gemini structured response
    await page.route("**/api/coach", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          prescription: {
            readinessStatus: "close",
            focusStageName: "Intermediate Weighted (+35% BW)",
            recommendedSets: 4,
            recommendedAddedWeightKg: 25.5,
            recommendedReps: 5,
            recommendedHoldSeconds: null,
            targetRpe: 8.5,
            nextProgressionStage: "Advanced Weighted (+55% BW)",
            estimatedWeeksToNextStage: "2 weeks",
            rationale:
              "Mocked Gemini coaching response confirming structured UI rendering.",
            cues: ["Full dead hang start.", "Rest 3 minutes between heavy sets."],
            deloadWarning: false,
            source: "gemini",
            modelName: "gemini-3.5-flash-lite",
          },
        }),
      });
    });

    await page.getByRole("button", { name: "Generate Next-Session Prescription" }).click();
    await expect(page.getByText(/Gemini · gemini-3\.5-flash-lite/i)).toBeVisible();
    await expect(page.getByText("+25.5 kg", { exact: true })).toBeVisible();

    // 2) Mock HTTP 500 exception -> UI displays clean inline error without crashing
    await page.unroute("**/api/coach");
    await page.route("**/api/coach", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "Upstream AI service temporarily unavailable." }),
      });
    });

    await page.getByRole("button", { name: "Generate Next-Session Prescription" }).click();
    await expect(
      page.getByText("Upstream AI service temporarily unavailable."),
    ).toBeVisible();

    // Filter out expected 500 fetch console message; assert no uncaught React/JS crashes
    const fatalErrors = errors.filter((e) => !e.includes("500"));
    expect(fatalErrors).toEqual([]);
  });

  test("TC-07: Mobile viewport (390x844) renders cleanly without horizontal overflow", async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto("/demo");
    await expect(page.getByText("CameoCreatine")).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth + 2;
    });
    expect(hasHorizontalOverflow).toBe(false);

    // Switch to Log Workout on phone viewport and verify primary CTA is visible
    await page.getByRole("button", { name: /Log Workout/i }).click();
    await expect(page.getByRole("button", { name: "Log Set" })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
