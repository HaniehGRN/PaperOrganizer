// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { api } from '../../api';
import { ZoteroLibrary } from '../ZoteroLibrary';

vi.mock('../../api', async useOriginal => ({ ...await useOriginal<typeof import('../../api')>(), api: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('connects from a fresh install and starts the first sync', async () => {
  const empty = { configured: false, oauthAvailable: false, userId: null, syncedAt: null, papers: [], collections: [] };
  const connected = { ...empty, configured: true, userId: '123' };
  vi.mocked(api).mockImplementation(async path => {
    if (path === '/zotero/connection') return connected;
    if (path === '/zotero/sync') return {
      ...connected, syncedAt: '2026-01-01T10:00:00Z',
      papers: [{ key: 'PAPER001', data: { title: 'Imported paper', collections: [] } }],
    };
    return empty;
  });
  render(<MemoryRouter><ZoteroLibrary /></MemoryRouter>);
  const input = await screen.findByLabelText('Zotero API key');
  expect(input).toHaveAttribute('type', 'password');
  fireEvent.change(input, { target: { value: 'sample-zotero-key' } });
  fireEvent.click(screen.getByRole('button', { name: 'Connect and sync' }));
  expect(await screen.findByRole('link', { name: /Imported paper/ })).toBeVisible();
  expect(api).toHaveBeenCalledWith('/zotero/connection', {
    method: 'PUT', body: JSON.stringify({ key: 'sample-zotero-key' }),
  });
  expect(api).toHaveBeenCalledWith('/zotero/sync', { method: 'POST' });
});
