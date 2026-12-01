import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { BoltApiService, BoltPromptJob } from './bolt-api.service';
import { BoltPrompts } from './bolt-prompts';

describe('BoltPrompts', () => {
  let fixture: ComponentFixture<BoltPrompts>;
  let component: BoltPrompts;
  let api: {
    getPrompts: ReturnType<typeof vi.fn>;
    getPromptJobs: ReturnType<typeof vi.fn>;
    savePrompt: ReturnType<typeof vi.fn>;
    schedulePrompt: ReturnType<typeof vi.fn>;
    runPromptNow: ReturnType<typeof vi.fn>;
    cancelPromptJob: ReturnType<typeof vi.fn>;
  };
  const prompt = {
    id: 'prompt-1',
    name: 'Daily review',
    prompt: 'Review today',
    version: 3,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  };
  const scheduledJob: BoltPromptJob = {
    id: 'schedule-1',
    promptId: prompt.id,
    scheduledAt: '2026-12-02T10:00:00Z',
    recurrenceType: 'WEEKLY',
    recurrenceRule: { daysOfWeek: ['MONDAY', 'FRIDAY'] },
    timezone: 'Europe/Madrid',
    localTime: '11:00',
    status: 'SCHEDULED',
    promptVersion: null,
    sessionId: null,
    stage: null,
    lastRunAt: null,
    lastRunStatus: null,
    output: null,
    lastError: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  };

  beforeEach(() => {
    api = {
      getPrompts: vi.fn().mockResolvedValue([prompt]),
      getPromptJobs: vi.fn().mockResolvedValue([scheduledJob]),
      savePrompt: vi.fn().mockResolvedValue(prompt),
      schedulePrompt: vi.fn().mockResolvedValue(scheduledJob),
      runPromptNow: vi.fn().mockResolvedValue({ ...scheduledJob, id: 'manual-1' }),
      cancelPromptJob: vi.fn().mockResolvedValue({ ...scheduledJob, status: 'CANCELLED' }),
    };
    TestBed.configureTestingModule({
      imports: [BoltPrompts],
      providers: [
        { provide: BoltApiService, useValue: api },
        provideTranslateService(),
        provideRouter([]),
      ],
    });
    fixture = TestBed.createComponent(BoltPrompts);
    component = fixture.componentInstance;
    vi.spyOn(component, 'ngOnInit').mockResolvedValue(undefined);
  });

  it('retains the configured weekly recurrence and IANA timezone', async () => {
    component.prompts.set([prompt]);
    component.selectedPromptId.set(prompt.id);
    component.recurrenceType.set('WEEKLY');
    component.timezone.set('Europe/Madrid');
    component.localTime.set('11:00');
    component.daysOfWeek.set(['MONDAY', 'FRIDAY']);

    await component.schedulePrompt(new Event('submit'));

    expect(api.schedulePrompt).toHaveBeenCalledWith({
      promptId: 'prompt-1',
      recurrenceType: 'WEEKLY',
      timezone: 'Europe/Madrid',
      localTime: '11:00',
      daysOfWeek: ['MONDAY', 'FRIDAY'],
    });
  });

  it('requires a separate confirmation before launching an additional manual run', async () => {
    component.prompts.set([prompt]);
    component.jobs.set([scheduledJob]);
    component.requestRunNow(scheduledJob);
    expect(api.runPromptNow).not.toHaveBeenCalled();

    await component.confirmAction();

    expect(api.runPromptNow).toHaveBeenCalledWith('schedule-1');
    expect(component.jobs()[0].id).toBe('manual-1');
    expect(component.jobs()[1].id).toBe('schedule-1');
  });

  it('rejects a weekly schedule when no weekdays are selected', async () => {
    component.prompts.set([prompt]);
    component.selectedPromptId.set(prompt.id);
    component.recurrenceType.set('WEEKLY');
    component.daysOfWeek.set([]);

    await component.schedulePrompt(new Event('submit'));

    expect(api.schedulePrompt).not.toHaveBeenCalled();
    expect(component.error()).not.toBe('');
  });
});
