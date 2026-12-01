import { HttpErrorResponse } from '@angular/common/http';
import { NgClass } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { environment } from '@env/environment';

import {
  CaptureTriageStatus,
  PersonalCapture,
  PersonalComment,
  PersonalTask,
  PersonalTaskInput,
  PersonalTaskPriority,
  PersonalWorkState,
  PlanningSettings,
  WarrenPersonalPlanningService,
} from './warren-personal-planning.service';
import { PersonalTaskProposals } from './personal-task-proposals';

type TaskView = 'active' | 'today' | 'unplanned' | 'all' | 'archived';
type CaptureView = 'inbox' | 'ideas' | 'dismissed';

const DEFAULT_SETTINGS: PlanningSettings = { dueSoonDays: 3, inactiveDays: 7 };

function localDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function emptyTaskInput(state: string): PersonalTaskInput {
  return {
    title: '',
    description: '',
    state,
    priority: 'MEDIUM',
    order: null,
    projectLabel: null,
    repositoryLabel: null,
    plannedAt: null,
    plannedEndAt: null,
    dueAt: null,
    estimatedHours: null,
    labels: [],
    dependsOnIds: [],
  };
}

function taskInputFromTask(task: PersonalTask): PersonalTaskInput {
  return {
    title: task.title,
    description: task.description,
    state: task.state,
    priority: task.priority,
    order: task.order,
    projectLabel: task.projectLabel,
    repositoryLabel: task.repositoryLabel,
    plannedAt: task.plannedAt,
    plannedEndAt: task.plannedEndAt,
    dueAt: task.dueAt,
    estimatedHours: task.estimatedHours,
    labels: task.labels,
    dependsOnIds: task.dependsOnIds,
  };
}

@Component({
  selector: 'app-personal-planning',
  imports: [
    FormsModule,
    MatButtonModule,
    MatCardModule,
    NgClass,
    PersonalTaskProposals,
    TranslatePipe,
  ],
  templateUrl: './personal-planning.html',
  styleUrl: './personal-planning.scss',
})
export class PersonalPlanning implements OnInit {
  private readonly service = inject(WarrenPersonalPlanningService);
  private readonly translate = inject(TranslateService);
  readonly taskAction = `${environment.warrenApiUrl}/api/personal-planning/items`;
  readonly captureAction = `${this.taskAction}/captures`;
  readonly settingsAction = `${this.taskAction}/workflow/settings`;

  readonly tasks = signal<PersonalTask[]>([]);
  readonly archivedTasks = signal<PersonalTask[]>([]);
  readonly states = signal<PersonalWorkState[]>([]);
  readonly settings = signal<PlanningSettings>(DEFAULT_SETTINGS);
  readonly captures = signal<PersonalCapture[]>([]);
  readonly taskView = signal<TaskView>('active');
  readonly captureView = signal<CaptureView>('inbox');
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly loadedAt = signal('');

  readonly taskEditorOpen = signal(false);
  readonly editingTaskId = signal<string | null>(null);
  readonly taskDraft = signal<PersonalTaskInput>(emptyTaskInput(''));
  readonly taskSaving = signal(false);

  readonly captureDraft = signal('');
  readonly captureSaving = signal(false);
  readonly busyCaptureId = signal<string | null>(null);
  readonly captureTaskTitles = signal<Record<string, string>>({});

  readonly commentsTask = signal<PersonalTask | null>(null);
  readonly comments = signal<PersonalComment[]>([]);
  readonly commentsLoading = signal(false);
  readonly commentDraft = signal('');
  readonly editingCommentId = signal<string | null>(null);
  readonly pendingDeleteComment = signal<PersonalComment | null>(null);
  readonly commentSaving = signal(false);

  readonly settingsOpen = signal(false);
  readonly draftSettings = signal<PlanningSettings>(DEFAULT_SETTINGS);
  readonly draftStates = signal<PersonalWorkState[]>([]);
  readonly settingsSaving = signal(false);

  readonly inboxCount = computed(
    () => this.captures().filter(capture => capture.triageStatus === 'INBOX').length
  );
  readonly activeCount = computed(
    () => this.tasks().filter(task => !this.isCompleted(task)).length
  );
  readonly plannedTodayCount = computed(
    () =>
      this.tasks().filter(task => !this.isCompleted(task) && this.isPlannedForToday(task)).length
  );
  readonly completedCount = computed(
    () => this.tasks().filter(task => this.isCompleted(task)).length
  );
  readonly visibleTasks = computed(() => {
    const selectedView = this.taskView();
    if (selectedView === 'archived') return this.archivedTasks();
    if (selectedView === 'all') return this.tasks();
    if (selectedView === 'today') {
      return this.tasks().filter(task => !this.isCompleted(task) && this.isPlannedForToday(task));
    }
    if (selectedView === 'unplanned') {
      return this.tasks().filter(task => !this.isCompleted(task) && task.plannedAt === null);
    }
    return this.tasks().filter(task => !this.isCompleted(task));
  });
  readonly visibleCaptures = computed(() => {
    if (this.captureView() === 'inbox') {
      return this.captures().filter(capture => capture.triageStatus === 'INBOX');
    }
    if (this.captureView() === 'ideas') {
      return this.captures().filter(
        capture => capture.type === 'IDEA' && capture.triageStatus === 'TRIAGED'
      );
    }
    return this.captures().filter(capture => capture.triageStatus === 'DISMISSED');
  });
  readonly canSaveSettings = computed(() => {
    const states = this.draftStates();
    const names = states.map(state => state.name.trim().toLocaleLowerCase());
    const settings = this.draftSettings();
    return (
      states.length > 0 &&
      states.every(state => state.name.trim().length > 0 && state.name.trim().length <= 40) &&
      new Set(names).size === names.length &&
      states.some(state => state.behavior === 'COMPLETED') &&
      Number.isInteger(settings.dueSoonDays) &&
      settings.dueSoonDays >= 0 &&
      settings.dueSoonDays <= 365 &&
      Number.isInteger(settings.inactiveDays) &&
      settings.inactiveDays >= 1 &&
      settings.inactiveDays <= 365
    );
  });

  ngOnInit(): void {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const [tasks, archivedTasks, states, captures, settings] = await Promise.all([
        this.service.listTasks(),
        this.service.listArchivedTasks(),
        this.service.listStates(),
        this.service.listCaptures(),
        this.service.getSettings(),
      ]);
      this.tasks.set(tasks);
      this.archivedTasks.set(archivedTasks);
      this.states.set(states);
      this.captures.set(captures);
      this.settings.set(settings);
      if (!this.settingsOpen()) {
        this.draftSettings.set(settings);
        this.draftStates.set(states);
      }
      if (this.commentsTask()) {
        const updatedTask = [...tasks, ...archivedTasks].find(
          task => task.id === this.commentsTask()?.id
        );
        if (updatedTask) this.commentsTask.set(updatedTask);
      }
      this.loadedAt.set(
        new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
          new Date()
        )
      );
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  openCreateTask(): void {
    const initialState =
      this.states().find(state => state.behavior === 'ACTIVE')?.id ?? this.states()[0]?.id ?? '';
    this.editingTaskId.set(null);
    this.taskDraft.set(emptyTaskInput(initialState));
    this.taskEditorOpen.set(true);
    this.error.set('');
    this.notice.set('');
  }

  openEditTask(task: PersonalTask): void {
    this.editingTaskId.set(task.id);
    this.taskDraft.set(taskInputFromTask(task));
    this.taskEditorOpen.set(true);
    this.error.set('');
    this.notice.set('');
  }

  closeTaskEditor(): void {
    this.taskEditorOpen.set(false);
    this.editingTaskId.set(null);
  }

  updateTaskDraft(patch: Partial<PersonalTaskInput>): void {
    this.taskDraft.update(draft => ({ ...draft, ...patch }));
  }

  updateTaskText(field: 'projectLabel' | 'repositoryLabel', value: string): void {
    this.updateTaskDraft({ [field]: value.trim() ? value : null });
  }

  updateTaskList(field: 'labels' | 'dependsOnIds', value: string): void {
    const values = value
      .split(',')
      .map(item => item.trim())
      .filter(Boolean);
    this.updateTaskDraft({ [field]: values });
  }

  updateTaskNumber(field: 'order' | 'estimatedHours', value: number | null): void {
    this.updateTaskDraft({ [field]: value });
  }

  captureTaskTitle(capture: PersonalCapture): string {
    return (
      this.captureTaskTitles()[capture.id] ??
      capture.content.split(/\r?\n/, 1)[0]?.slice(0, 200) ??
      ''
    );
  }

  async saveTask(): Promise<void> {
    const draft = this.taskDraft();
    if (!draft.title.trim() || this.taskSaving()) return;
    this.taskSaving.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const editingId = this.editingTaskId();
      if (editingId) {
        await this.service.updateTask(editingId, { ...draft, title: draft.title.trim() });
        this.notice.set(this.translate.instant('personalPlanning.notices.taskUpdated'));
      } else {
        await this.service.createTask({ ...draft, title: draft.title.trim() });
        this.notice.set(this.translate.instant('personalPlanning.notices.taskCreated'));
      }
      this.closeTaskEditor();
      await this.refresh();
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    } finally {
      this.taskSaving.set(false);
    }
  }

  async changeTaskState(task: PersonalTask, state: string): Promise<void> {
    if (task.state === state) return;
    await this.persistTask(task, { ...taskInputFromTask(task), state });
  }

  async archiveTask(task: PersonalTask): Promise<void> {
    this.error.set('');
    try {
      const archived = await this.service.archiveTask(task.id);
      this.tasks.update(tasks => tasks.filter(item => item.id !== task.id));
      this.archivedTasks.update(tasks => [archived, ...tasks]);
      this.notice.set(this.translate.instant('personalPlanning.notices.taskArchived'));
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    }
  }

  async restoreTask(task: PersonalTask): Promise<void> {
    this.error.set('');
    try {
      const restored = await this.service.restoreTask(task.id);
      this.archivedTasks.update(tasks => tasks.filter(item => item.id !== task.id));
      this.tasks.update(tasks => [restored, ...tasks]);
      this.notice.set(this.translate.instant('personalPlanning.notices.taskRestored'));
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    }
  }

  openSettings(): void {
    this.draftSettings.set({ ...this.settings() });
    this.draftStates.set(this.states().map(state => ({ ...state })));
    this.settingsOpen.set(true);
    this.error.set('');
  }

  closeSettings(): void {
    this.settingsOpen.set(false);
  }

  addState(): void {
    const id = `state-${crypto.randomUUID()}`;
    this.draftStates.update(states => [
      ...states,
      { id, name: '', behavior: 'ACTIVE', position: states.length },
    ]);
  }

  updateState(id: string, patch: Partial<Pick<PersonalWorkState, 'name' | 'behavior'>>): void {
    this.draftStates.update(states =>
      states.map(state => (state.id === id ? { ...state, ...patch } : state))
    );
  }

  moveState(id: string, offset: -1 | 1): void {
    this.draftStates.update(current => {
      const index = current.findIndex(state => state.id === id);
      const target = index + offset;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const reordered = [...current];
      const [state] = reordered.splice(index, 1);
      if (!state) return current;
      reordered.splice(target, 0, state);
      return reordered.map((item, position) => ({ ...item, position }));
    });
  }

  removeState(id: string): void {
    this.draftStates.update(states =>
      states.filter(state => state.id !== id).map((state, position) => ({ ...state, position }))
    );
  }

  updateSettings(patch: Partial<PlanningSettings>): void {
    this.draftSettings.update(settings => ({ ...settings, ...patch }));
  }

  async savePreferences(): Promise<void> {
    if (!this.canSaveSettings() || this.settingsSaving()) return;
    this.settingsSaving.set(true);
    this.error.set('');
    try {
      const savedStates = await this.service.saveStates(this.draftStates());
      const savedSettings = await this.service.saveSettings(this.draftSettings());
      this.states.set(savedStates);
      this.draftStates.set(savedStates);
      this.settings.set(savedSettings);
      this.draftSettings.set(savedSettings);
      this.settingsOpen.set(false);
      this.notice.set(this.translate.instant('personalPlanning.notices.preferencesSaved'));
      await this.refresh();
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    } finally {
      this.settingsSaving.set(false);
    }
  }

  async createCapture(): Promise<void> {
    const content = this.captureDraft().trim();
    if (!content || this.captureSaving()) return;
    this.captureSaving.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await this.service.createCapture(content);
      this.captureDraft.set('');
      this.captureView.set('inbox');
      this.notice.set(this.translate.instant('personalPlanning.notices.captureSaved'));
      await this.refresh();
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    } finally {
      this.captureSaving.set(false);
    }
  }

  setCaptureTaskTitle(id: string, title: string): void {
    this.captureTaskTitles.update(titles => ({ ...titles, [id]: title }));
  }

  async classifyCapture(capture: PersonalCapture, type: 'TASK' | 'IDEA'): Promise<void> {
    const inferredTitle = capture.content.split(/\r?\n/, 1)[0]?.trim().slice(0, 200) ?? '';
    const title = (this.captureTaskTitles()[capture.id] ?? inferredTitle).trim();
    if (type === 'TASK' && !title) return;
    this.busyCaptureId.set(capture.id);
    this.error.set('');
    try {
      const result = await this.service.triageCapture(
        capture.id,
        type === 'TASK' ? { type, title } : { type }
      );
      this.notice.set(
        this.translate.instant(
          type === 'TASK'
            ? 'personalPlanning.notices.captureTaskCreated'
            : 'personalPlanning.notices.captureKeptAsIdea'
        )
      );
      if (result.task) this.tasks.update(tasks => [result.task!, ...tasks]);
      await this.refresh();
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    } finally {
      this.busyCaptureId.set(null);
    }
  }

  async dismissCapture(capture: PersonalCapture): Promise<void> {
    await this.updateCapture(capture, 'dismiss');
  }

  async restoreCapture(capture: PersonalCapture): Promise<void> {
    await this.updateCapture(capture, 'restore');
  }

  async openComments(task: PersonalTask): Promise<void> {
    this.commentsTask.set(task);
    this.comments.set([]);
    this.commentDraft.set('');
    this.editingCommentId.set(null);
    this.commentsLoading.set(true);
    this.error.set('');
    try {
      this.comments.set(await this.service.listComments(task.id));
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    } finally {
      this.commentsLoading.set(false);
    }
  }

  commentsAction(): string {
    const taskId = this.commentsTask()?.id;
    return taskId ? `${this.taskAction}/${encodeURIComponent(taskId)}/comments` : this.taskAction;
  }

  closeComments(): void {
    this.commentsTask.set(null);
    this.comments.set([]);
    this.commentDraft.set('');
    this.editingCommentId.set(null);
  }

  startEditComment(comment: PersonalComment): void {
    this.editingCommentId.set(comment.id);
    this.commentDraft.set(comment.body);
  }

  clearCommentDraft(): void {
    this.editingCommentId.set(null);
    this.commentDraft.set('');
  }

  async saveComment(): Promise<void> {
    const task = this.commentsTask();
    const body = this.commentDraft().trim();
    if (!task || !body || this.commentSaving()) return;
    this.commentSaving.set(true);
    this.error.set('');
    try {
      const commentId = this.editingCommentId();
      const saved = commentId
        ? await this.service.updateComment(commentId, body)
        : await this.service.addComment(task.id, body);
      this.comments.update(comments =>
        commentId
          ? comments.map(comment => (comment.id === saved.id ? saved : comment))
          : [...comments, saved]
      );
      this.commentsTask.update(current =>
        current ? { ...current, commentCount: current.commentCount + (commentId ? 0 : 1) } : current
      );
      this.clearCommentDraft();
      await this.refresh();
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    } finally {
      this.commentSaving.set(false);
    }
  }

  openDeleteComment(comment: PersonalComment, dialog: HTMLDialogElement): void {
    this.pendingDeleteComment.set(comment);
    dialog.showModal();
  }

  onDeleteDialogClose(event: Event): void {
    const dialog = event.currentTarget;
    if (!(dialog instanceof HTMLDialogElement)) return;
    const action = dialog.returnValue;
    dialog.returnValue = '';
    const comment = this.pendingDeleteComment();
    this.pendingDeleteComment.set(null);
    if (action === 'delete' && comment) void this.performDeleteComment(comment);
  }

  private async performDeleteComment(comment: PersonalComment): Promise<void> {
    this.error.set('');
    try {
      await this.service.deleteComment(comment.id);
      this.comments.update(comments => comments.filter(item => item.id !== comment.id));
      this.commentsTask.update(current =>
        current ? { ...current, commentCount: Math.max(0, current.commentCount - 1) } : current
      );
      if (this.editingCommentId() === comment.id) this.clearCommentDraft();
      await this.refresh();
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    }
  }

  stateName(stateId: string): string {
    return this.states().find(state => state.id === stateId)?.name || stateId;
  }

  stateBehavior(stateId: string): string {
    return (
      this.states()
        .find(state => state.id === stateId)
        ?.behavior.toLowerCase() || 'active'
    );
  }

  priorityLabel(priority: PersonalTask['priority']): string {
    return this.translate.instant(`personalPlanning.priority.${priority}`);
  }

  sourceLabel(task: PersonalTask): string {
    return this.translate.instant(
      task.sourceType === 'RALLY'
        ? 'personalPlanning.source.rally'
        : 'personalPlanning.source.personal'
    );
  }

  captureStatusLabel(status: CaptureTriageStatus): string {
    return this.translate.instant(`personalPlanning.captureStatus.${status}`);
  }

  priorityClass(priority: PersonalTask['priority']): string {
    return `priority-${priority.toLowerCase()}`;
  }

  stateClass(stateId: string): string {
    return `state-${this.stateBehavior(stateId)}`;
  }

  formatInstant(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.valueOf())) return value;
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
      date
    );
  }

  taskLabelsValue(): string {
    return this.taskDraft().labels.join(', ');
  }

  taskDependenciesValue(): string {
    return this.taskDraft().dependsOnIds.join(', ');
  }

  trackState(_index: number, state: PersonalWorkState): string {
    return state.id;
  }

  trackTask(_index: number, task: PersonalTask): string {
    return task.id;
  }

  trackCapture(_index: number, capture: PersonalCapture): string {
    return capture.id;
  }

  trackComment(_index: number, comment: PersonalComment): string {
    return comment.id;
  }

  private async persistTask(task: PersonalTask, input: PersonalTaskInput): Promise<void> {
    this.error.set('');
    try {
      const updated = await this.service.updateTask(task.id, input);
      this.tasks.update(tasks => tasks.map(item => (item.id === updated.id ? updated : item)));
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    }
  }

  private async updateCapture(
    capture: PersonalCapture,
    action: 'dismiss' | 'restore'
  ): Promise<void> {
    this.busyCaptureId.set(capture.id);
    this.error.set('');
    try {
      if (action === 'dismiss') await this.service.dismissCapture(capture.id);
      else await this.service.restoreCapture(capture.id);
      this.notice.set(
        this.translate.instant(
          action === 'dismiss'
            ? 'personalPlanning.notices.captureDismissed'
            : 'personalPlanning.notices.captureRestored'
        )
      );
      await this.refresh();
    } catch (error) {
      this.error.set(this.getErrorMessage(error));
    } finally {
      this.busyCaptureId.set(null);
    }
  }

  private isCompleted(task: PersonalTask): boolean {
    return this.states().some(state => state.id === task.state && state.behavior === 'COMPLETED');
  }

  private isPlannedForToday(task: PersonalTask): boolean {
    return task.plannedAt !== null && task.plannedAt <= localDateString();
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { message?: unknown } | null;
      if (typeof body?.message === 'string') return body.message;
      return this.translate.instant('personalPlanning.errors.request', { status: error.status });
    }
    return error instanceof Error
      ? error.message
      : this.translate.instant('personalPlanning.errors.load');
  }
}
