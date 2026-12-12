import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const originalFetch = globalThis.fetch;
const entryPoint = fileURLToPath(new URL('../src/services/apiClient.ts', import.meta.url));
const { outputFiles } = await build({
  entryPoints: [entryPoint],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
  define: { 'import.meta.env.VITE_API_BASE_URL': '""' },
  logLevel: 'silent',
});
const bundledModule = { exports: {} };
new Function('module', 'exports', outputFiles[0].text)(bundledModule, bundledModule.exports);
const { transportApiClient } = bundledModule.exports;

after(() => {
  globalThis.fetch = originalFetch;
});

function mockHistoricalResponse(date) {
  const record = {
    id: 'history-1',
    date,
    dayOfWeek: 'Saturday',
    busId: 'bus-1',
    busNumber: 'Bus 1',
    routeId: 'route-1',
    routeName: 'Route 1',
    departureTime: '07:15 AM',
    passengerCount: 5,
    capacity: 40,
    occupancyPercent: 13,
  };
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => [record],
  });
  return record;
}

test('accepts real ISO calendar dates, including leap days', async () => {
  for (const date of ['2026-12-12', '2024-02-29', '2000-02-29', '0001-01-01']) {
    const record = mockHistoricalResponse(date);
    assert.deepEqual(await transportApiClient.getHistoricalRecords(), [record]);
  }
});

test('rejects impossible dates and non-strict date formats', async () => {
  for (const date of [
    '2026-02-30',
    '2026-13-01',
    '2026-00-10',
    '1900-02-29',
    '2026-2-03',
    '2026/02/03',
    '2026-02-03T00:00:00Z',
    '0000-01-01',
  ]) {
    mockHistoricalResponse(date);
    await assert.rejects(
      transportApiClient.getHistoricalRecords(),
      /invalid historical records response/
    );
  }
});

test('marks all alerts read with a POST request and no body', async () => {
  const alert = {
    id: 'alert-1',
    kind: 'HIGH_OCCUPANCY',
    severity: 'warning',
    title: 'Bus approaching capacity',
    message: 'Bus 1 is at high occupancy.',
    busId: 'bus-1',
    busNumber: 'Bus 1',
    routeName: 'Route 1',
    occupancyPercent: 80,
    alternativeBusNumber: null,
    timestamp: 'Scheduled 07:15 AM',
    read: true,
  };
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      text: async () => JSON.stringify([alert]),
    };
  };

  assert.deepEqual(await transportApiClient.markAllAlertsRead(), [alert]);
  assert.equal(new URL(request.url).pathname, '/api/v1/alerts/read-all');
  assert.equal(request.options.method, 'POST');
  assert.equal(Object.hasOwn(request.options, 'body'), false);
  assert.equal(Object.hasOwn(request.options, 'headers'), false);
});
