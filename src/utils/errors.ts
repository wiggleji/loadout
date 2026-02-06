export class CnyskillError extends Error {
  public readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'CnyskillError';
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class SkillNotFoundError extends CnyskillError {
  constructor(message: string) {
    super(message, 'SKILL_NOT_FOUND');
    this.name = 'SkillNotFoundError';
  }
}

export class SkillExistsError extends CnyskillError {
  constructor(message: string) {
    super(message, 'SKILL_EXISTS');
    this.name = 'SkillExistsError';
  }
}

export class ValidationError extends CnyskillError {
  public readonly issues: string[];

  constructor(message: string, issues: string[]) {
    super(message, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
    this.issues = issues;
  }
}

export class SyncError extends CnyskillError {
  constructor(message: string) {
    super(message, 'SYNC_ERROR');
    this.name = 'SyncError';
  }
}

export class AuthError extends CnyskillError {
  constructor(message: string) {
    super(message, 'AUTH_ERROR');
    this.name = 'AuthError';
  }
}

export class ConfigError extends CnyskillError {
  constructor(message: string) {
    super(message, 'CONFIG_ERROR');
    this.name = 'ConfigError';
  }
}

export class SyncLockError extends CnyskillError {
  constructor(message: string) {
    super(message, 'SYNC_LOCKED');
    this.name = 'SyncLockError';
  }
}
