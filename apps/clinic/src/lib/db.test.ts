import { expect, it, vi } from 'vitest';
import { pool } from './db';

it('a dropped idle connection is logged in one line, not thrown', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => pool().emit('error', new Error('terminating connection'), {} as never)).not.toThrow();
  expect(log).toHaveBeenCalledWith('idle database connection lost: terminating connection');
  log.mockRestore();
});
