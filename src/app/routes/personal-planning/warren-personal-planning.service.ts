import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '@env/environment';

export type PersonalTaskPriority = 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';
export type PersonalStateBehavior = 'ACTIVE' | 'PAUSED' | 'COMPLETED';
export type CaptureType = 'UNCLASSIFIED' | 'TASK' | 'IDEA';
export type CaptureTriageStatus = 'INBOX' | 'TRIAGED' | 'CONVERTED' | 'DISMISSED';

export interface PersonalTask {
  id: string;
  title: string;
  description: string;
  state: string;
  sourceType: 'TODO' | 'RALLY';
  rallyProjectId: string | null;
  rallyStoryId: string | null;
  rallyFormattedId: string | null;
  rallyScheduleState: string | null;
  rallySnapshot: Record<string, unknown> | null;
  plannedAt: string | null;
  plannedEndAt: string | null;
  dueAt: string | null;
  completedAt: string | null;
  priority: PersonalTaskPriority;
  order: number | null;
  projectLabel: string | null;
  repositoryLabel: string | null;
  estimatedHours: number | null;
  labels: string[];
  dependsOnIds: string[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  lastActivityAt: string;
  commentCount: number;
}

export interface PersonalTaskInput {
  title: string;
  description: string;
  state: string;
  priority: PersonalTaskPriority;
  order: number | null;
  projectLabel: string | null;
  repositoryLabel: string | null;
  plannedAt: string | null;
  plannedEndAt: string | null;
  dueAt: string | null;
  estimatedHours: number | null;
  labels: string[];
  dependsOnIds: string[];
}

export interface PersonalTaskProposal {
  id: string;
  action: 'CREATE' | 'UPDATE';
  taskId: string | null;
  expectedUpdatedAt: string | null;
  input: PersonalTaskInput;
  before: PersonalTask | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  reviewedAt: string | null;
  resultTaskId: string | null;
}

export interface PersonalWorkState {
  id: string;
  name: string;
  behavior: PersonalStateBehavior;
  position: number;
}

export interface PlanningSettings {
  dueSoonDays: number;
  inactiveDays: number;
}

export interface PersonalComment {
  id: string;
  itemId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface PersonalCapture {
  id: string;
  content: string;
  type: CaptureType;
  triageStatus: CaptureTriageStatus;
  convertedWorkItemId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CaptureTriageResult {
  capture: PersonalCapture;
  task: PersonalTask | null;
}

const PLANNING_URL = `${environment.warrenApiUrl}/api/personal-planning/items`;

@Service()
export class WarrenPersonalPlanningService {
  private readonly http = inject(HttpClient);

  listTasks(): Promise<PersonalTask[]> {
    return firstValueFrom(this.http.get<PersonalTask[]>(PLANNING_URL));
  }

  listArchivedTasks(): Promise<PersonalTask[]> {
    return firstValueFrom(
      this.http.get<PersonalTask[]>(PLANNING_URL, { params: { archived: 'true' } })
    );
  }

  listStates(): Promise<PersonalWorkState[]> {
    return firstValueFrom(this.http.get<PersonalWorkState[]>(`${PLANNING_URL}/workflow/states`));
  }

  listCaptures(): Promise<PersonalCapture[]> {
    return firstValueFrom(this.http.get<PersonalCapture[]>(`${PLANNING_URL}/captures`));
  }

  createTask(input: PersonalTaskInput): Promise<PersonalTask> {
    return firstValueFrom(this.http.post<PersonalTask>(PLANNING_URL, input));
  }

  updateTask(id: string, input: PersonalTaskInput): Promise<PersonalTask> {
    return firstValueFrom(
      this.http.put<PersonalTask>(`${PLANNING_URL}/${encodeURIComponent(id)}`, input)
    );
  }

  archiveTask(id: string): Promise<PersonalTask> {
    return firstValueFrom(
      this.http.put<PersonalTask>(`${PLANNING_URL}/${encodeURIComponent(id)}/archive`, {})
    );
  }

  restoreTask(id: string): Promise<PersonalTask> {
    return firstValueFrom(
      this.http.put<PersonalTask>(`${PLANNING_URL}/${encodeURIComponent(id)}/restore`, {})
    );
  }

  listPendingProposals(): Promise<PersonalTaskProposal[]> {
    return firstValueFrom(
      this.http.get<PersonalTaskProposal[]>(
        `${environment.warrenApiUrl}/api/personal-planning/proposals`
      )
    );
  }

  approveProposal(id: string): Promise<PersonalTaskProposal> {
    return firstValueFrom(
      this.http.put<PersonalTaskProposal>(
        `${environment.warrenApiUrl}/api/personal-planning/proposals/${encodeURIComponent(id)}/approve`,
        {}
      )
    );
  }

  rejectProposal(id: string): Promise<PersonalTaskProposal> {
    return firstValueFrom(
      this.http.put<PersonalTaskProposal>(
        `${environment.warrenApiUrl}/api/personal-planning/proposals/${encodeURIComponent(id)}/reject`,
        {}
      )
    );
  }

  createCapture(content: string): Promise<PersonalCapture> {
    return firstValueFrom(this.http.post<PersonalCapture>(`${PLANNING_URL}/captures`, { content }));
  }

  triageCapture(
    id: string,
    input: { type: 'TASK'; title: string } | { type: 'IDEA' }
  ): Promise<CaptureTriageResult> {
    return firstValueFrom(
      this.http.post<CaptureTriageResult>(
        `${PLANNING_URL}/captures/${encodeURIComponent(id)}/triage`,
        input
      )
    );
  }

  dismissCapture(id: string): Promise<PersonalCapture> {
    return firstValueFrom(
      this.http.put<PersonalCapture>(
        `${PLANNING_URL}/captures/${encodeURIComponent(id)}/dismiss`,
        {}
      )
    );
  }

  restoreCapture(id: string): Promise<PersonalCapture> {
    return firstValueFrom(
      this.http.put<PersonalCapture>(
        `${PLANNING_URL}/captures/${encodeURIComponent(id)}/restore`,
        {}
      )
    );
  }

  listComments(taskId: string): Promise<PersonalComment[]> {
    return firstValueFrom(
      this.http.get<PersonalComment[]>(`${PLANNING_URL}/${encodeURIComponent(taskId)}/comments`)
    );
  }

  addComment(taskId: string, body: string): Promise<PersonalComment> {
    return firstValueFrom(
      this.http.post<PersonalComment>(`${PLANNING_URL}/${encodeURIComponent(taskId)}/comments`, {
        body,
      })
    );
  }

  updateComment(id: string, body: string): Promise<PersonalComment> {
    return firstValueFrom(
      this.http.put<PersonalComment>(`${PLANNING_URL}/comments/${encodeURIComponent(id)}`, { body })
    );
  }

  deleteComment(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${PLANNING_URL}/comments/${encodeURIComponent(id)}`)
    );
  }

  saveStates(states: PersonalWorkState[]): Promise<PersonalWorkState[]> {
    const payload = states.map(({ id, name, behavior }) => ({ id, name, behavior }));
    return firstValueFrom(
      this.http.put<PersonalWorkState[]>(`${PLANNING_URL}/workflow/states`, payload)
    );
  }

  getSettings(): Promise<PlanningSettings> {
    return firstValueFrom(this.http.get<PlanningSettings>(`${PLANNING_URL}/workflow/settings`));
  }

  saveSettings(settings: PlanningSettings): Promise<PlanningSettings> {
    return firstValueFrom(
      this.http.put<PlanningSettings>(`${PLANNING_URL}/workflow/settings`, settings)
    );
  }
}
