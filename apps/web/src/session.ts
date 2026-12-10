import { useCallback, useEffect, useState } from 'react';
import type { CustomerIdentity } from './api';

const SESSION_KEY = 'fena.session';

type StoredIdentity = CustomerIdentity & { email: string };

function readSession(): StoredIdentity | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredIdentity>;
    return typeof parsed.email === 'string' && parsed.orderCurrency && parsed.deliveryCountry
      ? (parsed as StoredIdentity)
      : null;
  } catch {
    return null;
  }
}

/** Email stand-in for the authenticated customer, kept in the browser under one key. */
export function useSession() {
  const [identity, setIdentity] = useState<StoredIdentity | null>(() =>
    typeof localStorage === 'undefined' ? null : readSession(),
  );

  useEffect(() => {
    if (identity) localStorage.setItem(SESSION_KEY, JSON.stringify(identity));
    else localStorage.removeItem(SESSION_KEY);
  }, [identity]);

  const identify = useCallback((email: string, next: CustomerIdentity) => {
    setIdentity({ ...next, email: email.trim().toLowerCase() });
  }, []);

  const clear = useCallback(() => setIdentity(null), []);

  return { email: identity?.email ?? null, identity, identify, clear };
}
