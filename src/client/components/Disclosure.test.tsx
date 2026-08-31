// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useState } from 'react';
import { Disclosure } from './Disclosure';

function Example(){const [open,setOpen]=useState(false);return <Disclosure id="abstract" title="Abstract" open={open} onToggle={()=>setOpen(value=>!value)}><p>Section content</p></Disclosure>}
describe('article disclosure',()=>{it('starts collapsed and toggles with its keyboard-compatible button',()=>{render(<Example/>);const button=screen.getByRole('button',{name:'Abstract'}),panel=screen.getByText('Section content').parentElement!;expect(button.getAttribute('aria-expanded')).toBe('false');expect(panel.hasAttribute('hidden')).toBe(true);fireEvent.click(button);expect(button.getAttribute('aria-expanded')).toBe('true');expect(panel.hasAttribute('hidden')).toBe(false);fireEvent.keyDown(button,{key:'Enter'});fireEvent.click(button);expect(button.getAttribute('aria-expanded')).toBe('false')})});
