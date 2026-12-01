import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { WarrenRallyService } from '../rally/warren-rally.service';
import { Imports } from './imports';

describe('Imports', () => {
  let fixture: ComponentFixture<Imports>;
  let component: Imports;
  let api: {
    listImports: ReturnType<typeof vi.fn>;
    listProjects: ReturnType<typeof vi.fn>;
    getTeams: ReturnType<typeof vi.fn>;
    saveImportDefinition: ReturnType<typeof vi.fn>;
    publishImport: ReturnType<typeof vi.fn>;
    updateStoryContent: ReturnType<typeof vi.fn>;
    searchProjectStories: ReturnType<typeof vi.fn>;
    addMarkdownImport: ReturnType<typeof vi.fn>;
  };
  const markdown = `---
schemaVersion: 1
operation: CREATE
type: USER_STORY
component: CORE
category: BACKEND
title: Import a story
feature: F123
rallyId: null
owner: null
milestones: []
tasks: []
---

# Description

Como usuario quiero importar una historia para revisarla.

# Notes

Notes.

# Acceptance Criteria

- CA-01: The story is imported.
`;

  beforeEach(() => {
    api = {
      listImports: vi
        .fn()
        .mockResolvedValue([{ id: 'import-1', fileName: 'story.md', status: 'PENDING', markdown }]),
      listProjects: vi.fn().mockResolvedValue([
        {
          id: 'project-1',
          name: 'Silver',
          rallyProject: '12345',
          initiative: '',
          track: '',
          ag: null,
          teamId: null,
        },
      ]),
      getTeams: vi.fn().mockResolvedValue({
        teams: [],
        people: [{ id: 'person-1', name: 'Alex', rallyUserId: '456', teamIds: ['team-1'] }],
      }),
      saveImportDefinition: vi.fn().mockResolvedValue(undefined),
      publishImport: vi.fn().mockResolvedValue({
        rallyId: 'US456',
        rallyObjectId: '456',
        rallyUrl: 'https://rally.example.test/US456',
        warnings: [],
      }),
      updateStoryContent: vi.fn().mockResolvedValue({
        FormattedID: 'US123',
        ObjectID: 123,
        RallyUrl: 'https://rally.example.test/US123',
      }),
      searchProjectStories: vi.fn().mockResolvedValue([]),
      addMarkdownImport: vi
        .fn()
        .mockResolvedValueOnce({
          id: 'import-2',
          fileName: 'story-duplicate.md',
          status: 'PENDING',
          markdown,
        })
        .mockResolvedValueOnce({
          id: 'import-3',
          fileName: 'story-second-duplicate.md',
          status: 'PENDING',
          markdown,
        }),
    };
    TestBed.configureTestingModule({
      imports: [Imports],
      providers: [{ provide: WarrenRallyService, useValue: api }],
    });
    fixture = TestBed.createComponent(Imports);
    component = fixture.componentInstance;
  });

  it('loads the inbox and parses the pending Markdown definition', async () => {
    await component.load();

    expect(api.listImports).toHaveBeenCalledTimes(1);
    expect(component.items()[0].definition.title).toBe('Import a story');
    expect(component.items()[0].status).toBe('ready');
    expect(component.selectedProjectId()).toBe('project-1');
  });

  it('saves edited drafts before publishing a CREATE through the inbox endpoint', async () => {
    await component.load();
    component.updateDefinition({ title: 'Edited title' });

    await component.publish();

    expect(api.saveImportDefinition).toHaveBeenCalledWith(
      'import-1',
      component.items()[0].definition
    );
    expect(api.publishImport).toHaveBeenCalledWith(
      'import-1',
      'project-1',
      component.items()[0].definition
    );
    expect(api.updateStoryContent).not.toHaveBeenCalled();
    expect(component.items()[0].status).toBe('published');
    expect(component.items()[0].rallyId).toBe('US456');
  });

  it('publishes UPDATE definitions using the selected Story content endpoint', async () => {
    await component.load();
    component.updateDefinition({ operation: 'UPDATE', rallyId: 'US123' });

    await component.publish();

    expect(api.updateStoryContent).toHaveBeenCalledWith(
      'project-1',
      'US123',
      component.items()[0].definition
    );
    expect(api.publishImport).not.toHaveBeenCalled();
    expect(component.items()[0].status).toBe('published');
    expect(component.items()[0].rallyId).toBe('US123');
  });

  it('preserves local edits when draft persistence fails', async () => {
    await component.load();
    component.updateDefinition({ title: 'Unsaved title' });
    api.saveImportDefinition.mockRejectedValueOnce(new Error('Backend unavailable'));

    await component.saveDraft();

    expect(component.items()[0].definition.title).toBe('Unsaved title');
    expect(component.items()[0].dirty).toBe(true);
    expect(component.error()).toBe('Backend unavailable');
  });

  it('keeps same-name Markdown uploads as separate Warren inbox entries', async () => {
    await component.load();
    const files = [
      new File([markdown], 'story.md', { type: 'text/markdown' }),
      new File([markdown], 'story.md', { type: 'text/markdown' }),
    ];

    await component.importFiles(files as unknown as FileList);

    expect(api.addMarkdownImport).toHaveBeenCalledTimes(2);
    expect(api.addMarkdownImport.mock.calls).toEqual([
      ['story.md', markdown],
      ['story.md', markdown],
    ]);
    expect(component.items().map(item => item.id)).toEqual(['import-3', 'import-2', 'import-1']);
    expect(component.items()[0].fileName).toBe('story-second-duplicate.md');
  });
});
