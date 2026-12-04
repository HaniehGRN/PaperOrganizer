import type { Request } from 'express';
import { AppError } from '../errors.js';

export function requireZoteroOrigin(req: Request) {
  const site = req.get('Sec-Fetch-Site');
  const origin = req.get('Origin');
  // Browser requests from sibling origins may share a host but have a different port.
  if (site === 'cross-site' || site === 'same-site' ||
      (origin && site !== 'same-origin' && URL.parse(origin)?.host !== req.get('Host'))) {
    throw new AppError(403, 'Open Paper Organizer directly to change or sync Zotero.');
  }
}
