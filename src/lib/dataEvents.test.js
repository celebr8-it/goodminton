import test from 'node:test';
import assert from 'node:assert/strict';
import { markAfter, onDataChanged, dataVersion } from './dataEvents.js';

test('every wrapped write marks the data as changed, even when it fails', async () => {
    class Service {
        static async save(x) { return this.double(x); }
        static double(x) { return x * 2; }
        static async broken() { throw new Error('nope'); }
    }
    markAfter(Service, ['save', 'broken']);
    const seen = [];
    const off = onDataChanged((v) => seen.push(v));
    const before = dataVersion();

    assert.equal(await Service.save(4), 8);
    await assert.rejects(() => Service.broken(), /nope/);
    off();
    await Service.save(1);

    assert.equal(seen.length, 2);
    assert.equal(dataVersion(), before + 3);
});
