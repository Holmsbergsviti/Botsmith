import { describe, expect, it } from 'vitest';
import { reportFromLog } from './errorReports';

describe('reportFromLog', () => {
  it('reads the shapes pino accepts', () => {
    const err = new Error('boom');
    expect(reportFromLog([{ err }, 'Webhook handler error'])).toEqual({ error: err, message: 'Webhook handler error', url: undefined });
    expect(reportFromLog([err])).toEqual({ error: err, message: undefined, url: undefined });
    expect(reportFromLog(['Failed to decrypt token for bot b1'])).toEqual({ error: undefined, message: 'Failed to decrypt token for bot b1', url: undefined });
    expect(reportFromLog([{ error: 'x', req: { url: '/api/bots' } }, 'Request failed'])).toEqual({ error: 'x', message: 'Request failed', url: '/api/bots' });
  });
});
