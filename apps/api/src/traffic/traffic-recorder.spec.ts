import { describe, expect, it, vi } from 'vitest';

import { type ApiRequest, hourStart, RECENT_REQUESTS, TrafficRecorder } from './traffic-recorder';
import type { HourTraffic, TrafficRepository } from './traffic.repository';

function request(at: string, status = 200, durationMs = 10): ApiRequest {
  return {
    at: new Date(at),
    method: 'GET',
    path: '/api/chargers',
    status,
    durationMs,
    actor: null,
  };
}

function recorderWith(add: (hours: HourTraffic[]) => Promise<void> = () => Promise.resolve()) {
  const repository = { add: vi.fn(add) };
  return {
    repository,
    recorder: new TrafficRecorder(repository as unknown as TrafficRepository),
  };
}

describe('hourStart', () => {
  it('is the start of the UTC hour', () => {
    expect(hourStart(new Date('2027-01-10T08:59:59.999Z'))).toEqual(
      new Date('2027-01-10T08:00:00.000Z'),
    );
  });
});

describe('TrafficRecorder', () => {
  it('adds up requests, client and server errors and times per hour', async () => {
    const { recorder, repository } = recorderWith();
    recorder.record(request('2027-01-10T08:10:00Z', 200, 12.4));
    recorder.record(request('2027-01-10T08:50:00Z', 401, 3.3));
    recorder.record(request('2027-01-10T08:59:00Z', 503, 40));
    recorder.record(request('2027-01-10T09:00:00Z', 201, 7));

    await recorder.flush();

    expect(repository.add).toHaveBeenCalledWith([
      {
        hour: new Date('2027-01-10T08:00:00Z'),
        requests: 3,
        clientErrors: 1,
        serverErrors: 1,
        durationMs: 55,
      },
      {
        hour: new Date('2027-01-10T09:00:00Z'),
        requests: 1,
        clientErrors: 0,
        serverErrors: 0,
        durationMs: 7,
      },
    ]);
  });

  it('saves each count once and skips the database when there was no traffic', async () => {
    const { recorder, repository } = recorderWith();
    recorder.record(request('2027-01-10T08:10:00Z'));

    await recorder.flush();
    await recorder.flush();

    expect(repository.add).toHaveBeenCalledTimes(1);
  });

  it('keeps the counts for the next try when the database fails', async () => {
    const add = vi
      .fn<(hours: HourTraffic[]) => Promise<void>>()
      .mockRejectedValueOnce(new Error('connection lost'))
      .mockResolvedValue(undefined);
    const { recorder, repository } = recorderWith(add);
    recorder.record(request('2027-01-10T08:10:00Z'));
    await recorder.flush();
    recorder.record(request('2027-01-10T08:20:00Z'));

    await recorder.flush();

    expect(repository.add).toHaveBeenLastCalledWith([
      expect.objectContaining({ hour: new Date('2027-01-10T08:00:00Z'), requests: 2 }),
    ]);
  });

  it('keeps the latest requests, newest first, up to its limit', () => {
    const { recorder } = recorderWith();
    for (let minute = 0; minute <= RECENT_REQUESTS; minute += 1) {
      recorder.record(request(new Date(Date.UTC(2027, 0, 10, 8, 0, minute)).toISOString()));
    }

    const recent = recorder.recent();

    expect(recent).toHaveLength(RECENT_REQUESTS);
    expect(recent[0]?.at).toEqual(new Date(Date.UTC(2027, 0, 10, 8, 0, RECENT_REQUESTS)));
  });
});
