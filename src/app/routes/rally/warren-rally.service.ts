import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '@env/environment';
import {
  PublicationResult,
  StoredWorkItemImport,
  WorkItemDefinition,
} from '../imports/work-item-import';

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

export interface RallyOrganizationConfiguration {
  rallyUrl: string;
  workspace: string;
  apiKeyConfigured: string;
  initiative: string;
  track: string;
  ag: string;
  defaultOwner: string;
}

export interface RallyOrganizationSnapshot {
  configuration: RallyOrganizationConfiguration;
  encryptionConfigured: boolean;
  apiKeyConfigured: boolean;
}

export type RallyProjectDraft = RallyProjectConfiguration;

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
  RallyUrl?: string;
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
  DisplayColor?: string | null;
  c_Tipo?: string | null;
  deployments?: RallyStoryDeployment[];
}

export interface RallyStoryDeployment {
  environment: 'TST' | 'PRE' | 'PRO';
  deployedAt: string;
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

export type ReleaseEnvironment = 'TST' | 'PRE' | 'PRO';
export type ReleaseComponent = 'DS' | 'CORE' | 'ADAPTER' | 'FRONT';

export interface ReleasePackageStory {
  storyId: string;
  formattedId: string;
  component: ReleaseComponent;
  scheduleState?: string;
  planEstimate?: number | null;
  assigneeName?: string | null;
  ready?: boolean;
  blocked?: boolean;
  displayColor?: string | null;
}

export interface ReleasePackage {
  id: string;
  name: string;
  environment: ReleaseEnvironment;
  plannedAt: string | null;
  status: 'PLANNED' | 'DEPLOYED';
  createdAt: string;
  deployedAt: string | null;
  stories: ReleasePackageStory[];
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

  getOrganization(): Promise<RallyOrganizationSnapshot> {
    return firstValueFrom(this.http.get<RallyOrganizationSnapshot>(ORGANIZATION_URL));
  }

  saveOrganization(
    configuration: RallyOrganizationConfiguration,
    apiKey: string
  ): Promise<RallyOrganizationSnapshot> {
    return firstValueFrom(
      this.http.put<RallyOrganizationSnapshot>(ORGANIZATION_URL, { configuration, apiKey })
    );
  }

  testConnection(): Promise<{ status: string }> {
    return firstValueFrom(
      this.http.post<{ status: string }>(`${ORGANIZATION_URL}/rally/test-connection`, {})
    );
  }

  clearApiKey(): Promise<{ status: string }> {
    return firstValueFrom(
      this.http.post<{ status: string }>(`${ORGANIZATION_URL}/api-key/clear`, {})
    );
  }

  rotateEncryptionKey(
    currentKey: string,
    newKey: string
  ): Promise<{
    status: string;
    newKey: string;
    restartRequired: string;
  }> {
    return firstValueFrom(
      this.http.post<{ status: string; newKey: string; restartRequired: string }>(
        `${ORGANIZATION_URL}/api-key/rotate`,
        { currentKey, newKey }
      )
    );
  }

  discoverProjects(): Promise<RallyProjectConfiguration[]> {
    return firstValueFrom(
      this.http.post<RallyProjectConfiguration[]>(`${ORGANIZATION_URL}/projects/discover`, {})
    );
  }

  saveProjects(projects: RallyProjectDraft[]): Promise<RallyProjectConfiguration[]> {
    return firstValueFrom(
      this.http.put<RallyProjectConfiguration[]>(`${ORGANIZATION_URL}/projects`, projects)
    );
  }

  deleteProject(projectId: string): Promise<RallyProjectConfiguration[]> {
    return firstValueFrom(
      this.http.delete<RallyProjectConfiguration[]>(
        `${ORGANIZATION_URL}/projects/${encodeURIComponent(projectId)}`
      )
    );
  }

  saveTeams(teams: Pick<RallyTeam, 'id' | 'name'>[]): Promise<RallyRoster> {
    return firstValueFrom(this.http.put<RallyRoster>(`${ORGANIZATION_URL}/teams`, { teams }));
  }

  getPeople(): Promise<RallyPerson[]> {
    return firstValueFrom(this.http.get<RallyPerson[]>(`${ORGANIZATION_URL}/people`));
  }

  savePeople(people: RallyPerson[]): Promise<RallyPerson[]> {
    return firstValueFrom(this.http.put<RallyPerson[]>(`${ORGANIZATION_URL}/people`, people));
  }

  discoverPeople(): Promise<{ name: string; rallyUserId: string }[]> {
    return firstValueFrom(
      this.http.post<{ name: string; rallyUserId: string }[]>(
        `${ORGANIZATION_URL}/people/discover`,
        {}
      )
    );
  }

  listImports(): Promise<StoredWorkItemImport[]> {
    return firstValueFrom(
      this.http.get<StoredWorkItemImport[]>(`${environment.warrenApiUrl}/api/imports`)
    );
  }

  addMarkdownImport(fileName: string, markdown: string): Promise<StoredWorkItemImport> {
    return firstValueFrom(
      this.http.post<StoredWorkItemImport>(`${environment.warrenApiUrl}/api/imports`, {
        fileName,
        markdown,
      })
    );
  }

  saveImportDefinition(importId: string, definition: WorkItemDefinition): Promise<void> {
    return firstValueFrom(
      this.http.put<void>(
        `${environment.warrenApiUrl}/api/imports/${encodeURIComponent(importId)}/definition`,
        definition
      )
    );
  }

  deleteImport(importId: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(
        `${environment.warrenApiUrl}/api/imports/${encodeURIComponent(importId)}`
      )
    );
  }

  publishImport(
    importId: string,
    projectId: string,
    definition: WorkItemDefinition
  ): Promise<PublicationResult> {
    return firstValueFrom(
      this.http.post<PublicationResult>(
        `${environment.warrenApiUrl}/api/imports/${encodeURIComponent(importId)}/publish`,
        { projectId, definition }
      )
    );
  }

  updateStoryContent(
    projectId: string,
    storyId: string,
    definition: WorkItemDefinition
  ): Promise<RallyStory> {
    return firstValueFrom(
      this.http.put<RallyStory>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/stories/${encodeURIComponent(storyId)}/content`,
        { definition }
      )
    );
  }

  updateStoryDeployment(
    projectId: string,
    storyId: string,
    environmentName: RallyStoryDeployment['environment'],
    deployed: boolean
  ): Promise<RallyStoryDeployment[]> {
    const url = `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/stories/${encodeURIComponent(storyId)}/deployments/${environmentName}`;
    return firstValueFrom(
      deployed
        ? this.http.put<RallyStoryDeployment[]>(url, {})
        : this.http.delete<RallyStoryDeployment[]>(url)
    );
  }

  searchProjectFeatures(projectId: string, search: string): Promise<RallyReference[]> {
    return firstValueFrom(
      this.http.get<RallyReference[]>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/features`,
        { params: { search } }
      )
    );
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

  getReleasePlanningStories(projectId: string): Promise<RallyFeatureGroup[]> {
    return firstValueFrom(
      this.http.get<RallyFeatureGroup[]>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/release-planning/stories`
      )
    );
  }

  getReleasePackages(projectId: string): Promise<ReleasePackage[]> {
    return firstValueFrom(
      this.http.get<ReleasePackage[]>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/release-packages`
      )
    );
  }

  createReleasePackage(
    projectId: string,
    name: string,
    environmentName: ReleaseEnvironment,
    plannedAt: string
  ): Promise<ReleasePackage> {
    return firstValueFrom(
      this.http.post<ReleasePackage>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/release-packages`,
        { name, environment: environmentName, plannedAt: plannedAt || null }
      )
    );
  }

  async updateReleasePackageStories(
    projectId: string,
    packageId: string,
    stories: ReleasePackageStory[]
  ): Promise<ReleasePackage> {
    const updated = await firstValueFrom(
      this.http.put<ReleasePackage>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/release-packages/${encodeURIComponent(packageId)}/stories`,
        { stories }
      )
    );
    const requestedIds = [...new Set(stories.map(story => story.storyId))].sort();
    const storedIds = updated.stories.map(story => story.storyId).sort();
    if (
      requestedIds.length !== storedIds.length ||
      requestedIds.some((id, index) => id !== storedIds[index])
    ) {
      throw new Error('Warren did not persist the requested release package membership.');
    }
    return updated;
  }

  transferReleasePackageStory(
    projectId: string,
    sourcePackageId: string,
    storyId: string,
    targetPackageId: string
  ): Promise<{ source: ReleasePackage; target: ReleasePackage }> {
    return firstValueFrom(
      this.http.put<{ source: ReleasePackage; target: ReleasePackage }>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/release-packages/${encodeURIComponent(sourcePackageId)}/stories/${encodeURIComponent(storyId)}/transfer/${encodeURIComponent(targetPackageId)}`,
        null
      )
    );
  }

  async deployReleasePackage(projectId: string, packageId: string): Promise<ReleasePackage> {
    const deployed = await firstValueFrom(
      this.http.post<ReleasePackage>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/release-packages/${encodeURIComponent(packageId)}/deploy`,
        null
      )
    );
    if (deployed.status !== 'DEPLOYED') {
      throw new Error('Warren did not confirm the release package deployment status.');
    }
    return deployed;
  }

  deleteReleasePackage(projectId: string, packageId: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(
        `${environment.warrenApiUrl}/api/portfolio/projects/${encodeURIComponent(projectId)}/release-packages/${encodeURIComponent(packageId)}`
      )
    );
  }
}
