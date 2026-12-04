// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { ArticlePage } from './ArticlePage';
import { api } from '../api';

vi.mock('../api', async useOriginal => ({ ...await useOriginal<typeof import('../api')>(), api: vi.fn() }));
vi.mock('../components/MindMap', () => ({ MindMap: () => <div /> }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it.each(['LOCAL', 'ZOTERO'])('keeps content visible and lets users add and edit sections on %s papers', async source => {
  vi.mocked(api).mockImplementation(async path => {
    if (path === '/articles/paper') return {
      id: 'paper', source, title: 'Paper title', abstract: '<p>Visible abstract</p>', summary: 'Archived summary',
      scope: '<p><br></p>', readingStatus: 'UNREAD', priority: 0, fields: [], authors: [], keywords: [],
      customFields: [], nodes: [], comments: [], createdAt: '2026-01-01', updatedAt: '2026-01-01',
    };
    return [];
  });
  render(<MemoryRouter><ArticlePage articleId="paper" /></MemoryRouter>);

  expect(await screen.findByText('Visible abstract')).toBeVisible();
  expect(screen.queryByText('Archived summary')).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Scope' })).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Mind Map' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Fill empty fields' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Edit Abstract' }));
  expect(screen.getByRole('textbox', { name: 'Content' })).toHaveValue('Visible abstract');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  fireEvent.change(screen.getByRole('combobox', { name: 'Add section' }), { target: { value: 'scope' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Content' }), { target: { value: 'New scope' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save section' }));
  const scope = await screen.findByRole('region', { name: 'Scope' });
  expect(within(scope).getByText('New scope')).toBeVisible();
  expect(api).toHaveBeenCalledWith('/articles/paper/sections', expect.objectContaining({ method: 'PATCH' }));

  fireEvent.click(screen.getByRole('button', { name: 'Edit Scope' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Content' }), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save section' }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Scope' })).toBeNull());
});
