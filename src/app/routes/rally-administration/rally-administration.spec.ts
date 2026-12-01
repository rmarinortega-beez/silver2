import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { WarrenRallyService } from '../rally/warren-rally.service';
import { RallyAdministration } from './rally-administration';

describe('RallyAdministration', () => {
  let fixture: ComponentFixture<RallyAdministration>;
  let component: RallyAdministration;
  let api: {
    getOrganization: ReturnType<typeof vi.fn>;
    listProjects: ReturnType<typeof vi.fn>;
    getTeams: ReturnType<typeof vi.fn>;
    getPeople: ReturnType<typeof vi.fn>;
    saveOrganization: ReturnType<typeof vi.fn>;
    saveProjects: ReturnType<typeof vi.fn>;
    saveTeams: ReturnType<typeof vi.fn>;
    savePeople: ReturnType<typeof vi.fn>;
    discoverProjects: ReturnType<typeof vi.fn>;
    discoverPeople: ReturnType<typeof vi.fn>;
    testConnection: ReturnType<typeof vi.fn>;
    clearApiKey: ReturnType<typeof vi.fn>;
    rotateEncryptionKey: ReturnType<typeof vi.fn>;
    deleteProject: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    const configuration = {
      rallyUrl: 'https://rally.example.test',
      workspace: 'workspace-1',
      apiKeyConfigured: 'configured',
      initiative: 'I1',
      track: 'T1',
      ag: 'AG1',
      defaultOwner: '',
    };
    api = {
      getOrganization: vi.fn().mockResolvedValue({
        configuration,
        encryptionConfigured: true,
        apiKeyConfigured: true,
      }),
      listProjects: vi.fn().mockResolvedValue([
        {
          id: 'project-1',
          name: 'Silver',
          rallyProject: '12345',
          initiative: '',
          track: '',
          ag: '',
          teamId: 'team-1',
        },
      ]),
      getTeams: vi.fn().mockResolvedValue({
        teams: [{ id: 'team-1', name: 'Core', people: [] }],
        people: [],
      }),
      getPeople: vi
        .fn()
        .mockResolvedValue([
          { id: 'person-1', name: 'Alex', rallyUserId: '456', teamIds: ['team-1'] },
        ]),
      saveOrganization: vi.fn().mockResolvedValue({
        configuration,
        encryptionConfigured: true,
        apiKeyConfigured: true,
      }),
      saveProjects: vi.fn().mockResolvedValue([]),
      saveTeams: vi.fn().mockResolvedValue({ teams: [], people: [] }),
      savePeople: vi.fn().mockResolvedValue([]),
      discoverProjects: vi.fn().mockResolvedValue([]),
      discoverPeople: vi.fn().mockResolvedValue([]),
      testConnection: vi.fn().mockResolvedValue({ status: 'connected' }),
      clearApiKey: vi.fn().mockResolvedValue({ status: 'cleared' }),
      rotateEncryptionKey: vi.fn().mockResolvedValue({
        status: 'rotated',
        newKey: 'replacement-key',
        restartRequired: 'true',
      }),
      deleteProject: vi.fn().mockResolvedValue([]),
    };
    TestBed.configureTestingModule({
      imports: [RallyAdministration],
      providers: [{ provide: WarrenRallyService, useValue: api }],
    });
    fixture = TestBed.createComponent(RallyAdministration);
    component = fixture.componentInstance;
  });

  it('loads settings while keeping the configured API key write-only', async () => {
    await component.load();

    expect(api.getOrganization).toHaveBeenCalledTimes(1);
    expect(component.organization().workspace).toBe('workspace-1');
    expect(component.apiKeyConfigured()).toBe(true);
    expect(component.apiKey()).toBe('');
    expect(component.projects()[0].rallyProject).toBe('12345');
  });

  it('submits organization config with only a newly entered API key', async () => {
    await component.load();
    component.apiKey.set('new-test-secret');

    await component.saveOrganization();

    expect(api.saveOrganization).toHaveBeenCalledWith(
      { ...component.organization(), apiKeyConfigured: '' },
      'new-test-secret'
    );
    expect(component.apiKey()).toBe('');
    expect(component.notice()).toBe('Rally organization settings saved.');
  });

  it('supports multiple team memberships in the editable directory draft', async () => {
    await component.load();
    component.teams.update(teams => [...teams, { id: 'team-2', name: 'Data', people: [] }]);

    component.toggleMembership(component.people()[0], 'team-2', true);

    expect(component.people()[0].teamIds).toEqual(['team-1', 'team-2']);
  });
});
