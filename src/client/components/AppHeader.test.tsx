// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppHeader } from './AppHeader';

describe('application navigation',()=>{it('opens an accessible menu with dedicated routes and closes on Escape',()=>{render(<MemoryRouter><AppHeader/></MemoryRouter>);const trigger=screen.getByRole('button',{name:/menu/i});fireEvent.click(trigger);expect(screen.getByRole('menuitem',{name:'All Papers'}).getAttribute('href')).toBe('/papers');expect(screen.getByRole('menuitem',{name:'Search'}).getAttribute('href')).toBe('/search');expect(screen.getByRole('menuitem',{name:'Backup & Restore'}).getAttribute('href')).toBe('/backup');fireEvent.keyDown(document,{key:'Escape'});expect(screen.queryByRole('menu')).toBeNull()})});
