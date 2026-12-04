// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { api } from '../api';
import { AllPapersPage } from './AllPapersPage';

vi.mock('../api', async useOriginal => ({ ...await useOriginal<typeof import('../api')>(), api: vi.fn() }));
vi.mock('../components/MindMap', () => ({ MindMap: () => <div data-testid="map-canvas" /> }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('browses a nested Zotero collection and assigns an unopened paper to a local collection', async () => {
  const localField = { id: 'local', name: 'Reading list', parentId: null };
  const collections = [
    { key: 'PARENT01', data: { name: 'Research' } },
    { key: 'CHILD001', data: { name: 'Methods', parentCollection: 'PARENT01' } },
  ];
  const remotePaper = { id: 'zotero:PAPER001', zoteroKey: 'PAPER001', title: 'Synced paper', source: 'ZOTERO', readingStatus: 'UNREAD', fieldIds: [] };
  vi.mocked(api).mockImplementation(async path => {
    if (path === '/fields') return [localField];
    if (path === '/zotero?view=collections') return { configured: true, collections, papers: [] };
    if (path === '/zotero/items/PAPER001/open') return { id: 'opened-paper' };
    if (path === '/articles/opened-paper/collections') return undefined;
    if (path.includes('zoteroCollection=CHILD001')) return [remotePaper];
    return [];
  });

  render(<MemoryRouter><AllPapersPage /></MemoryRouter>);
  const sidebar = screen.getByRole('navigation', { name: 'Paper collections' });
  const collapse = await within(sidebar).findByRole('button', { name: 'Collapse Research' });
  fireEvent.click(collapse);
  expect(within(sidebar).queryByRole('button', { name: 'Methods' })).toBeNull();
  fireEvent.click(within(sidebar).getByRole('button', { name: 'Expand Research' }));
  fireEvent.click(within(sidebar).getByRole('button', { name: 'Methods' }));
  const manage = await screen.findByRole('button', { name: 'Manage collections for Synced paper' });
  expect(screen.getByRole('heading', { name: 'Methods' })).toBeVisible();

  fireEvent.click(manage);
  const dialog = screen.getByRole('dialog', { name: 'Manage paper collections' });
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Reading list' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save collections' }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(api).toHaveBeenCalledWith('/zotero/items/PAPER001/open', { method: 'POST' });
  expect(api).toHaveBeenCalledWith('/articles/opened-paper/collections', {
    method: 'PATCH', body: JSON.stringify({ add: ['local'], remove: [] }),
  });
});

it('opens a collection project without leaving its papers and adds it to another folder', async () => {
  const localField = { id: 'local', name: 'Reading list', parentId: null };
  const assignment = { source: 'ZOTERO', id: 'CHILD001' };
  const project = { id: 1, title: 'Review project', collections: [assignment] };
  const otherProject = { id: 2, title: 'Unfiled project', collections: [] };
  const saved = { ...project, collections: [{ source: 'LOCAL', id: 'local' }, assignment] };
  const paper = { id: 'zotero:PAPER001', zoteroKey: 'PAPER001', title: 'Synced paper', source: 'ZOTERO', readingStatus: 'UNREAD', fieldIds: [] };
  vi.mocked(api).mockImplementation(async path => {
    if (path === '/fields') return [localField];
    if (path === '/zotero?view=collections') return { configured: true, papers: [], collections: [
      { key: 'CHILD001', data: { name: 'Methods' } },
      { key: 'SUBF0001', data: { name: 'Interviews', parentCollection: 'CHILD001' } },
    ] };
    if (path === '/library-mind-map') return [project, otherProject];
    if (path === '/library-mind-map/1') return { ...project, graph: { nodes: [], edges: [] }, papers: [] };
    if (path === '/library-mind-map/1/collections') return saved;
    if (path.includes('zoteroCollection=CHILD001')) return [paper];
    return [];
  });

  render(<MemoryRouter initialEntries={['/papers?zoteroCollection=CHILD001']}><AllPapersPage /></MemoryRouter>);
  const contents = await screen.findByRole('list', { name: 'Collection contents' });
  expect(within(contents).getByRole('button', { name: /Interviews/ })).toBeVisible();
  expect(within(contents).queryByRole('button', { name: /Unfiled project/ })).toBeNull();
  expect(await within(contents).findByRole('link', { name: /Synced paper/ })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Mind map projects' })).toBeNull();
  fireEvent.click(within(contents).getByRole('button', { name: /Review project/ }));
  expect(await screen.findByTestId('map-canvas')).toBeVisible();
  expect(screen.getByRole('link', { name: /Synced paper/ })).toBeVisible();

  fireEvent.click(screen.getByLabelText('Project actions'));
  fireEvent.click(screen.getByRole('button', { name: 'Manage project collections' }));
  const dialog = screen.getByRole('dialog', { name: 'Manage project collections' });
  expect(within(dialog).getByRole('checkbox', { name: 'Methods' })).toBeChecked();
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Reading list' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save collections' }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(api).toHaveBeenCalledWith('/library-mind-map/1/collections', {
    method: 'PATCH', body: JSON.stringify({ add: [{ id: 'local', source: 'LOCAL' }], remove: [] }),
  });
  const sidebar = screen.getByRole('navigation', { name: 'Paper collections' });
  expect(within(sidebar).getByRole('button', { name: 'Collapse Reading list' })).toBeVisible();

  const pane = screen.getByRole('region', { name: 'Methods' });
  pane.scrollTop = 320;
  fireEvent.click(within(contents).getByRole('button', { name: /Interviews/ }));
  expect(await screen.findByRole('heading', { name: 'Interviews' })).toBeVisible();
  expect(pane.scrollTop).toBe(0);
  expect(screen.queryByTestId('map-canvas')).toBeNull();
  fireEvent.click(within(sidebar).getByRole('button', { name: 'All Papers' }));
  const root = await screen.findByRole('list', { name: 'Collection contents' });
  expect(within(root).getByRole('button', { name: /Unfiled project/ })).toBeVisible();
  expect(within(root).getByRole('button', { name: /Methods/ })).toBeVisible();
  expect(within(root).queryByRole('button', { name: /Interviews/ })).toBeNull();
});

it('keeps the active collection while searching and postpones incomplete date filters', async () => {
  vi.mocked(api).mockImplementation(async path => {
    if (path === '/fields') return [{ id: 'local', name: 'Reading list', parentId: null }];
    if (path === '/zotero?view=collections') return { configured: false, collections: [], papers: [] };
    if (path.includes('q=attention') && path.includes('fieldId=local')) return [
      { id: 'paper', title: 'Attention study', source: 'LOCAL', readingStatus: 'READ', fieldIds: ['local'], authors: ['Ada Lee'], publicationYear: '2024' },
    ];
    return [];
  });
  render(<MemoryRouter initialEntries={['/papers?field=local']}><AllPapersPage /></MemoryRouter>);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search this view' }), { target: { value: 'attention' } });
  expect(await screen.findByRole('link', { name: /Attention study/ })).toBeVisible();
  expect(screen.getByText('Ada Lee · 2024')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Date' }), { target: { value: '2024-0' } });
  expect(screen.getByRole('textbox', { name: 'Date' })).toHaveAttribute('aria-invalid', 'true');
  fireEvent.change(screen.getByRole('textbox', { name: 'Date' }), { target: { value: '2024-02' } });
  await waitFor(() => expect(vi.mocked(api).mock.calls.some(([path]) => path.includes('date=2024-02&'))).toBe(true));
  expect(vi.mocked(api).mock.calls.some(([path]) => path.includes('date=2024-0&'))).toBe(false);
  expect(screen.getByRole('heading', { name: 'Reading list' })).toBeVisible();
});

it('opens a newly created collection in the library', async () => {
  const field = { id: 'new-folder', name: 'Reading queue', parentId: null };
  let created = false;
  vi.mocked(api).mockImplementation(async (path, options) => {
    if (path === '/fields' && options?.method === 'POST') {
      created = true;
      return field;
    }
    if (path === '/fields') return created ? [field] : [];
    if (path === '/zotero?view=collections') return { configured: false, collections: [], papers: [] };
    return [];
  });
  render(<MemoryRouter><AllPapersPage /></MemoryRouter>);
  const sidebar = screen.getByRole('navigation', { name: 'Paper collections' });
  fireEvent.click(within(sidebar).getByRole('button', { name: 'New collection' }));
  const dialog = screen.getByRole('dialog', { name: 'New collection' });
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Name' }), { target: { value: 'Reading queue' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save collection' }));
  expect(await screen.findByRole('heading', { name: 'Reading queue' })).toBeVisible();
  await waitFor(() => expect(api).toHaveBeenCalledWith(
    expect.stringContaining('fieldId=new-folder'), expect.objectContaining({ signal: expect.any(AbortSignal) }),
  ));
});

it.each(['LOCAL', 'ZOTERO'] as const)('opens a %s paper from the collection tree without leaving the library', async source => {
  const isZotero = source === 'ZOTERO';
  const articleId = 'paper-record';
  const row = {
    id: isZotero ? 'zotero:PAPER001' : articleId, zoteroKey: isZotero ? 'PAPER001' : undefined,
    title: 'Paper in collection', source, readingStatus: 'UNREAD', fieldIds: isZotero ? [] : ['folder'],
    zoteroCollections: isZotero ? ['CHILD001'] : [], authors: [], publicationYear: '',
  };
  vi.mocked(api).mockImplementation(async path => {
    if (path === '/fields') return [{ id: 'folder', name: 'Local methods', parentId: null }];
    if (path === '/zotero?view=collections') return { configured: isZotero, collections: isZotero ? [
      { key: 'CHILD001', data: { name: 'Zotero methods' } },
    ] : [], papers: [] };
    if (path === '/zotero/items/PAPER001/open') return { id: articleId };
    if (path === `/articles/${articleId}`) return {
      id: articleId, title: row.title, source, readingStatus: 'UNREAD', priority: 0,
      abstract: '<p>Visible research abstract.</p>', customFields: [], fields: [], authors: [], keywords: [],
      createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-01T00:00:00Z',
      nodes: [], edges: [], comments: [],
    };
    if (path.startsWith('/articles/catalog')) return [row];
    return [];
  });
  const collectionTitle = isZotero ? 'Zotero methods' : 'Local methods';
  render(<MemoryRouter initialEntries={['/papers']}><AllPapersPage /></MemoryRouter>);
  const sidebar = screen.getByRole('navigation', { name: 'Paper collections' });
  fireEvent.click(await within(sidebar).findByRole('link', { name: row.title }));
  const panel = await screen.findByRole('region', { name: 'Paper workspace' });
  expect(await within(panel).findByText('Visible research abstract.')).toBeVisible();
  expect(within(panel).getByRole('link', { name: 'Full page' })).toHaveAttribute('href', `/articles/${articleId}`);
  expect(screen.getByRole('heading', { name: collectionTitle })).toBeVisible();
  expect(within(sidebar).getByRole('link', { name: row.title })).toHaveAttribute('aria-current', 'true');
  fireEvent.click(within(panel).getByRole('button', { name: 'Close paper' }));
  expect(screen.queryByRole('region', { name: 'Paper workspace' })).toBeNull();
  const contents = screen.getByRole('list', { name: 'Collection contents' });
  fireEvent.click(within(contents).getByRole('link', { name: row.title }));
  expect(await screen.findByText('Visible research abstract.')).toBeVisible();
  if (isZotero) expect(api).toHaveBeenCalledWith('/zotero/items/PAPER001/open', expect.objectContaining({ method: 'POST' }));
});
