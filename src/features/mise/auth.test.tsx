import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./auth";

const cloud = vi.hoisted(() => ({
  deadline: "",
  role: true,
  listener: (_event: string) => {},
  signOut: vi.fn(async () => ({ error: null })),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: async () => ({
        data: { user: { id: "test-user", email: "admin@example.com" } },
        error: null,
      }),
      onAuthStateChange: (callback: (event: string) => void) => {
        cloud.listener = callback;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      signOut: cloud.signOut,
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
          eq: () => ({
            maybeSingle: async () => ({ data: cloud.role ? { role: "admin" } : null, error: null }),
          }),
        }),
      }),
    }),
    rpc: async (name: string) => ({ data: name === "my_section" ? null : cloud.deadline || null, error: null }),
  },
}));

let observed: ReturnType<typeof useAuth> | undefined;
function Probe() {
  observed = useAuth();
  return null;
}
async function mount() {
  await act(async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
  });
}

describe("Cloud-verified administrator session", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-28T22:00:00Z"));
    cloud.deadline = "2026-11-28T23:00:00Z";
    cloud.role = true;
    cloud.signOut.mockClear();
    observed = undefined;
    sessionStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("restores the verified admin session on reopening without resetting its deadline", async () => {
    await mount();
    expect(observed?.admin).toBe(true);
    await act(async () => {
      vi.advanceTimersByTime(1_800_000);
    });
    cleanup();
    await mount();
    expect(observed?.canWrite()).toBe(true);
    await act(async () => {
      vi.advanceTimersByTime(1_800_000);
    });
    expect(observed?.user).toBeNull();
    expect(observed?.canWrite()).toBe(false);
    expect(cloud.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("does not extend the hour when Cloud refreshes the token", async () => {
    await mount();
    await act(async () => {
      vi.advanceTimersByTime(3_599_000);
      cloud.listener("TOKEN_REFRESHED");
      vi.advanceTimersByTime(0);
    });
    expect(observed?.admin).toBe(true);
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    expect(observed?.admin).toBe(false);
    expect(observed?.canWrite()).toBe(false);
  });

  it("rejects admin restoration when Cloud reports no valid password session", async () => {
    cloud.deadline = "";
    await mount();
    expect(observed?.user).toBeNull();
    expect(observed?.admin).toBe(false);
    expect(observed?.canWrite()).toBe(false);
  });

  it("leaves ordinary users outside the admin-only one-hour limit", async () => {
    cloud.role = false;
    await mount();
    await act(async () => {
      vi.advanceTimersByTime(3_600_000);
    });
    expect(observed?.user?.id).toBe("test-user");
    expect(observed?.admin).toBe(false);
    expect(observed?.canWrite()).toBe(true);
  });
});
