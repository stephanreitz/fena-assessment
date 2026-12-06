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

/** Email stand-in for the authenticated customer (A-01), kept in the browser. */
export function useSession() {
  const [email, setEmailState] = useState<string | null>(() =>
    typeof localStorage === 'undefined' ? null : readEmail(),
  );
  const [identity, setIdentityState] = useState<StoredIdentity | null>(() =>
    typeof localStorage === 'undefined' ? null : readIdentity(),
  );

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
    setEmailState(normalized);
    setIdentityState({ email: normalized, ...nextIdentity });
  }, []);

  const clear = useCallback(() => {
    setEmailState(null);
    setIdentityState(null);
  }, []);

  return { email, identity, identify, clear };
}
