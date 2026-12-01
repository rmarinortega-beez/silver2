import { mergeRefreshedImport, parseWorkItemMarkdown, validateWorkItem } from './work-item-import';

const validCreate = `---
schemaVersion: 1
operation: CREATE
type: USER_STORY
component: CORE
category: BACKEND
title: Add a stable import flow
feature: null
rallyId: null
owner: null
milestones: []
tasks:
  - rallyId: null
    name: Add parser tests
    description: Cover valid input.
    notes: ""
    state: Defined
    owner: null
---

# Description

Como usuario quiero importar una historia para revisar su contenido antes de publicar.

# Notes

Retain this note.

# Acceptance Criteria

- CA-01: Invalid YAML is shown to the user.
`;

describe('work item Markdown import', () => {
  it('parses valid front matter and required Markdown sections', () => {
    const item = parseWorkItemMarkdown(validCreate, 'story.md');

    expect(item.status).toBe('missing-feature');
    expect(item.definition.title).toBe('Add a stable import flow');
    expect(item.definition.tasks[0].name).toBe('Add parser tests');
    expect(item.definition.acceptanceCriteria[0].id).toBe('CA-01');
    expect(item.issues).toEqual([]);
    expect(item.warnings).toEqual([]);
  });

  it('reports malformed YAML, invalid headings, and invalid criterion formats', () => {
    const item = parseWorkItemMarkdown(
      '---\noperation: [invalid\n---\n# Intro\nwrong\n',
      'broken.md'
    );

    expect(item.status).toBe('invalid');
    expect(item.issues.some(issue => issue.includes('Could not parse Markdown front matter'))).toBe(
      true
    );
    expect(item.issues.some(issue => issue.includes('exactly # Description'))).toBe(true);
  });

  it('validates required fields before publication and preserves update rules', () => {
    const item = parseWorkItemMarkdown(
      validCreate.replace('feature: null', 'feature: F123'),
      'story.md'
    );
    const issues = validateWorkItem({
      ...item.definition,
      title: '',
      feature: null,
      acceptanceCriteria: [],
    });

    expect(issues).toContain('Title must not be empty.');
    expect(issues).toContain('Select a Feature before publishing.');
    expect(issues).toContain('At least one acceptance criterion is required.');
  });

  it('preserves dirty local definitions when the inbox is refreshed', () => {
    const stored = parseWorkItemMarkdown(validCreate, 'story.md');
    const dirty = {
      ...stored,
      definition: { ...stored.definition, title: 'Local edit' },
      dirty: true,
    };
    const unchangedRefresh = parseWorkItemMarkdown(validCreate, 'story.md', {
      id: stored.id,
      fileName: stored.fileName,
      status: 'PENDING',
      markdown: validCreate,
    });

    expect(mergeRefreshedImport(dirty, unchangedRefresh)).toEqual(dirty);

    const synchronized = parseWorkItemMarkdown(
      validCreate.replace('title: Add a stable import flow', 'title: Local edit'),
      'story.md',
      {
        id: stored.id,
        fileName: stored.fileName,
        status: 'PENDING',
        markdown: validCreate,
      }
    );
    expect(mergeRefreshedImport(dirty, synchronized).dirty).toBe(false);
  });
});
