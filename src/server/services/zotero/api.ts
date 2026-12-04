import { z } from 'zod';
import { AppError } from '../../errors.js';

export const zoteroUserId = z.union([
  z.string().regex(/^[1-9]\d{0,19}$/),
  z.number().int().positive().safe().transform(String),
]);
export type ZoteroAccount = { userId: string; key: string };

async function request(path: string, key: string, query?: URLSearchParams) {
  const url = new URL(path, 'https://api.zotero.org');
  if (query) url.search = query.toString();
  const response = await fetch(url, {
    headers: { 'Zotero-API-Key': key, 'Zotero-API-Version': '3' },
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  }).catch(() => { throw new AppError(502, 'Could not reach Zotero. Check your internet connection and try again.'); });

  if ([401, 403].includes(response.status)) {
    throw new AppError(403, 'Zotero rejected the API key. Check that the key is active and can read your personal library.');
  }
  if (response.status === 429) throw new AppError(429, 'Zotero is limiting requests. Wait a moment and try again.');
  if (!response.ok) throw new AppError(502, `Zotero returned HTTP ${response.status}. Try again.`);
  return response;
}

const keyDetails = z.object({
  userID: zoteroUserId,
  access: z.object({ user: z.object({ library: z.boolean().optional() }).optional() }),
});

export async function accountFromApiKey(key: string): Promise<ZoteroAccount> {
  const response = await request('/keys/current', key);
  const parsed = keyDetails.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new AppError(502, 'Zotero could not verify the account for this key.');
  if (!parsed.data.access.user?.library) {
    throw new AppError(403, 'Enable personal library read access for this key in Zotero, then try again.');
  }
  return { userId: parsed.data.userID, key };
}

export async function downloadPages<T extends { key: string }>(
  account: ZoteroAccount, resource: 'items/top' | 'collections', schema: z.ZodType<T, z.ZodTypeDef, unknown>,
) {
  const records = new Map<string, T>();
  const pageSchema = z.array(schema);
  let start = 0;
  let version: string | null = null;
  let expectedTotal: number | undefined;
  while (true) {
    const query = new URLSearchParams({
      start: String(start), limit: '100', format: 'json',
      sort: resource === 'collections' ? 'title' : 'dateAdded', direction: 'asc',
    });
    const response = await request(`/users/${account.userId}/${resource}`, account.key, query);
    const currentVersion = response.headers.get('Last-Modified-Version');
    const total = Number(response.headers.get('Total-Results') ?? NaN);
    if (!Number.isSafeInteger(total) || total < 0) throw new AppError(502, 'Zotero returned an invalid result count.');
    if (start > 0 && (currentVersion !== version || expectedTotal !== total)) {
      throw new AppError(409, 'The Zotero library changed during sync. Try syncing again.');
    }
    version = currentVersion;
    expectedTotal = total;
    const parsed = pageSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success || (!parsed.data.length && start < total)) {
      throw new AppError(502, 'Zotero returned an incomplete or invalid library page.');
    }
    for (const entry of parsed.data) records.set(entry.key, entry);
    start += parsed.data.length;
    if (start >= total) break;
  }
  // Reject duplicate or missing records before replacing the local snapshot.
  if (records.size !== expectedTotal) throw new AppError(409, 'Zotero sent an incomplete snapshot. Try syncing again.');
  return { records: [...records.values()], version };
}
