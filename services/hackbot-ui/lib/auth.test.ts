import { afterEach, beforeEach, expect, it, vi } from "vitest";

const ORIGIN = "http://localhost:3000";

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_URL", ORIGIN);
  vi.stubEnv("BETTER_AUTH_SECRET", "a-secret-that-only-this-test-uses-123");
  vi.stubEnv("GOOGLE_CLIENT_ID", "client-id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "client-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function idToken(claims: Record<string, unknown>): string {
  const encode = (part: unknown) =>
    Buffer.from(JSON.stringify(part)).toString("base64url");
  return `${encode({ alg: "RS256" })}.${encode(claims)}.signature`;
}

function cookies(...responses: Response[]): string {
  return responses
    .flatMap((response) => response.headers.getSetCookie())
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

// mapProfileToUser returns only the Google ID: better-auth adds the rest.
it("keeps the name from Google in the session", async () => {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: "https://accounts.google.com",
    aud: "client-id",
    sub: "108372044321234567890",
    hd: "mozilla.com",
    email: "dev@mozilla.com",
    email_verified: true,
    name: "José Dev",
    iat: now,
    exp: now + 3600,
  };
  // The only request of the sign-in: the code for Google's tokens.
  vi.stubGlobal("fetch", async () =>
    Response.json({
      access_token: "access-token",
      id_token: idToken(claims),
      token_type: "Bearer",
      expires_in: 3600,
    })
  );
  // Imported here because it reads the environment.
  const { auth } = await import("./auth");

  const signIn = await auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN },
      body: JSON.stringify({ provider: "google", callbackURL: "/" }),
    })
  );
  const googleUrl = new URL((await signIn.json()).url);
  const callback = await auth.handler(
    new Request(
      `${ORIGIN}/api/auth/callback/google?code=code&state=${googleUrl.searchParams.get(
        "state"
      )}`,
      { headers: { Cookie: cookies(signIn) } }
    )
  );

  const session = await auth.api.getSession({
    headers: new Headers({ Cookie: cookies(callback) }),
  });
  expect(session?.user).toMatchObject({
    name: "José Dev",
    email: "dev@mozilla.com",
    googleId: "108372044321234567890",
  });
});
