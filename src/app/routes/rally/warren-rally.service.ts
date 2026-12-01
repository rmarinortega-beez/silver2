import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '@env/environment';

export interface RallyProjectConfiguration {
  id: string;
  name: string;
  rallyProject: string;
  initiative: string;
  track: string;
  ag: string;
  teamId: string | null;
}

export interface RallyPerson {
  id: string;
  name: string;
  rallyUserId: string;
  teamIds?: string[];
}

export interface RallyTeam {
  id: string;
  name: string;
  people: RallyPerson[];
}

export interface RallyRoster {
  teams: RallyTeam[];
  people: RallyPerson[];
}

export interface RallyReference {
  _ref?: string;
  _refObjectName?: string;
  FormattedID?: string;
  Name?: string;
  Description?: string;
}

export interface RallyStory {
  ObjectID?: number;
  _ref?: string;
  FormattedID?: string;
  Name?: string;
  Description?: string;
  Notes?: string;
  AcceptanceCriteria?: string;
  c_CriteriosdeAceptación?: string | null;
  ScheduleState?: string;
  Blocked?: boolean;
  Ready?: boolean;
  PlanEstimate?: number | null;
  c_Assignee?: RallyReference | null;
  Owner?: RallyReference | null;
  Feature?: RallyReference | null;
  Project?: RallyReference | null;
  Iteration?: RallyReference | null;
  Release?: RallyReference | null;
  FlowState?: RallyReference | null;
  CreatedBy?: RallyReference | null;
  SubmittedBy?: RallyReference | null;
  CreationDate?: string | null;
  LastUpdateDate?: string | null;
  DirectChildrenCount?: number | null;
  c_APPGAR?: string | null;
  c_Tipo?: string | null;
  deployments?: { environment: string; deployedAt: string }[];
}

export interface RallyStoryUpdate {
  Name?: string;
  Description?: string;
  Notes?: string;
  ScheduleState?: string;
  PlanEstimate?: number | null;
  Blocked?: boolean;
  Ready?: boolean;
  c_APPGAR?: string | null;
  c_CriteriosdeAceptación?: string | null;
  Owner?: RallyReference | null;
}

export interface RallyTask {
  ObjectID?: number;
  FormattedID?: string;
  _ref?: string;
  Name?: string;
  Description?: string;
  Notes?: string;
  State?: string;
  Owner?: RallyReference | null;
}

export interface RallyTaskUpdate {
  Name?: string;
  Description?: string;
  Notes?: string;
  State?: string;
  Owner?: RallyReference | null;
}

export interface RallyFeatureGroup {
  feature: RallyReference;
  stories: RallyStory[];
}

export interface RallyMilestone extends RallyReference {
  ObjectID?: number;
  TargetDate?: string;
  TotalArtifactCount?: number;
}

interface RallyStoryUpdateResponse {
  Errors?: string[];
  HierarchicalRequirement?: RallyStory;
}

const ORGANIZATION_URL = `${environment.warrenApiUrl}/api/organization`;

@Service()
export class WarrenRallyService {
  private readonly http = inject(HttpClient);

  listProjects(): Promise<RallyProjectConfiguration[]> {
    return firstValueFrom(
      this.http.get<RallyProjectConfiguration[]>(`${ORGANIZATION_URL}/projects`)
    );
  }

  getTeams(): Promise<RallyRoster> {
    return firstValueFrom(this.http.get<RallyRoster>(`${ORGANIZATION_URL}/teams`));
  }

  getFeatureGroups(projectId: string): Promise<RallyFeatureGroup[]> {
    return firstValueFrom(
      this.http.get<RallyFeatureGroup[]>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/feature-groups`
      )
    );
  }

  searchMilestones(projectId: string, search: string): Promise<RallyMilestone[]> {
    return firstValueFrom(
      this.http.get<RallyMilestone[]>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/milestones`,
        { params: { search } }
      )
    );
  }

  getMilestoneStories(projectId: string, milestoneId: string): Promise<RallyStory[]> {
    return firstValueFrom(
      this.http.get<RallyStory[]>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}/stories`
      )
    );
  }

  searchProjectStories(projectId: string, search: string): Promise<RallyStory[]> {
    return firstValueFrom(
      this.http.get<RallyStory[]>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/stories`,
        { params: { search } }
      )
    );
  }

  getStoryMilestones(projectId: string, storyId: string): Promise<RallyMilestone[]> {
    return firstValueFrom(
      this.http.get<RallyMilestone[]>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/stories/${encodeURIComponent(storyId)}/milestones`
      )
    );
  }

  updateStoryMilestones(
    projectId: string,
    storyId: string,
    milestones: string[]
  ): Promise<RallyStory> {
    return firstValueFrom(
      this.http.put<RallyStory>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/stories/${encodeURIComponent(storyId)}/milestones`,
        { milestones }
      )
    );
  }

  getStoryTasks(projectId: string, storyId: string): Promise<RallyTask[]> {
    return firstValueFrom(
      this.http.get<RallyTask[]>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/stories/${encodeURIComponent(storyId)}/tasks`
      )
    );
  }

  async updateStory(
    projectId: string,
    story: RallyStory,
    updates: RallyStoryUpdate
  ): Promise<RallyStory> {
    const storyId =
      story.ObjectID?.toString() ?? story._ref?.match(/\/hierarchicalrequirement\/(\d+)/i)?.[1];
    if (!storyId) throw new Error('Rally story reference did not contain its ObjectID.');

    const response = await firstValueFrom(
      this.http.patch<RallyStoryUpdateResponse>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/stories/${storyId}`,
        updates
      )
    );
    if (response.Errors?.length) throw new Error(response.Errors.join(' '));
    return response.HierarchicalRequirement ?? { ...story, ...updates };
  }

  async updateStoryTask(
    projectId: string,
    storyId: string,
    task: RallyTask,
    updates: RallyTaskUpdate
  ): Promise<RallyTask> {
    const taskId = task.ObjectID?.toString() ?? task._ref?.match(/\/task\/(\d+)/i)?.[1];
    if (!taskId) throw new Error('Rally Task reference did not contain its ObjectID.');

    return firstValueFrom(
      this.http.patch<RallyTask>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/stories/${encodeURIComponent(storyId)}/tasks/${taskId}`,
        updates
      )
    );
  }
}
