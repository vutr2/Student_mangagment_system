import { vi } from 'vitest';

// Builds a chainable Supabase-like mock. `queue` holds one { data, error }
// entry per terminal call (.single() / .maybeSingle() / awaiting the chain
// directly), consumed in call order — mirrors the sequence of
// supabaseAdmin.from(...) calls the route under test makes.
export function createSupabaseMock(queue) {
  let i = 0;
  const calls = [];
  const next = () => {
    if (i >= queue.length) {
      throw new Error(`supabaseAdmin mock: no queued response for call #${i + 1} (only ${queue.length} queued)`);
    }
    return queue[i++];
  };

  function makeChain(table) {
    const chain = {};
    const methods = ['select', 'insert', 'update', 'delete', 'eq', 'is', 'neq', 'in', 'order', 'limit', 'range'];
    for (const m of methods) {
      chain[m] = vi.fn((...args) => {
        calls.push({ table, method: m, args });
        return chain;
      });
    }
    chain.single = vi.fn(() => {
      calls.push({ table, method: 'single', args: [] });
      return Promise.resolve(next());
    });
    chain.maybeSingle = vi.fn(() => {
      calls.push({ table, method: 'maybeSingle', args: [] });
      return Promise.resolve(next());
    });
    // Supports insert(...)/update(...) awaited directly with no terminal select.
    chain.then = (resolve) => resolve(next());
    return chain;
  }

  const from = vi.fn((table) => makeChain(table));
  return { from, calls };
}
