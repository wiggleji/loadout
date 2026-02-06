import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import { SkillManager } from '../../../src/lib/skill/manager.js';
import { SkillExistsError, SkillNotFoundError } from '../../../src/utils/errors.js';
import { createTempDir, cleanTempDir } from '../../helpers/index.js';

describe('SkillManager', () => {
  let tempDir: string;
  let skillsDir: string;
  let manager: SkillManager;

  beforeEach(async () => {
    tempDir = await createTempDir();
    skillsDir = path.join(tempDir, 'skills');
    manager = new SkillManager(skillsDir);
  });

  afterEach(async () => {
    await cleanTempDir(tempDir);
  });

  describe('init()', () => {
    it('creates skills directory', async () => {
      await manager.init();

      const stat = await fs.stat(skillsDir);
      expect(stat.isDirectory()).toBe(true);
    });

    it('is idempotent — calling init() twice does not throw', async () => {
      await manager.init();
      await manager.init();

      const stat = await fs.stat(skillsDir);
      expect(stat.isDirectory()).toBe(true);
    });
  });

  describe('create()', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('scaffolds skill with SKILL.md and subdirectories', async () => {
      const skill = await manager.create('test-skill', {
        description: 'A test skill',
        tags: ['test'],
      });

      expect(skill.name).toBe('test-skill');
      expect(skill.frontmatter.name).toBe('test-skill');
      expect(skill.frontmatter.description).toBe('A test skill');
      expect(skill.frontmatter.tags).toEqual(['test']);
      expect(skill.frontmatter.version).toBe('0.1.0');
      expect(skill.frontmatter.alwaysApply).toBe(false);

      // Check SKILL.md exists
      const skillMdPath = path.join(skillsDir, 'test-skill', 'SKILL.md');
      const content = await fs.readFile(skillMdPath, 'utf-8');
      expect(content).toContain('test-skill');

      // Check subdirectories exist
      const scriptsDir = path.join(skillsDir, 'test-skill', 'scripts');
      const referencesDir = path.join(skillsDir, 'test-skill', 'references');
      const assetsDir = path.join(skillsDir, 'test-skill', 'assets');

      expect((await fs.stat(scriptsDir)).isDirectory()).toBe(true);
      expect((await fs.stat(referencesDir)).isDirectory()).toBe(true);
      expect((await fs.stat(assetsDir)).isDirectory()).toBe(true);
    });

    it('creates skill with default description when none provided', async () => {
      const skill = await manager.create('default-desc');
      expect(skill.frontmatter.description).toBe('default-desc skill');
    });

    it('throws SkillExistsError for duplicate', async () => {
      await manager.create('duplicate-skill');

      await expect(manager.create('duplicate-skill')).rejects.toThrow(SkillExistsError);
    });
  });

  describe('list()', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('returns empty array when no skills exist', async () => {
      const skills = await manager.list();
      expect(skills).toEqual([]);
    });

    it('returns created skills', async () => {
      await manager.create('alpha-skill', { description: 'Alpha' });
      await manager.create('beta-skill', { description: 'Beta' });

      const skills = await manager.list();
      expect(skills).toHaveLength(2);
      // list() sorts alphabetically
      expect(skills[0].name).toBe('alpha-skill');
      expect(skills[1].name).toBe('beta-skill');
      expect(skills[0].description).toBe('Alpha');
      expect(skills[1].description).toBe('Beta');
    });

    it('returns empty array when skills directory does not exist', async () => {
      const noInitManager = new SkillManager(path.join(tempDir, 'nonexistent'));
      const skills = await noInitManager.list();
      expect(skills).toEqual([]);
    });
  });

  describe('get()', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('returns full skill data', async () => {
      await manager.create('my-skill', {
        description: 'My skill description',
        tags: ['a', 'b'],
      });

      const skill = await manager.get('my-skill');
      expect(skill.name).toBe('my-skill');
      expect(skill.frontmatter.name).toBe('my-skill');
      expect(skill.frontmatter.description).toBe('My skill description');
      expect(skill.frontmatter.tags).toEqual(['a', 'b']);
      expect(skill.instructions).toBeTruthy();
      expect(skill.dirPath).toBe(path.join(skillsDir, 'my-skill'));
    });

    it('includes reference files when present', async () => {
      await manager.create('ref-skill');
      const refDir = path.join(skillsDir, 'ref-skill', 'references');
      await fs.writeFile(path.join(refDir, 'notes.md'), '# Notes\n\nSome notes.', 'utf-8');

      const skill = await manager.get('ref-skill');
      const refFile = skill.files.find((f) => f.path.includes('notes.md'));
      expect(refFile).toBeDefined();
      expect(refFile!.content).toContain('Some notes.');
    });

    it('throws SkillNotFoundError for nonexistent skill', async () => {
      await expect(manager.get('nonexistent')).rejects.toThrow(SkillNotFoundError);
    });
  });

  describe('delete()', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('removes skill directory', async () => {
      await manager.create('doomed-skill');
      expect(await manager.exists('doomed-skill')).toBe(true);

      await manager.delete('doomed-skill');
      expect(await manager.exists('doomed-skill')).toBe(false);
    });

    it('throws SkillNotFoundError for nonexistent skill', async () => {
      await expect(manager.delete('ghost')).rejects.toThrow(SkillNotFoundError);
    });
  });

  describe('exists()', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('returns true for existing skill', async () => {
      await manager.create('existing-skill');
      expect(await manager.exists('existing-skill')).toBe(true);
    });

    it('returns false for nonexistent skill', async () => {
      expect(await manager.exists('not-here')).toBe(false);
    });
  });

  describe('update()', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('modifies frontmatter', async () => {
      await manager.create('updatable', {
        description: 'Original description',
        tags: ['old'],
      });

      const updated = await manager.update('updatable', {
        description: 'Updated description',
        version: '2.0.0',
        tags: ['new', 'updated'],
      });

      expect(updated.frontmatter.description).toBe('Updated description');
      expect(updated.frontmatter.version).toBe('2.0.0');
      expect(updated.frontmatter.tags).toEqual(['new', 'updated']);
      // Name should remain unchanged
      expect(updated.frontmatter.name).toBe('updatable');
    });

    it('modifies instructions when provided', async () => {
      await manager.create('update-body');

      const updated = await manager.update(
        'update-body',
        {},
        '# New Instructions\n\nReplaced body.',
      );

      expect(updated.instructions).toBe('# New Instructions\n\nReplaced body.');
    });

    it('preserves instructions when not provided', async () => {
      await manager.create('keep-body');
      const original = await manager.get('keep-body');

      const updated = await manager.update('keep-body', { description: 'New desc' });
      expect(updated.instructions).toBe(original.instructions);
    });

    it('persists changes to disk', async () => {
      await manager.create('persist-test', { description: 'Before' });
      await manager.update('persist-test', { description: 'After' });

      // Re-read from disk
      const skill = await manager.get('persist-test');
      expect(skill.frontmatter.description).toBe('After');
    });

    it('throws SkillNotFoundError for nonexistent skill', async () => {
      await expect(manager.update('nope', { description: 'x' })).rejects.toThrow(
        SkillNotFoundError,
      );
    });
  });
});
