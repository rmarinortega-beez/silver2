import { parse as parseYaml } from 'yaml';

export type WorkItemOperation = 'CREATE' | 'UPDATE';
export type WorkItemComponent = 'DS' | 'CORE' | 'ADAPTER';
export type WorkItemCategory =
  'BACKEND' | 'ANALYSIS' | 'API' | 'DATABASE' | 'FRONTEND' | 'CONFIGURATION' | 'BUG';

export interface AcceptanceCriterion {
  id: string;
  description: string;
}

export interface WorkItemTask {
  rallyId: string | null;
  name: string;
  description: string;
  notes: string;
  state: string;
  owner: string | null;
}

export interface WorkItemDefinition {
  schemaVersion: 1;
  operation: WorkItemOperation;
  type: 'USER_STORY';
  component: WorkItemComponent;
  category: WorkItemCategory;
  title: string;
  feature: string | null;
  rallyId: string | null;
  description: string;
  notes: string;
  acceptanceCriteria: AcceptanceCriterion[];
  tasks: WorkItemTask[];
  milestones: string[];
  owner: string | null;
}

export interface ImportedWorkItem {
  id: string;
  fileName: string;
  markdown: string;
  definition: WorkItemDefinition;
  issues: string[];
  warnings: string[];
  status: 'invalid' | 'missing-feature' | 'ready' | 'published' | 'publication-error';
  rallyId?: string;
  rallyUrl?: string;
  publicationError?: string;
  publicationWarnings?: string[];
  dirty: boolean;
}

export interface StoredWorkItemImport {
  id: string;
  fileName: string;
  status: string;
  rallyId?: string;
  rallyUrl?: string;
  publicationError?: string;
  publicationWarnings?: string[];
  markdown: string;
}

export interface PublicationResult {
  rallyId: string;
  rallyObjectId: string;
  rallyUrl: string;
  warnings: string[];
}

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
const requiredHeadings = ['Description', 'Notes', 'Acceptance Criteria'];

export function emptyWorkItemDefinition(): WorkItemDefinition {
  return {
    schemaVersion: 1,
    operation: 'CREATE',
    type: 'USER_STORY',
    component: 'CORE',
    category: 'BACKEND',
    title: '',
    feature: null,
    rallyId: null,
    description: '',
    notes: '',
    acceptanceCriteria: [],
    tasks: [],
    milestones: [],
    owner: null,
  };
}

function nullableString(value: unknown, field: string, issues: string[]): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') {
    issues.push(`${field}: expected a string or null.`);
    return null;
  }
  return value.trim() || null;
}

function headingsFrom(body: string, issues: string[]): RegExpMatchArray[] {
  const headings = [...body.matchAll(/^# (.+?)\s*$/gm)];
  const names = headings.map(heading => heading[1]?.trim() ?? '');
  if (
    names.length !== requiredHeadings.length ||
    names.some((name, index) => name !== requiredHeadings[index])
  ) {
    issues.push(
      'Markdown must contain exactly # Description, # Notes, and # Acceptance Criteria, in that order.'
    );
  }
  return headings;
}

function parseDefinition(source: string, issues: string[]): WorkItemDefinition {
  const definition = emptyWorkItemDefinition();
  const match = source.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)([\s\S]*)$/);
  if (!match) {
    issues.push('Expected YAML front matter enclosed by --- delimiters.');
    return definition;
  }
  const body = match[2] ?? '';
  const headings = headingsFrom(body, issues);

  let value: unknown;
  try {
    value = parseYaml(match[1] ?? '', { strict: true, uniqueKeys: true });
  } catch (error) {
    issues.push(
      `Could not parse Markdown front matter: ${error instanceof Error ? error.message : 'unknown error'}`
    );
    return definition;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    issues.push('Front matter must be a YAML object.');
    return definition;
  }
  const metadata = value as Record<string, unknown>;
  if (metadata['schemaVersion'] !== 1) issues.push('schemaVersion: expected 1.');
  if (metadata['operation'] !== 'CREATE' && metadata['operation'] !== 'UPDATE') {
    issues.push('operation: expected CREATE or UPDATE.');
  } else {
    definition.operation = metadata['operation'];
  }
  if (metadata['type'] !== 'USER_STORY') issues.push('type: expected USER_STORY.');
  if (
    typeof metadata['component'] !== 'string' ||
    !components.includes(metadata['component'] as WorkItemComponent)
  ) {
    issues.push(`component: expected one of ${components.join(', ')}.`);
  } else {
    definition.component = metadata['component'] as WorkItemComponent;
  }
  if (
    typeof metadata['category'] !== 'string' ||
    !categories.includes(metadata['category'] as WorkItemCategory)
  ) {
    issues.push(`category: expected one of ${categories.join(', ')}.`);
  } else {
    definition.category = metadata['category'] as WorkItemCategory;
  }
  if (typeof metadata['title'] !== 'string' || !metadata['title'].trim()) {
    issues.push('title: Title must not be empty.');
  } else {
    definition.title = metadata['title'].trim();
  }
  definition.feature = nullableString(metadata['feature'], 'feature', issues);
  definition.rallyId = nullableString(metadata['rallyId'], 'rallyId', issues);
  definition.owner = nullableString(metadata['owner'], 'owner', issues);

  if (metadata['milestones'] !== undefined) {
    if (
      !Array.isArray(metadata['milestones']) ||
      metadata['milestones'].some(item => typeof item !== 'string')
    ) {
      issues.push('milestones: expected a list of Rally Milestone IDs.');
    } else {
      definition.milestones = metadata['milestones'].map(item => String(item).trim());
    }
  }
  if (metadata['tasks'] !== undefined) {
    if (!Array.isArray(metadata['tasks'])) {
      issues.push('tasks: expected a list.');
    } else {
      definition.tasks = metadata['tasks'].flatMap((item, index) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          issues.push(`tasks.${index}: expected an object.`);
          return [];
        }
        const task = item as Record<string, unknown>;
        if (typeof task['name'] !== 'string' || !task['name'].trim()) {
          issues.push(`tasks.${index}.name: Task name must not be empty.`);
          return [];
        }
        for (const field of ['description', 'notes'] as const) {
          if (task[field] !== undefined && typeof task[field] !== 'string') {
            issues.push(`tasks.${index}.${field}: expected a string.`);
          }
        }
        const state =
          typeof task['state'] === 'string' && task['state'].trim()
            ? task['state'].trim()
            : 'Defined';
        return [
          {
            rallyId: nullableString(task['rallyId'], `tasks.${index}.rallyId`, issues),
            name: task['name'].trim(),
            description: typeof task['description'] === 'string' ? task['description'] : '',
            notes: typeof task['notes'] === 'string' ? task['notes'] : '',
            state,
            owner: nullableString(task['owner'], `tasks.${index}.owner`, issues),
          },
        ];
      });
    }
  }

  const sections = new Map<string, string>();
  headings.forEach((heading, index) => {
    const name = heading[1]?.trim();
    const start = (heading.index ?? 0) + heading[0].length;
    const end = headings[index + 1]?.index ?? body.length;
    if (name) sections.set(name, body.slice(start, end).trim());
  });
  definition.description = sections.get('Description') ?? '';
  definition.notes = sections.get('Notes') ?? '';
  if (!definition.description) issues.push('Description must not be empty.');
  if (definition.operation === 'UPDATE' && !definition.rallyId) {
    issues.push('Rally User Story ID is required for UPDATE.');
  }
  definition.milestones.forEach(milestone => {
    if (!/^MI\d+$/i.test(milestone)) {
      issues.push(`Milestones must use Rally FormattedID values such as MI123: ${milestone}.`);
    }
  });
  const taskIds = new Set<string>();
  definition.tasks.forEach(task => {
    if (!task.rallyId) return;
    if (!/^TA\d+$/i.test(task.rallyId)) {
      issues.push(`Task IDs must use Rally FormattedID values such as TA123: ${task.rallyId}.`);
    }
    if (taskIds.has(task.rallyId.toUpperCase())) {
      issues.push(`Duplicate Rally Task ID: ${task.rallyId}.`);
    }
    taskIds.add(task.rallyId.toUpperCase());
  });

  const criteriaLines = (sections.get('Acceptance Criteria') ?? '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
  const seenCriteria = new Set<string>();
  definition.acceptanceCriteria = criteriaLines.flatMap(line => {
    const criterion = line.match(/^-\s*(CA-\d{2}):\s*(.+)$/);
    if (!criterion?.[1] || !criterion[2]) {
      issues.push(`Acceptance criterion must use "- CA-xx: description": ${line}`);
      return [];
    }
    if (seenCriteria.has(criterion[1]))
      issues.push(`Duplicate acceptance criterion identifier: ${criterion[1]}.`);
    seenCriteria.add(criterion[1]);
    return [{ id: criterion[1], description: criterion[2].trim() }];
  });
  if (!definition.acceptanceCriteria.length)
    issues.push('At least one acceptance criterion is required.');
  definition.acceptanceCriteria.forEach((criterion, index) => {
    const expected = `CA-${String(index + 1).padStart(2, '0')}`;
    if (criterion.id !== expected) {
      issues.push(
        `Acceptance criteria must be sequential; expected ${expected} but found ${criterion.id}.`
      );
    }
  });
  return definition;
}

export function validateWorkItem(definition: WorkItemDefinition): string[] {
  const issues: string[] = [];
  if (!definition.title.trim()) issues.push('Title must not be empty.');
  if (definition.operation === 'CREATE' && !definition.feature?.trim()) {
    issues.push('Select a Feature before publishing.');
  }
  if (definition.operation === 'UPDATE' && !definition.rallyId?.trim()) {
    issues.push('Select an existing Rally User Story to update.');
  }
  if (
    definition.operation === 'UPDATE' &&
    definition.rallyId &&
    !/^US\d+$/i.test(definition.rallyId)
  ) {
    issues.push('Rally User Story ID must use a FormattedID such as US123.');
  }
  if (!definition.description.trim()) issues.push('Description must not be empty.');
  if (!definition.acceptanceCriteria.length)
    issues.push('At least one acceptance criterion is required.');
  if (definition.owner && !/^\d+$/.test(definition.owner))
    issues.push('Owner must be a numeric Rally User ID.');
  definition.milestones.forEach(milestone => {
    if (!/^MI\d+$/i.test(milestone)) issues.push(`Invalid Rally Milestone ID: ${milestone}.`);
  });
  definition.tasks.forEach((task, index) => {
    if (!task['name'].trim()) issues.push(`Task ${index + 1} must have a name.`);
    if (task['owner'] && !/^\d+$/.test(task['owner']))
      issues.push(`Task ${index + 1} Owner must be a numeric Rally User ID.`);
    if (task['rallyId'] && !/^TA\d+$/i.test(task['rallyId']))
      issues.push(`Invalid Rally Task ID: ${task['rallyId']}.`);
  });
  return issues;
}

export function parseWorkItemMarkdown(
  markdown: string,
  fileName: string,
  stored?: StoredWorkItemImport
): ImportedWorkItem {
  const issues: string[] = [];
  const definition = parseDefinition(markdown, issues);
  const warnings: string[] = [];
  if (definition.description && !definition.description.startsWith('Como usuario quiero')) {
    warnings.push('Description should start with "Como usuario quiero".');
  }
  if (definition.description && !/\bpara\b/i.test(definition.description)) {
    warnings.push('Description should include a functional objective introduced by "para".');
  }
  let status: ImportedWorkItem['status'] = issues.length ? 'invalid' : 'ready';
  if (!issues.length && definition.operation === 'CREATE' && !definition.feature)
    status = 'missing-feature';
  if (stored?.status === 'PUBLISHED') status = 'published';
  if (stored?.status === 'PUBLICATION_ERROR' || stored?.status === 'FAILED')
    status = 'publication-error';
  return {
    id: stored?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    fileName: stored?.fileName ?? fileName,
    markdown,
    definition,
    issues: [...new Set(issues)],
    warnings: [...new Set(warnings)],
    status,
    rallyId: stored?.rallyId,
    rallyUrl: stored?.rallyUrl,
    publicationError: stored?.publicationError,
    publicationWarnings: stored?.publicationWarnings,
    dirty: false,
  };
}

export function mergeRefreshedImport(
  previous: ImportedWorkItem | undefined,
  incoming: ImportedWorkItem
): ImportedWorkItem {
  if (!previous?.dirty) return incoming;
  if (JSON.stringify(previous.definition) !== JSON.stringify(incoming.definition)) return previous;
  return { ...incoming, dirty: false };
}
