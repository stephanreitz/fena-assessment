import { useCallback, useEffect, useState } from 'react';
import type { CustomerIdentity } from './api';

const EMAIL_KEY = 'fena.customerEmail';
const IDENTITY_KEY = 'fena.customerIdentity';

type StoredIdentity = CustomerIdentity & { email: string };

function readEmail(): string | null {
  try {
    return localStorage.getItem(EMAIL_KEY);
  } catch {
    return null;
  }
}

function readIdentity(): StoredIdentity | null {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredIdentity;
  } catch {
    return null;
  }
}

function clearStorage() {
  try {
    localStorage.removeItem(EMAIL_KEY);
    localStorage.removeItem(IDENTITY_KEY);
  } catch {
    /* ignore quota / private mode */
  }
}

/** Only keep a session when email and identity agree; otherwise wipe both. */
function loadConsistentSession(): {
  email: string | null;
  identity: StoredIdentity | null;
} {
  if (typeof localStorage === 'undefined') return { email: null, identity: null };
  const email = readEmail();
  const identity = readIdentity();
  if (email && identity && identity.email === email) return { email, identity };
  clearStorage();
  return { email: null, identity: null };
}

/** Email stand-in for the authenticated customer (A-01), kept in the browser. */
export function useSession() {
  const [session, setSession] = useState(loadConsistentSession);
  const { email, identity } = session;

  useEffect(() => {
    if (email) localStorage.setItem(EMAIL_KEY, email);
    else localStorage.removeItem(EMAIL_KEY);
  }, [email]);

  useEffect(() => {
    if (identity) localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
    else localStorage.removeItem(IDENTITY_KEY);
  }, [identity]);

  const identify = useCallback((nextEmail: string, nextIdentity: CustomerIdentity) => {
    const normalized = nextEmail.trim().toLowerCase();
    setSession({ email: normalized, identity: { email: normalized, ...nextIdentity } });
  }, []);

  const clear = useCallback(() => {
    setSession({ email: null, identity: null });
  }, []);

  return { email, identity, identify, clear };
}
