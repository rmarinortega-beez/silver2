import { Component, OnInit, inject, signal, viewChild, ElementRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

import {
  RallyPerson,
  RallyProjectConfiguration,
  RallyReference,
  WarrenRallyService,
} from '../rally/warren-rally.service';
import {
  ImportedWorkItem,
  WorkItemCategory,
  WorkItemComponent,
  WorkItemDefinition,
  WorkItemTask,
  mergeRefreshedImport,
  parseWorkItemMarkdown,
  validateWorkItem,
} from './work-item-import';

const components: WorkItemComponent[] = ['DS', 'CORE', 'ADAPTER'];
const categories: WorkItemCategory[] = [
  'BACKEND',
  'ANALYSIS',
  'API',
  'DATABASE',
  'FRONTEND',
  'CONFIGURATION',
  'BUG',
];

@Component({
  selector: 'app-imports',
  imports: [FormsModule, MatButtonModule, MatCardModule],
  templateUrl: './imports.html',
  styleUrl: './imports.scss',
})
export class Imports implements OnInit {
  private readonly service = inject(WarrenRallyService);
  private readonly previewDialog = viewChild<ElementRef<HTMLDialogElement>>('previewDialog');
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');

  readonly components = components;
  readonly categories = categories;
  readonly projects = signal<RallyProjectConfiguration[]>([]);
  readonly people = signal<RallyPerson[]>([]);
  readonly items = signal<ImportedWorkItem[]>([]);
  readonly activeId = signal('');
  readonly selectedProjectId = signal('');
  readonly search = signal('');
  readonly features = signal<RallyReference[]>([]);
  readonly stories = signal<RallyReference[]>([]);
  readonly milestones = signal<RallyReference[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly pendingDelete = signal<ImportedWorkItem | null>(null);

  readonly activeItem = () => this.items().find(item => item.id === this.activeId()) ?? null;
  readonly project = () =>
    this.projects().find(project => project.id === this.selectedProjectId()) ?? null;
  readonly owners = () => this.people().filter(person => person.teamIds?.length);
  readonly filteredItems = () => {
    const query = this.search().trim().toLocaleLowerCase();
    return this.items().filter(item => !query || item.fileName.toLocaleLowerCase().includes(query));
  };

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const [stored, projects, roster] = await Promise.all([
        this.service.listImports(),
        this.service.listProjects(),
        this.service.getTeams(),
      ]);
      this.projects.set(projects);
      this.people.set(roster.people);
      this.selectedProjectId.set(projects[0]?.id ?? '');
      const currentItems = new Map(this.items().map(item => [item.id, item]));
      this.items.set(
        stored.map(item =>
          mergeRefreshedImport(
            currentItems.get(item.id),
            parseWorkItemMarkdown(item.markdown, item.fileName, item)
          )
        )
      );
      if (!this.activeId() && this.items().length) this.activeId.set(this.items()[0]?.id ?? '');
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Could not load the Warren import inbox.'));
    } finally {
      this.loading.set(false);
    }
  }

  async importFiles(files: FileList | null): Promise<void> {
    if (!files?.length) return;
    await this.runBusy(async () => {
      for (const file of Array.from(files)) {
        if (!/\.(?:md|markdown)$/i.test(file.name)) {
          throw new Error(`${file.name}: select a .md or .markdown file.`);
        }
        const markdown = await file.text();
        const stored = await this.service.addMarkdownImport(file.name, markdown);
        const item = parseWorkItemMarkdown(stored.markdown, stored.fileName, stored);
        this.items.update(items => [item, ...items.filter(existing => existing.id !== item.id)]);
        this.activeId.set(item.id);
      }
      this.notice.set('Markdown files added to the Warren inbox for review.');
    });
  }

  selectItem(item: ImportedWorkItem): void {
    this.activeId.set(item.id);
    this.features.set([]);
    this.milestones.set([]);
  }

  updateDefinition(patch: Partial<WorkItemDefinition>): void {
    const item = this.activeItem();
    if (!item) return;
    const definition = { ...item.definition, ...patch };
    const issues = validateWorkItem(definition);
    const status: ImportedWorkItem['status'] = issues.length
      ? 'invalid'
      : definition.operation === 'CREATE' && !definition.feature
        ? 'missing-feature'
        : 'ready';
    const warnings: string[] = [];
    if (definition.description && !definition.description.startsWith('Como usuario quiero')) {
      warnings.push('Description should start with "Como usuario quiero".');
    }
    if (definition.description && !/\bpara\b/i.test(definition.description)) {
      warnings.push('Description should include a functional objective introduced by "para".');
    }
    this.updateItem(item.id, {
      definition,
      issues: [...new Set(issues)],
      warnings,
      status,
      dirty: true,
      publicationError: undefined,
    });
  }

  updateTask(index: number, patch: Partial<WorkItemTask>): void {
    const tasks = this.activeItem()?.definition.tasks ?? [];
    this.updateDefinition({
      tasks: tasks.map((task, position) => (position === index ? { ...task, ...patch } : task)),
    });
  }

  addTask(): void {
    const tasks = this.activeItem()?.definition.tasks ?? [];
    this.updateDefinition({
      tasks: [
        ...tasks,
        { rallyId: null, name: '', description: '', notes: '', state: 'Defined', owner: null },
      ],
    });
  }

  removeTask(index: number): void {
    const tasks = this.activeItem()?.definition.tasks ?? [];
    this.updateDefinition({ tasks: tasks.filter((_, position) => position !== index) });
  }

  updateCriterion(index: number, description: string): void {
    const criteria = this.activeItem()?.definition.acceptanceCriteria ?? [];
    this.updateDefinition({
      acceptanceCriteria: criteria.map((criterion, position) =>
        position === index ? { ...criterion, description } : criterion
      ),
    });
  }

  addCriterion(): void {
    const criteria = this.activeItem()?.definition.acceptanceCriteria ?? [];
    this.updateDefinition({
      acceptanceCriteria: [
        ...criteria,
        { id: `CA-${String(criteria.length + 1).padStart(2, '0')}`, description: '' },
      ],
    });
  }

  removeCriterion(index: number): void {
    const criteria = this.activeItem()?.definition.acceptanceCriteria ?? [];
    const next = criteria
      .filter((_, position) => position !== index)
      .map((criterion, position) => ({
        ...criterion,
        id: `CA-${String(position + 1).padStart(2, '0')}`,
      }));
    this.updateDefinition({ acceptanceCriteria: next });
  }

  async searchFeatures(): Promise<void> {
    await this.runBusy(async () => {
      const projectId = this.selectedProjectId();
      if (!projectId) throw new Error('Select a configured project first.');
      this.features.set(await this.service.searchProjectFeatures(projectId, this.search()));
    });
  }

  async searchStories(): Promise<void> {
    await this.runBusy(async () => {
      const projectId = this.selectedProjectId();
      if (!projectId) throw new Error('Select a configured project first.');
      this.stories.set(await this.service.searchProjectStories(projectId, this.search()));
    });
  }

  chooseStory(story: RallyReference): void {
    this.updateDefinition({
      rallyId: story.FormattedID ?? null,
      title: story.Name?.replace(/^\[PDH\]\s*(?:\[[^\]]+\]\s*){0,2}/, '').trim() ?? '',
    });
    this.stories.set([]);
  }

  async searchMilestones(): Promise<void> {
    await this.runBusy(async () => {
      const projectId = this.selectedProjectId();
      if (!projectId) throw new Error('Select a configured project first.');
      this.milestones.set(await this.service.searchMilestones(projectId, this.search()));
    });
  }

  chooseFeature(feature: RallyReference): void {
    this.updateDefinition({ feature: feature.FormattedID ?? feature._ref ?? null });
    this.features.set([]);
  }

  addMilestone(milestone: RallyReference): void {
    const id = milestone.FormattedID;
    if (!id) return;
    const values = this.activeItem()?.definition.milestones ?? [];
    if (!values.includes(id)) this.updateDefinition({ milestones: [...values, id] });
  }

  removeMilestone(id: string): void {
    const values = this.activeItem()?.definition.milestones ?? [];
    this.updateDefinition({ milestones: values.filter(value => value !== id) });
  }

  openPreview(): void {
    const dialog = this.previewDialog()?.nativeElement;
    if (dialog && !dialog.open) dialog.showModal();
  }

  closePreview(): void {
    const dialog = this.previewDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
  }

  async publish(): Promise<void> {
    const item = this.activeItem();
    const projectId = this.selectedProjectId();
    if (!item || !projectId) {
      this.error.set('Select a configured Warren project before publishing.');
      return;
    }
    const issues = validateWorkItem(item.definition);
    if (issues.length) {
      this.updateItem(item.id, { issues, status: 'invalid' });
      this.error.set('Resolve the validation issues before publishing.');
      return;
    }
    this.closePreview();
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await this.service.saveImportDefinition(item.id, item.definition);
      const result =
        item.definition.operation === 'UPDATE'
          ? await this.service
              .updateStoryContent(projectId, item.definition.rallyId ?? '', item.definition)
              .then(story => ({
                rallyId: story.FormattedID ?? item.definition.rallyId ?? '',
                rallyObjectId: String(story.ObjectID ?? ''),
                rallyUrl: story.RallyUrl ?? '',
                warnings: [] as string[],
              }))
          : await this.service.publishImport(item.id, projectId, item.definition);
      const updated: ImportedWorkItem = {
        ...item,
        status: 'published',
        rallyId: result.rallyId,
        rallyUrl: result.rallyUrl,
        publicationWarnings: result.warnings,
        publicationError: undefined,
        dirty: false,
      };
      this.updateItem(item.id, updated);
      this.notice.set(`Published ${result.rallyId} to Rally.`);
    } catch (error) {
      const message = this.errorMessage(error, 'Could not publish the User Story.');
      this.updateItem(item.id, {
        status: 'publication-error',
        publicationError: message,
      });
      this.error.set(message);
    } finally {
      this.busy.set(false);
    }
  }

  async saveDraft(): Promise<void> {
    const item = this.activeItem();
    if (!item || !item.dirty || this.busy()) return;
    await this.runBusy(async () => {
      await this.service.saveImportDefinition(item.id, item.definition);
      this.updateItem(item.id, { dirty: false });
      this.notice.set('Draft saved to Warren’s managed inbox.');
    });
  }

  requestDelete(item: ImportedWorkItem): void {
    this.pendingDelete.set(item);
    queueMicrotask(() => {
      const dialog = this.deleteDialog()?.nativeElement;
      if (dialog && !dialog.open) dialog.showModal();
    });
  }

  cancelDelete(): void {
    const dialog = this.deleteDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
    this.pendingDelete.set(null);
  }

  async confirmDelete(): Promise<void> {
    const item = this.pendingDelete();
    if (!item) return;
    this.cancelDelete();
    await this.runBusy(async () => {
      await this.service.deleteImport(item.id);
      this.items.update(items => items.filter(existing => existing.id !== item.id));
      if (this.activeId() === item.id) this.activeId.set('');
      this.notice.set(`${item.fileName} removed from the Warren inbox.`);
    });
  }

  private updateItem(id: string, patch: Partial<ImportedWorkItem> | ImportedWorkItem): void {
    this.items.update(items => items.map(item => (item.id === id ? { ...item, ...patch } : item)));
  }

  private async runBusy(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await action();
    } catch (error) {
      this.error.set(this.errorMessage(error, 'The Warren request failed.'));
    } finally {
      this.busy.set(false);
    }
  }

  private errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
  }
}
