// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PaperForm } from './PaperForm';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function renderForm() {
 return render(<PaperForm fields={[]} onSave={vi.fn()} onCancel={vi.fn()}/>);
}

describe('paper form', () => {
 it('shows the nine main fields and adds optional fields on demand', () => {
  renderForm();
  for (const name of ['Title', /Authors/, 'Record Type', 'Publication Date', 'Reading status', 'Priority', 'DOI', /Keywords/]) {
   expect(screen.getByLabelText(name)).toBeTruthy();
  }
  fireEvent.click(screen.getByText('Collections', { selector: 'summary' }));
  expect(screen.getByRole('group', { name: 'Collections' })).toBeTruthy();
  for (const name of ['Summary', 'Date', 'External URL', 'Abstract', 'Scope', 'Limitations', 'Future Work', 'General Notes']) {
   expect(screen.queryByLabelText(name)).toBeNull();
  }
  fireEvent.change(screen.getByLabelText('Add a field'), { target: { value: 'abstract' } });
  expect(screen.getByLabelText('Abstract')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Add a field'), { target: { value: 'custom' } });
  expect(screen.getByLabelText('Field name')).toBeTruthy();
 });

 it('fills fields automatically after PDF extraction and preserves manual entries', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: {
   suggestions: { title: 'A study of networks', authorNames: 'Alice Smith', doi: '10.1234/abc', abstract: 'A source abstract.' },
   hasText: true, pages: 8, characters: 4000, warnings: [],
  } }) }));
  renderForm();
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My edited title' } });
  fireEvent.change(screen.getByLabelText('Choose article PDF'), { target: { files: [new File(['%PDF-1.4'], 'paper.pdf', { type: 'application/pdf' })] } });
  await waitFor(() => expect((screen.getByLabelText('DOI') as HTMLInputElement).value).toBe('10.1234/abc'));
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('My edited title');
  expect((screen.getByLabelText(/Authors/) as HTMLInputElement).value).toBe('Alice Smith');
  expect(screen.queryByRole('button', { name: 'Use extracted fields' })).toBeNull();
  expect(screen.queryByLabelText('Abstract')).toBeNull();
  fireEvent.change(screen.getByLabelText('Add a field'), { target: { value: 'abstract' } });
  expect((screen.getByLabelText('Abstract') as HTMLTextAreaElement).value).toBe('A source abstract.');
  fireEvent.change(screen.getByLabelText('DOI'), { target: { value: '10.1234/revised' } });
  fireEvent.click(screen.getByRole('button', { name: 'Remove PDF' }));
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('My edited title');
  expect((screen.getByLabelText('DOI') as HTMLInputElement).value).toBe('10.1234/revised');
  expect((screen.getByLabelText('Abstract') as HTMLTextAreaElement).value).toBe('');
 });
});
