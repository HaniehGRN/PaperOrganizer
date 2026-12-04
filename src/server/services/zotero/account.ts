import { prisma } from '../../db.js';
import { AppError } from '../../errors.js';
import { accountFromApiKey, zoteroUserId, type ZoteroAccount } from './api.js';

const connectionId = 1;
let updating = false;

export async function zoteroCredentials(): Promise<ZoteroAccount | null> {
  const stored = await prisma.zoteroConnection.findUnique({
    where: { id: connectionId }, select: { userId: true, key: true },
  });
  if (stored) return stored;
  const userId = zoteroUserId.safeParse(process.env.ZOTERO_USER_ID?.trim());
  const key = process.env.ZOTERO_API_KEY?.trim();
  return userId.success && key ? { userId: userId.data, key } : null;
}

// Serialize sync and account changes so a sync always belongs to the selected account.
export async function withZoteroOperation<T>(action: () => Promise<T>): Promise<T> {
  if (updating) throw new AppError(409, 'A Zotero connection or sync is already in progress.');
  updating = true;
  try {
    return await action();
  } finally {
    updating = false;
  }
}

async function saveAccount(account: ZoteroAccount) {
  await prisma.zoteroConnection.upsert({
    where: { id: connectionId }, create: { id: connectionId, ...account }, update: account,
  });
  return account;
}

export function connectWithApiKey(key: string) {
  return withZoteroOperation(async () => saveAccount(await accountFromApiKey(key)));
}

export function saveOAuthAccount(account: ZoteroAccount) {
  return withZoteroOperation(() => saveAccount(account));
}
