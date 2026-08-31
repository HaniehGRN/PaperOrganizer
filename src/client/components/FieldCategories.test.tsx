// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Field } from '../types';
import { FieldCategories, SubfieldNavigation } from './FieldCategories';

const field=(id:string,name:string,parentId:string|null,children=0):Field=>({id,name,parentId,description:null,displayOrder:0,createdAt:'',updatedAt:'',_count:{articles:0,children}});
const root=field('root','Root field',null,1),child=field('child','Nested field','root');
describe('category navigation',()=>{it('shows only root categories in the overview',()=>{render(<FieldCategories fields={[root,child]} selected={null} onSelect={vi.fn()} onAdd={vi.fn()} onEdit={vi.fn()}/>);expect(screen.getByText('Root field')).toBeTruthy();expect(screen.queryByText('Nested field')).toBeNull()});it('shows root, current, and immediate subcategory controls in the folder panel',()=>{render(<SubfieldNavigation fields={[root,child]} parent={root} onSelect={vi.fn()} onAdd={vi.fn()} onEdit={vi.fn()}/>);expect(screen.getByText('Root Categories')).toBeTruthy();expect(screen.getByText('Current Category')).toBeTruthy();expect(screen.getByText('Nested field')).toBeTruthy();expect(screen.getByRole('button',{name:'Add Subcategory'})).toBeTruthy()})});
