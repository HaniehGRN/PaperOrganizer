import { describe, expect, it } from 'vitest';
import { sanitizeRichText } from './richText.js';

describe('mind-map rich text sanitization',()=>{
 it('preserves paragraphs, bold text, and nested bullet lists',()=>{
  expect(sanitizeRichText('<p>Hello <strong>world</strong></p><ul><li>One<ul><li>Nested</li></ul></li></ul>')).toContain('<strong>world</strong>');
  expect(sanitizeRichText('<ul><li>One<ul><li>Nested</li></ul></li></ul>')).toContain('<li>Nested</li>');
 });
 it('removes scripts, event handlers, links, and unsafe markup',()=>{
  const safe=sanitizeRichText('<p onclick="alert(1)">Safe<script>alert(1)</script><iframe src="x"></iframe><a href="javascript:alert(1)">link</a></p>')??'';
  expect(safe).toContain('Safe');expect(safe).not.toMatch(/script|onclick|iframe|href/i);
 });
 it('converts existing plain text into safe paragraphs and line breaks',()=>expect(sanitizeRichText('Line one\nLine two')).toBe('<p>Line one<br />Line two</p>'));
});
