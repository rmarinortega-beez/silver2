import { Component, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

import {
  RallyOrganizationConfiguration,
  RallyPerson,
  RallyProjectConfiguration,
  RallyTeam,
  WarrenRallyService,
} from '../rally/warren-rally.service';

type AdministrationSection = 'connection' | 'projects' | 'teams' | 'people';

const emptyOrganization: RallyOrganizationConfiguration = {
  rallyUrl: 'https://rally1.rallydev.com',
  workspace: '',
  apiKeyConfigured: '',
  initiative: '',
  track: '',
  ag: '',
  defaultOwner: '',
};

function createId(): string {
  return crypto.randomUUID();
}

@Component({
  selector: 'app-rally-administration',
  imports: [FormsModule, MatButtonModule, MatCardModule],
  templateUrl: './rally-administration.html',
  styleUrl: './rally-administration.scss',
})
export class RallyAdministration implements OnInit {
  private readonly service = inject(WarrenRallyService);
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');

  readonly sections: { id: AdministrationSection; label: string }[] = [
    { id: 'connection', label: 'Connection' },
    { id: 'projects', label: 'Projects' },
    { id: 'teams', label: 'Teams' },
    { id: 'people', label: 'People' },
  ];
  readonly activeSection = signal<AdministrationSection>('connection');
  readonly organization = signal<RallyOrganizationConfiguration>({ ...emptyOrganization });
  readonly encryptionConfigured = signal(false);
  readonly apiKeyConfigured = signal(false);
  readonly apiKey = signal('');
  readonly projects = signal<RallyProjectConfiguration[]>([]);
  readonly persistedProjectIds = signal<string[]>([]);
  readonly teams = signal<RallyTeam[]>([]);
  readonly people = signal<RallyPerson[]>([]);
  readonly discoveredProjects = signal<RallyProjectConfiguration[]>([]);
  readonly discoveredPeople = signal<{ name: string; rallyUserId: string }[]>([]);
  readonly busy = signal(false);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly connectionStatus = signal('');
  readonly currentEncryptionKey = signal('');
  readonly replacementEncryptionKey = signal('');
  readonly projectToDelete = signal<RallyProjectConfiguration | null>(null);

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const [organization, projects, roster, people] = await Promise.all([
        this.service.getOrganization(),
        this.service.listProjects(),
        this.service.getTeams(),
        this.service.getPeople(),
      ]);
      this.organization.set(organization.configuration);
      this.encryptionConfigured.set(organization.encryptionConfigured);
      this.apiKeyConfigured.set(organization.apiKeyConfigured);
      this.projects.set(projects);
      this.persistedProjectIds.set(projects.map(project => project.id));
      this.teams.set(roster.teams);
      this.people.set(people);
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Could not load Rally administration settings.'));
    } finally {
      this.loading.set(false);
    }
  }

  updateOrganization(patch: Partial<RallyOrganizationConfiguration>): void {
    this.organization.update(configuration => ({ ...configuration, ...patch }));
  }

  updateProject(index: number, patch: Partial<RallyProjectConfiguration>): void {
    this.projects.update(projects =>
      projects.map((project, position) => (position === index ? { ...project, ...patch } : project))
    );
  }

  addProject(): void {
    this.projects.update(projects => [
      ...projects,
      {
        id: createId(),
        name: '',
        rallyProject: '',
        initiative: '',
        track: '',
        ag: '',
        teamId: null,
      },
    ]);
  }

  removeProjectDraft(project: RallyProjectConfiguration): void {
    this.projects.update(projects => projects.filter(item => item !== project));
  }

  async discoverProjects(): Promise<void> {
    await this.runBusy(async () => {
      this.discoveredProjects.set(await this.service.discoverProjects());
      this.notice.set('Rally projects discovered. Select the projects to configure in Warren.');
    });
  }

  addDiscoveredProject(project: RallyProjectConfiguration): void {
    if (this.projects().some(item => item.rallyProject === project.rallyProject)) return;
    this.projects.update(projects => [...projects, { ...project, id: createId() }]);
    this.discoveredProjects.update(projects =>
      projects.filter(item => item.rallyProject !== project.rallyProject)
    );
  }

  async saveProjects(): Promise<void> {
    await this.runBusy(async () => {
      const normalized = this.projects().map(project => ({
        ...project,
        id: project.id.trim() || createId(),
        name: project.name.trim(),
        rallyProject: project.rallyProject.trim(),
      }));
      this.projects.set(await this.service.saveProjects(normalized));
      this.persistedProjectIds.set(this.projects().map(project => project.id));
      this.notice.set('Projects saved.');
    });
  }

  requestDeleteProject(project: RallyProjectConfiguration): void {
    this.projectToDelete.set(project);
    queueMicrotask(() => {
      const dialog = this.deleteDialog()?.nativeElement;
      if (dialog && !dialog.open) dialog.showModal();
    });
  }

  async confirmDeleteProject(): Promise<void> {
    const project = this.projectToDelete();
    if (!project) return;
    this.deleteDialog()?.nativeElement.close();
    this.projectToDelete.set(null);
    await this.runBusy(async () => {
      this.projects.set(await this.service.deleteProject(project.id));
      this.persistedProjectIds.update(ids => ids.filter(id => id !== project.id));
      this.notice.set(`Project ${project.name} removed from Warren configuration.`);
    });
  }

  cancelDeleteProject(): void {
    const dialog = this.deleteDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
    this.projectToDelete.set(null);
  }

  addTeam(): void {
    this.teams.update(teams => [...teams, { id: createId(), name: '', people: [] }]);
  }

  updateTeam(index: number, name: string): void {
    this.teams.update(teams =>
      teams.map((team, position) => (position === index ? { ...team, name } : team))
    );
  }

  removeTeam(team: RallyTeam): void {
    this.teams.update(teams => teams.filter(item => item.id !== team.id));
    this.people.update(people =>
      people.map(person => ({
        ...person,
        teamIds: (person.teamIds ?? []).filter(teamId => teamId !== team.id),
      }))
    );
  }

  async saveTeams(): Promise<void> {
    await this.runBusy(async () => {
      const teams = this.teams().map(team => ({
        id: team.id.trim() || createId(),
        name: team.name.trim(),
      }));
      const roster = await this.service.saveTeams(teams);
      this.teams.set(roster.teams);
      this.notice.set('Teams saved.');
    });
  }

  async discoverPeople(): Promise<void> {
    await this.runBusy(async () => {
      const configured = new Set(this.people().map(person => person.rallyUserId));
      this.discoveredPeople.set(
        (await this.service.discoverPeople()).filter(person => !configured.has(person.rallyUserId))
      );
      this.notice.set('Rally people discovered.');
    });
  }

  addDiscoveredPerson(person: { name: string; rallyUserId: string }): void {
    if (this.people().some(item => item.rallyUserId === person.rallyUserId)) return;
    this.people.update(people => [...people, { ...person, id: createId(), teamIds: [] }]);
    this.discoveredPeople.update(people =>
      people.filter(item => item.rallyUserId !== person.rallyUserId)
    );
  }

  updatePerson(index: number, patch: Partial<RallyPerson>): void {
    this.people.update(people =>
      people.map((person, position) => (position === index ? { ...person, ...patch } : person))
    );
  }

  toggleMembership(person: RallyPerson, teamId: string, checked: boolean): void {
    const teamIds = new Set(person.teamIds ?? []);
    if (checked) teamIds.add(teamId);
    else teamIds.delete(teamId);
    this.people.update(people =>
      people.map(item => (item.id === person.id ? { ...item, teamIds: [...teamIds] } : item))
    );
  }

  async savePeople(): Promise<void> {
    await this.runBusy(async () => {
      const people = this.people().map(person => ({
        ...person,
        id: person.id.trim() || createId(),
        name: person.name.trim(),
        rallyUserId: person.rallyUserId.trim(),
        teamIds: [...new Set(person.teamIds ?? [])],
      }));
      this.people.set(await this.service.savePeople(people));
      this.notice.set('People directory saved.');
    });
  }

  async saveOrganization(): Promise<void> {
    await this.runBusy(async () => {
      const configuration = { ...this.organization(), apiKeyConfigured: '' };
      const result = await this.service.saveOrganization(configuration, this.apiKey());
      this.organization.set(result.configuration);
      this.apiKey.set('');
      this.encryptionConfigured.set(result.encryptionConfigured);
      this.apiKeyConfigured.set(result.apiKeyConfigured);
      this.notice.set('Rally organization settings saved.');
    });
  }

  async testConnection(): Promise<void> {
    await this.runBusy(async () => {
      const configuration = { ...this.organization(), apiKeyConfigured: '' };
      const saved = await this.service.saveOrganization(configuration, this.apiKey());
      this.organization.set(saved.configuration);
      this.apiKey.set('');
      this.encryptionConfigured.set(saved.encryptionConfigured);
      this.apiKeyConfigured.set(saved.apiKeyConfigured);
      const result = await this.service.testConnection();
      this.connectionStatus.set(result.status);
      this.notice.set('Rally connection successful.');
    });
  }

  async clearApiKey(): Promise<void> {
    await this.runBusy(async () => {
      await this.service.clearApiKey();
      this.apiKeyConfigured.set(false);
      this.notice.set('Stored Rally API key removed.');
    });
  }

  generateEncryptionKey(): void {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    this.replacementEncryptionKey.set(btoa(String.fromCharCode(...bytes)));
  }

  async rotateEncryptionKey(): Promise<void> {
    await this.runBusy(async () => {
      const result = await this.service.rotateEncryptionKey(
        this.currentEncryptionKey(),
        this.replacementEncryptionKey()
      );
      this.currentEncryptionKey.set('');
      this.notice.set(
        `Key re-encrypted. Copy the replacement key safely, set WARREN_ENCRYPTION_KEY for the backend and restart Warren.`
      );
      this.replacementEncryptionKey.set(result.newKey);
    });
  }

  private async runBusy(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await action();
    } catch (error) {
      this.error.set(this.errorMessage(error, 'The Rally administration request failed.'));
    } finally {
      this.busy.set(false);
    }
  }

  private errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
  }
}
