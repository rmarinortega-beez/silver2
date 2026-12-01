import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface BoltStep {
  sequence: number;
  formattedId: string;
  title: string;
  branch: string;
  branchFrom: string;
  pullRequestBase: string;
}

export interface BoltPlan {
  developmentId: string;
  host: string;
  ownerRepo: string;
  checkout: string;
  branchConvention: string;
  issueNumber: number | null;
  issueApprovalLabel: string | null;
  pullRequestLabel: string | null;
  verificationProfiles: string[];
  maxImplementationAttempts: number;
  storyCount: number;
  planHash: string;
  steps: BoltStep[];
  copilotReview: false;
  merge: false;
  deployment: false;
}

export interface BoltProgress {
  sessionId: string | null;
  stage: string;
  eventType: string;
  agent: string | null;
  model: string | null;
  toolName: string | null;
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  cost: number | null;
  elapsedSeconds: number | null;
  assistantResponse: string | null;
  updatedAt: string;
}

export interface BoltJob {
  id: string;
  manifestPath: string;
  plan: BoltPlan;
  planHash: string;
  scheduledAt: string;
  status:
    | 'WAITING_APPROVAL'
    | 'SCHEDULED'
    | 'RUNNING'
    | 'WAITING_PUBLICATION'
    | 'COMPLETED'
    | 'FAILED'
    | 'CANCELLED';
  waitingFor: string | null;
  waitingForConfirmations: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  progress: BoltProgress | null;
}

export interface BoltWorkspaceSettings {
  roots: string[];
  repositories: string[];
}

export interface BoltPrompt {
  id: string;
  name: string;
  prompt: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface BoltPromptJob {
  id: string;
  promptId: string;
  scheduledAt: string;
  recurrenceType: 'ONCE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  recurrenceRule: {
    daysOfWeek?: string[] | null;
    monthlyPattern?: 'DAY_OF_MONTH' | 'ORDINAL_WEEKDAY' | null;
    dayOfMonth?: number | null;
    ordinal?: number | null;
    weekday?: string | null;
  };
  timezone: string | null;
  localTime: string | null;
  status: 'SCHEDULED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  promptVersion: number | null;
  sessionId: string | null;
  stage: string | null;
  lastRunAt: string | null;
  lastRunStatus: 'RUNNING' | 'COMPLETED' | 'FAILED' | null;
  output: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleBoltPromptInput {
  promptId: string;
  recurrenceType: BoltPromptJob['recurrenceType'];
  scheduledAt?: string;
  localTime?: string;
  timezone?: string;
  daysOfWeek?: string[];
  monthlyPattern?: 'DAY_OF_MONTH' | 'ORDINAL_WEEKDAY';
  dayOfMonth?: number;
  ordinal?: number;
  weekday?: string;
}

const API_URL = `${environment.warrenApiUrl}/api/bolt`;

@Service()
export class BoltApiService {
  private readonly http = inject(HttpClient);

  listJobs(): Promise<BoltJob[]> {
    return firstValueFrom(this.http.get<BoltJob[]>(`${API_URL}/jobs`));
  }

  createJob(input: { manifestPath: string; scheduledAt: string }): Promise<BoltJob> {
    return firstValueFrom(this.http.post<BoltJob>(`${API_URL}/jobs`, input));
  }

  confirmAction(job: BoltJob, actionKey: string): Promise<BoltJob> {
    return firstValueFrom(
      this.http.post<BoltJob>(`${API_URL}/jobs/${encodeURIComponent(job.id)}/confirmations`, {
        actionKey,
        planHash: job.planHash,
        confirmationId: crypto.randomUUID(),
      })
    );
  }

  cancelJob(id: string): Promise<BoltJob> {
    return firstValueFrom(this.http.delete<BoltJob>(`${API_URL}/jobs/${encodeURIComponent(id)}`));
  }

  getWorkspaceSettings(): Promise<BoltWorkspaceSettings> {
    return firstValueFrom(this.http.get<BoltWorkspaceSettings>(`${API_URL}/workspaces`));
  }

  saveWorkspaceSettings(settings: BoltWorkspaceSettings): Promise<BoltWorkspaceSettings> {
    return firstValueFrom(this.http.put<BoltWorkspaceSettings>(`${API_URL}/workspaces`, settings));
  }

  getPrompts(): Promise<BoltPrompt[]> {
    return firstValueFrom(this.http.get<BoltPrompt[]>(`${API_URL}/prompts`));
  }

  savePrompt(input: { id?: string; name: string; prompt: string }): Promise<BoltPrompt> {
    const { id, ...body } = input;
    const request = id
      ? this.http.put<BoltPrompt>(`${API_URL}/prompts/${encodeURIComponent(id)}`, body)
      : this.http.post<BoltPrompt>(`${API_URL}/prompts`, body);
    return firstValueFrom(request);
  }

  getPromptJobs(): Promise<BoltPromptJob[]> {
    return firstValueFrom(this.http.get<BoltPromptJob[]>(`${API_URL}/prompt-jobs`));
  }

  schedulePrompt(input: ScheduleBoltPromptInput): Promise<BoltPromptJob> {
    return firstValueFrom(this.http.post<BoltPromptJob>(`${API_URL}/prompt-jobs`, input));
  }

  cancelPromptJob(id: string): Promise<BoltPromptJob> {
    return firstValueFrom(
      this.http.delete<BoltPromptJob>(`${API_URL}/prompt-jobs/${encodeURIComponent(id)}`)
    );
  }

  runPromptNow(id: string): Promise<BoltPromptJob> {
    return firstValueFrom(
      this.http.post<BoltPromptJob>(`${API_URL}/prompt-jobs/${encodeURIComponent(id)}/run-now`, {})
    );
  }
}
