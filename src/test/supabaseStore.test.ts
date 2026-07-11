import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { createSupabaseStore } from "../../server/supabaseStore";
import type { CitizenReport, UserProfile } from "@/types";

const config = { url: "https://example.supabase.co", key: "test-anon-key" };

const profile: UserProfile = {
  name: "Test Citizen",
  phone: "0800 000 0000",
  country: "Nigeria",
  state: "Delta",
  lga: "Warri South",
  ward: "Ward 3",
  joinedDate: "Jul 11, 2026",
};

const report = {
  id: "report-1",
  referenceId: "TRV-260711-AB12",
  citizenPhone: "0800 000 0000",
  state: "Delta",
  lga: "Warri South",
  category: "Infrastructure",
  severity: "medium",
  status: "New",
  description: "Blocked drainage near the school.",
  channel: "voice",
  createdAt: "2026-07-11T10:00:00.000Z",
} as CitizenReport;

const makeResponse = (body: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => (body === null ? "" : JSON.stringify(body)),
});

describe("supabase store", () => {
  let fetchMock: Mock;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("upserts citizens on normalized phone with merge semantics", async () => {
    fetchMock.mockResolvedValueOnce(makeResponse(null, 201));
    const store = createSupabaseStore(config);

    const citizen = await store.upsertCitizen(profile);

    expect(citizen.normalizedPhone).toBe("2348000000000");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${config.url}/rest/v1/citizens?on_conflict=normalized_phone`);
    expect(init.method).toBe("POST");
    expect(init.headers.Prefer).toContain("resolution=merge-duplicates");
    const row = JSON.parse(init.body)[0];
    expect(row.normalized_phone).toBe("2348000000000");
    expect(row.profile.name).toBe("Test Citizen");
  });

  it("adds a report once and logs the voice event only when it was added", async () => {
    const store = createSupabaseStore(config);

    fetchMock.mockResolvedValueOnce(makeResponse([{ reference_id: report.referenceId }]));
    fetchMock.mockResolvedValueOnce(makeResponse(null, 201));
    const added = await store.addReport(report, { provider: "voiceflow" });
    expect(added).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe(`${config.url}/rest/v1/reports?on_conflict=reference_id`);
    expect(fetchMock.mock.calls[0][1].headers.Prefer).toContain("ignore-duplicates");
    expect(fetchMock.mock.calls[1][0]).toBe(`${config.url}/rest/v1/voice_intake_events`);

    fetchMock.mockClear();
    fetchMock.mockResolvedValueOnce(makeResponse([]));
    const duplicate = await store.addReport(report, { provider: "voiceflow" });
    expect(duplicate).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to re-deriving normalization when the exact phone match misses", async () => {
    const store = createSupabaseStore(config);
    const staleRow = {
      id: "citizen-legacy",
      name: "Test Citizen",
      phone: "0800 000 0000",
      normalized_phone: "08000000000",
      updated_at: "2026-07-01T00:00:00.000Z",
      profile: { ...profile, id: "citizen-legacy", normalizedPhone: "08000000000", updatedAt: "2026-07-01T00:00:00.000Z" },
    };

    fetchMock.mockResolvedValueOnce(makeResponse([]));
    fetchMock.mockResolvedValueOnce(makeResponse([staleRow]));

    const found = await store.findCitizenByPhone("+234 800 000 0000");
    expect(found?.id).toBe("citizen-legacy");
    expect(String(fetchMock.mock.calls[0][0])).toContain("normalized_phone=eq.2348000000000");
  });

  it("returns report payloads from phone-scoped listing", async () => {
    const store = createSupabaseStore(config);
    fetchMock.mockResolvedValueOnce(makeResponse([{ reference_id: report.referenceId, payload: report }]));

    const reports = await store.listReportsByPhone("+234 800 000 0000");
    expect(reports).toEqual([report]);
    expect(String(fetchMock.mock.calls[0][0])).toContain("reports?normalized_phone=eq.2348000000000");
  });
});
