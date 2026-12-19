/**
 * PROTOTYPE ONLY. Production must use server-side authentication (for example
 * Supabase Auth or a FastAPI auth service) with hashed passwords, MFA for
 * privileged accounts, and secure sessions. Never store passwords in localStorage.
 */

import type { UserSession } from '../types/medical.ts';
import { SAFETY_COPY } from './safety.ts';
import { deleteAllUserScopedData } from './storage.ts';
import { getSupabaseClient } from './supabase.ts';

const ACCOUNTS_KEY = 'mra:accounts';
const SESSION_KEY = 'mra:session';

export const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
export const INACTIVITY_WARNING_MS = 28 * 60 * 1000; // warn 2 minutes before sign-out

interface LocalAccountRecord {
  userId: string;
  email: string;
  saltHex: string;
  digestHex: string; // Salted SHA-256 verifier only; never stores plaintext password
  createdAt: string;
  privacyAgreedAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function deriveVerifier(password: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${saltHex}:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(hashBuffer));
  }
  let hash = 2166136261;
  for (let i = 0; i < data.length; i += 1) {
    hash ^= data[i];
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function readAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: LocalAccountRecord[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function readSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserSession>;
    if (!parsed.userId || !parsed.email || !parsed.startedAt) return null;
    const session: UserSession = {
      userId: parsed.userId,
      email: parsed.email,
      isGuest: Boolean(parsed.isGuest),
      startedAt: parsed.startedAt,
      lastActivityAt: parsed.lastActivityAt || parsed.startedAt,
    };
    const elapsed = Date.now() - new Date(session.lastActivityAt).getTime();
    if (elapsed > INACTIVITY_TIMEOUT_MS) {
      clearSession();
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function restoreActiveSession(): Promise<UserSession | null> {
  const local = readSession();
  const supabase = getSupabaseClient();
  if (!supabase) return local;
  if (local && (local.isGuest || local.userId === 'demo_local_user')) {
    return local;
  }
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (user && user.email) {
    const now = new Date().toISOString();
    const session: UserSession = {
      userId: user.id,
      email: user.email,
      isGuest: false,
      startedAt: local?.userId === user.id ? local.startedAt : now,
      lastActivityAt: now,
    };
    persistSession(session);
    return session;
  }
  return local;
}

function persistSession(session: UserSession): void {
  // Store ONLY userId, email, guest flag, and timestamps. Never passwords or secrets.
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      userId: session.userId,
      email: session.email,
      isGuest: session.isGuest,
      startedAt: session.startedAt,
      lastActivityAt: session.lastActivityAt,
    }),
  );
}

export function touchSessionActivity(session: UserSession): UserSession {
  const updated: UserSession = {
    ...session,
    lastActivityAt: new Date().toISOString(),
  };
  persistSession(updated);
  return updated;
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
  const supabase = getSupabaseClient();
  if (supabase) {
    void supabase.auth.signOut();
  }
}

export async function createAccount(params: {
  email: string;
  password: string;
  confirmPassword: string;
  privacyAccepted: boolean;
}): Promise<
  | { ok: true; session: UserSession }
  | { ok: false; error: string; infoOnly?: boolean }
> {
  const normalizedEmail = params.email.trim().toLowerCase();

  if (!isValidEmail(normalizedEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (params.password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  if (params.password !== params.confirmPassword) {
    return { ok: false, error: 'Passwords do not match.' };
  }
  if (!params.privacyAccepted) {
    return { ok: false, error: 'Please agree to the privacy notice to create an account.' };
  }

  // Use Supabase Auth when configured
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: params.password,
    });
    if (error) {
      return {
        ok: false,
        error: 'Unable to create account with these details. Try signing in instead.',
      };
    }
    if (data.user && !data.session) {
      return {
        ok: false,
        infoOnly: true,
        error:
          'Account created. Check your email to confirm your address, then sign in.',
      };
    }
    if (data.user && data.session) {
      const now = new Date().toISOString();
      const session: UserSession = {
        userId: data.user.id,
        email: data.user.email || normalizedEmail,
        isGuest: false,
        startedAt: now,
        lastActivityAt: now,
      };
      persistSession(session);
      return { ok: true, session };
    }
  }

  // Local prototype fallback
  const accounts = readAccounts();
  if (accounts.some((a) => a.email === normalizedEmail)) {
    return {
      ok: false,
      error: 'An account with this email could not be created. Try signing in instead.',
    };
  }

  const saltBytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(saltBytes);
  } else {
    for (let i = 0; i < saltBytes.length; i += 1) {
      saltBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const saltHex = bytesToHex(saltBytes);
  const digestHex = await deriveVerifier(params.password, saltHex);
  const now = new Date().toISOString();
  const userId = generateId('usr');

  accounts.push({
    userId,
    email: normalizedEmail,
    saltHex,
    digestHex,
    createdAt: now,
    privacyAgreedAt: now,
  });
  writeAccounts(accounts);

  const session: UserSession = {
    userId,
    email: normalizedEmail,
    isGuest: false,
    startedAt: now,
    lastActivityAt: now,
  };
  persistSession(session);
  return { ok: true, session };
}

export async function signInWithEmail(params: {
  email: string;
  password: string;
}): Promise<{ ok: true; session: UserSession } | { ok: false; error: string }> {
  const normalizedEmail = params.email.trim().toLowerCase();

  if (!isValidEmail(normalizedEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (params.password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }

  // Use Supabase Auth when configured
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: params.password,
    });
    if (error || !data.user) {
      return { ok: false, error: SAFETY_COPY.loginGenericError };
    }
    const now = new Date().toISOString();
    const session: UserSession = {
      userId: data.user.id,
      email: data.user.email || normalizedEmail,
      isGuest: false,
      startedAt: now,
      lastActivityAt: now,
    };
    persistSession(session);
    return { ok: true, session };
  }

  // Local prototype fallback
  const accounts = readAccounts();
  const account = accounts.find((a) => a.email === normalizedEmail);
  if (!account) {
    await deriveVerifier(params.password, '00000000000000000000000000000000');
    return { ok: false, error: SAFETY_COPY.loginGenericError };
  }

  const digestHex = await deriveVerifier(params.password, account.saltHex);
  if (digestHex !== account.digestHex) {
    return { ok: false, error: SAFETY_COPY.loginGenericError };
  }

  const now = new Date().toISOString();
  const session: UserSession = {
    userId: account.userId,
    email: account.email,
    isGuest: false,
    startedAt: now,
    lastActivityAt: now,
  };
  persistSession(session);
  return { ok: true, session };
}

export function startDemoSession(): UserSession {
  const now = new Date().toISOString();
  const demoUserId = 'demo_local_user';
  const session: UserSession = {
    userId: demoUserId,
    email: 'demo@example.com',
    isGuest: false,
    startedAt: now,
    lastActivityAt: now,
  };
  persistSession(session);
  return session;
}

export function startGuestSession(): UserSession {
  const now = new Date().toISOString();
  const session: UserSession = {
    userId: generateId('guest'),
    email: 'Guest session',
    isGuest: true,
    startedAt: now,
    lastActivityAt: now,
  };
  persistSession(session);
  return session;
}

export function deleteAccountAndData(userId: string): void {
  const remaining = readAccounts().filter((a) => a.userId !== userId);
  writeAccounts(remaining);
  deleteAllUserScopedData(userId);
  clearSession();
}
