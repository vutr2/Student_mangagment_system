import { describe, it, expect } from 'vitest';
import { slugify } from '@/lib/slugify';

describe('slugify', () => {
  it('strips Vietnamese diacritics', () => {
    expect(slugify('Trung tâm Anh ngữ ABC')).toBe('trung-tam-anh-ngu-abc');
  });

  it('handles đ/Đ which do not decompose under NFD', () => {
    expect(slugify('Đông Á English Center')).toBe('dong-a-english-center');
  });

  it('collapses repeated separators and trims edges', () => {
    expect(slugify('  Multiple   Spaces  ')).toBe('multiple-spaces');
  });
});
