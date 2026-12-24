import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, getCurrentUser, isFirebaseConfigured } from '~alias~/lib/firebase';

// Firestore rejects undefined field values; drop them (also inside plain nested objects and arrays)
const stripUndefined = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(stripUndefined) as unknown as T;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, stripUndefined(v)])
    ) as T;
  }
  return value;
};

// Audit log collection name
const AUDIT_COLLECTION = 'audit_logs';

// Audit action types
export enum AuditAction {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  READ = 'read',
  LOGIN = 'login',
  LOGOUT = 'logout',
  RESET = 'reset',
}

// Resource types
export enum ResourceType {
  PROJECT = 'project',
  TRANSLATION = 'translation',
  CONSTANT = 'constant',
  AUTH = 'auth',
}

interface AuditLog {
  action: AuditAction;
  resourceType: ResourceType;
  resourceId?: string;
  userId?: string;
  userEmail?: string;
  timestamp: unknown;
  userAgent?: string;
  changes?: {
    before?: unknown;
    after?: unknown;
  };
  metadata?: Record<string, unknown>;
}

/**
 * Log an audit event to Firestore
 */
export const logAudit = async (
  action: AuditAction,
  resourceType: ResourceType,
  options: {
    resourceId?: string;
    changes?: { before?: unknown; after?: unknown };
    metadata?: Record<string, unknown>;
  } = {}
): Promise<void> => {
  if (!isFirebaseConfigured()) {
    // Log to console if Firestore is not available
    console.log('[Audit Log]', {
      action,
      resourceType,
      ...options,
      timestamp: new Date().toISOString(),
    });
    return;
  }

  try {
    const user = getCurrentUser();
    const userAgent = typeof window !== 'undefined' ? navigator.userAgent : undefined;

    const auditLog: AuditLog = {
      action,
      resourceType,
      resourceId: options.resourceId,
      userId: user?.uid,
      userEmail: user?.email || undefined,
      timestamp: serverTimestamp(),
      userAgent,
      changes: options.changes,
      metadata: options.metadata,
    };

    // Only log if user is authenticated (optional - you can remove this check)
    if (user) {
      await addDoc(collection(db, AUDIT_COLLECTION), stripUndefined(auditLog));
    } else {
      // Still log but mark as anonymous
      await addDoc(
        collection(db, AUDIT_COLLECTION),
        stripUndefined({ ...auditLog, userId: 'anonymous' })
      );
    }
  } catch (error) {
    console.error('Error logging audit event:', error);
    // Don't throw - audit logging should not break the application
  }
};

/**
 * Log project operations
 */
export const auditProjects = {
  create: (projectId: string, project: unknown) =>
    logAudit(AuditAction.CREATE, ResourceType.PROJECT, {
      resourceId: projectId,
      changes: { after: project },
    }),

  update: (projectId: string, before: unknown, after: unknown) =>
    logAudit(AuditAction.UPDATE, ResourceType.PROJECT, {
      resourceId: projectId,
      changes: { before, after },
    }),

  delete: (projectId: string, project: unknown) =>
    logAudit(AuditAction.DELETE, ResourceType.PROJECT, {
      resourceId: projectId,
      changes: { before: project },
    }),
};

/**
 * Log translation operations
 */
export const auditTranslations = {
  update: (lang: string, key: string, before: unknown, after: unknown) =>
    logAudit(AuditAction.UPDATE, ResourceType.TRANSLATION, {
      resourceId: `${lang}.${key}`,
      changes: { before, after },
      metadata: { language: lang, key },
    }),
};

/**
 * Log constant operations
 */
export const auditConstants = {
  update: (key: string, before: unknown, after: unknown) =>
    logAudit(AuditAction.UPDATE, ResourceType.CONSTANT, {
      resourceId: key,
      changes: { before, after },
    }),
};

/**
 * Log authentication operations
 */
export const auditAuth = {
  login: (email: string) =>
    logAudit(AuditAction.LOGIN, ResourceType.AUTH, {
      metadata: { email },
    }),

  logout: (email: string) =>
    logAudit(AuditAction.LOGOUT, ResourceType.AUTH, {
      metadata: { email },
    }),
};