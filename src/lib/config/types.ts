import { z } from 'zod';

export const ConflictStrategySchema = z.enum(['last-write-wins', 'local-wins', 'remote-wins', 'manual']);
export type ConflictStrategy = z.infer<typeof ConflictStrategySchema>;

export const CloudProviderNameSchema = z.enum(['google-drive', 'icloud']);
export type CloudProviderName = z.infer<typeof CloudProviderNameSchema>;

export const ConfigSchema = z.object({
  skillsDir: z.string().default('~/.loadout/skills'),
  syncEnabled: z.boolean().default(false),
  cloudProvider: CloudProviderNameSchema.optional(),
  conflictStrategy: ConflictStrategySchema.default('last-write-wins'),
  autoSync: z.boolean().default(false),
  googleDrive: z.object({
    clientId: z.string().optional(),
    clientSecret: z.string().optional(),
    folderId: z.string().optional(),
  }).default({}),
  icloud: z.object({
    containerId: z.string().optional(),
  }).default({}),
});

export type Config = z.infer<typeof ConfigSchema>;
