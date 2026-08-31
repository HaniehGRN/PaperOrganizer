// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PaperForm } from './PaperForm';

describe('paper form',()=>{it('uses Date, Publication Date, and Record Type while removing legacy summary fields',()=>{render(<PaperForm fields={[]} onSave={vi.fn()} onCancel={vi.fn()}/>);expect(screen.getByLabelText('Record Type')).toBeTruthy();expect(screen.getByLabelText('Date').getAttribute('type')).toBe('date');expect(screen.getByLabelText('Publication Date').getAttribute('placeholder')).toBe('May 2025');expect(screen.queryByLabelText(/short title/i)).toBeNull();expect(screen.queryByLabelText(/^venue$/i)).toBeNull();expect(screen.queryByLabelText(/personal summary/i)).toBeNull();for(const label of ['Abstract','Scope','Key Claims','Limitations','Future Work','Interesting to Me'])expect(screen.getByLabelText(label)).toBeTruthy();expect(screen.getByRole('button',{name:'Add Custom Field'})).toBeTruthy()})});
