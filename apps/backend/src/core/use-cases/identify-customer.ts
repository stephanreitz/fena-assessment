import type { Queryable } from '../ports/database';
import { findCustomerByEmail, type CustomerRecord } from '../persistence/catalogue';

export type IdentifyCustomerResult =
  { ok: true; customer: CustomerRecord } | { ok: false; code: 'CUSTOMER_NOT_FOUND' };

/** The email stands in for authentication: it identifies an existing customer or nobody. */
export async function identifyCustomer(
  db: Queryable,
  email: string,
): Promise<IdentifyCustomerResult> {
  const customer = await findCustomerByEmail(db, email);
  return customer ? { ok: true, customer } : { ok: false, code: 'CUSTOMER_NOT_FOUND' };
}
