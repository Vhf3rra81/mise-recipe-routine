import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./auth";

const cloud = vi.hoisted(() => ({
  deadline: "",
  role: true,
  listener: (_event: string) => {},
  signOut: vi.fn(async () => ({ error: null })),
  signUp: vi.fn(async (_input: unknown) => ({ error: null })),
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
      signUp: cloud.signUp,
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
    localStorage.clear();
    window.history.replaceState(null, "", "/");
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
  it("keeps recovery outside the kitchen and admin password-session expiry", async () => {
    cloud.deadline = "";
    window.history.replaceState(null, "", "/reset-password#type=recovery&access_token=test-only");
    await mount();
    expect(observed?.recovery).toBe(true);
    expect(observed?.user).toBeNull();
    expect(observed?.canWrite()).toBe(false);
    expect(cloud.signOut).not.toHaveBeenCalled();
    window.history.replaceState(null, "", "/");
  });
  it("revokes kitchen UI access when a recovery event arrives", async () => {
    await mount();
    await act(async () => { cloud.listener("PASSWORD_RECOVERY"); vi.advanceTimersByTime(0); });
    expect(observed?.recovery).toBe(true);
    expect(observed?.user).toBeNull();
    expect(observed?.canWrite()).toBe(false);
    expect(cloud.signOut).not.toHaveBeenCalled();
  });

  it("restores recovery isolation on reload after the token hash is cleared", async () => {
    localStorage.setItem("mise-password-recovery-user", "test-user");
    await mount();
    expect(observed?.recovery).toBe(true);
    expect(observed?.canWrite()).toBe(false);
    cleanup();
    await mount();
    expect(observed?.recovery).toBe(true);
    expect(observed?.user).toBeNull();
    expect(cloud.signOut).not.toHaveBeenCalled();
    await act(async () => { await observed?.signOut(); });
    expect(localStorage.getItem("mise-password-recovery-user")).toBeNull();
  });

});

it("marks self-registered accounts for their first-use guide", async () => {
  await mount();
  await observed?.signUp("Maria", "Silva", "new@example.com", "test-password");
  expect(cloud.signUp).toHaveBeenCalledWith(expect.objectContaining({
    options: expect.objectContaining({ data: expect.objectContaining({ mise_guide_pending: true }) }),
  }));
  cleanup();
});
