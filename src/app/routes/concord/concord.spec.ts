import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Concord } from './concord';

describe('Concord', () => {
  let fixture: ComponentFixture<Concord>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Concord] }).compileComponents();
    fixture = TestBed.createComponent(Concord);
    fixture.detectChanges();
  });

  it('embeds the local Concord application with an accessible title', () => {
    const frame: HTMLIFrameElement | null = fixture.nativeElement.querySelector('iframe');

    expect(frame).not.toBeNull();
    expect(frame?.getAttribute('src')).toBe('/concord-app/index.html');
    expect(frame?.title).toBe('Concord OpenAPI editor');
  });
});
