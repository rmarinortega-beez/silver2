import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { BoltApiService } from './bolt-api.service';

describe('BoltApiService', () => {
  let api: BoltApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(BoltApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses the independent Bolt backend origin for its API', async () => {
    const result = api.listJobs();
    const request = http.expectOne(`${environment.warrenApiUrl}/api/bolt/jobs`);
    expect(request.request.method).toBe('GET');
    request.flush([]);
    expect(await result).toEqual([]);
  });

  it('binds every confirmation to the job plan hash and a unique confirmation id', async () => {
    const job = {
      id: 'job / one',
      planHash: 'plan-hash',
    } as Parameters<BoltApiService['confirmAction']>[0];
    const result = api.confirmAction(job, 'PUSH:US123');
    const request = http.expectOne(
      `${environment.warrenApiUrl}/api/bolt/jobs/job%20%2F%20one/confirmations`
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body.actionKey).toBe('PUSH:US123');
    expect(request.request.body.planHash).toBe('plan-hash');
    expect(request.request.body.confirmationId).toMatch(/^[0-9a-f-]{36}$/i);
    request.flush({});
    await result;
  });

  it('preserves recurrence data for prompt scheduling', async () => {
    const result = api.schedulePrompt({
      promptId: 'prompt-1',
      recurrenceType: 'MONTHLY',
      timezone: 'Europe/Madrid',
      localTime: '03:00',
      monthlyPattern: 'ORDINAL_WEEKDAY',
      ordinal: -1,
      weekday: 'SUNDAY',
    });
    const request = http.expectOne(`${environment.warrenApiUrl}/api/bolt/prompt-jobs`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      promptId: 'prompt-1',
      recurrenceType: 'MONTHLY',
      timezone: 'Europe/Madrid',
      localTime: '03:00',
      monthlyPattern: 'ORDINAL_WEEKDAY',
      ordinal: -1,
      weekday: 'SUNDAY',
    });
    request.flush({});
    await result;
  });
});
