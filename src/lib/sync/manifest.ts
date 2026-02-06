import { readJson, writeJson, exists } from '../../utils/index.js';

import type { SyncManifest, ManifestEntry } from './types.js';

const CURRENT_MANIFEST_VERSION = 1;

export function createEmptyManifest(): SyncManifest {
  return {
    version: CURRENT_MANIFEST_VERSION,
    lastSync: null,
    skills: {},
  };
}

export async function loadManifest(filePath: string): Promise<SyncManifest> {
  const fileExists = await exists(filePath);
  if (!fileExists) {
    return createEmptyManifest();
  }

  try {
    const data = await readJson<SyncManifest>(filePath);
    return data;
  } catch {
    return createEmptyManifest();
  }
}

export async function saveManifest(filePath: string, manifest: SyncManifest): Promise<void> {
  const updated: SyncManifest = {
    ...manifest,
    lastSync: new Date().toISOString(),
  };
  await writeJson(filePath, updated);
}

export function updateManifestEntry(
  manifest: SyncManifest,
  name: string,
  entry: ManifestEntry,
): SyncManifest {
  return {
    ...manifest,
    skills: {
      ...manifest.skills,
      [name]: entry,
    },
  };
}

export function removeManifestEntry(
  manifest: SyncManifest,
  name: string,
): SyncManifest {
  const { [name]: _, ...remainingSkills } = manifest.skills;
  return {
    ...manifest,
    skills: remainingSkills,
  };
}
