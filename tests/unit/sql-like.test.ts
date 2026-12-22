import { describe, expect, it } from 'vitest';
import { containsPattern, escapeLikePattern } from '@/lib/sql-like';

describe('escapeLikePattern', () => {
  it('leaves ordinary Latin and Arabic text unchanged', () => {
    expect(escapeLikePattern('fath al-bari')).toBe('fath al-bari');
    expect(escapeLikePattern('الفقه')).toBe('الفقه');
  });

  it('escapes wildcards and the escape character', () => {
    expect(escapeLikePattern('100%')).toBe('100\\%');
    expect(escapeLikePattern('a_b')).toBe('a\\_b');
    expect(escapeLikePattern('c:\\path')).toBe('c:\\\\path');
  });

  it('wraps the escaped input for a contains match', () => {
    expect(containsPattern('%_')).toBe('%\\%\\_%');
  });
});
