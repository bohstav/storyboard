import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";

export interface SessionData {
  isLoggedIn: boolean;
  userId?: string;
}

const DEFAULT_SECRET = "change-me-to-a-random-32-char-string!!";
const secret = process.env.SESSION_SECRET || DEFAULT_SECRET;

if (secret === DEFAULT_SECRET && process.env.NODE_ENV === "production") {
  console.error(
    "[SECURITY] SESSION_SECRET is using the default value. Set a random 32+ character secret in production."
  );
}

const sessionOptions: SessionOptions = {
  password: secret,
  cookieName: "storyboard-session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax" as const,
  },
};

export async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}

export async function isAuthenticated(): Promise<boolean> {
  const session = await getSession();
  return session.isLoggedIn === true;
}
