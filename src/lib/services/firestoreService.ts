import {
  collection,
  doc,
  getDoc,
  setDoc,
  getDocs,
  writeBatch,
  deleteDoc,
  onSnapshot,
  QuerySnapshot,
  DocumentData,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '~alias~/lib/firebase';
import { checkRateLimit, validateProject, validateTranslation, validateConstant, validateJobs, sanitizeString } from '~alias~/lib/utils/validation';
import { isCurrentUserAdmin } from '~alias~/lib/services/adminService';
import { auditProjects, auditTranslations, auditConstants } from '~alias~/lib/services/auditService';
import type { Project } from '~alias~/lib/projects';
import { JOB_LIMITS, type Job } from '~alias~/lib/profile';

// Collection names
const COLLECTIONS = {
  PROJECTS: 'projects',
  TRANSLATIONS: 'translations',
  CONSTANTS: 'constants',
  EXPERIENCE: 'experience',
} as const;

// Check if we should use Firestore or fallback to localStorage
const shouldUseFirestore = () => {
  if (typeof window === 'undefined') return false;
  return isFirebaseConfigured();
};

// Fallback to localStorage with proper typing
const localStorageFallback = {
  get: <T>(key: string): T | null => {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : null;
    } catch (error) {
      console.error(`localStorage read error [${key}]:`, error);
      return null;
    }
  },
  set: <T>(key: string, value: T): void => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`localStorage write error [${key}]:`, error);
    }
  },
  delete: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error(`localStorage delete error [${key}]:`, error);
    }
  },
};

export const projectsService = {
  // Get all projects
  async getAll(): Promise<Project[] | null> {
    if (!shouldUseFirestore()) {
      return localStorageFallback.get<Project[]>('admin_projects');
    }

    try {
      const projectsRef = collection(db, COLLECTIONS.PROJECTS);
      const snapshot = await getDocs(projectsRef);
      const projects: Project[] = [];
      snapshot.forEach((doc) => {
        projects.push({ id: doc.id, ...doc.data() } as Project);
      });
      return projects;
    } catch (error) {
      console.error('Error fetching projects:', error);
      // Fallback to localStorage
      return localStorageFallback.get<Project[]>('admin_projects');
    }
  },

  // Get a single project
  async getById(id: string): Promise<Project | null> {
    if (!shouldUseFirestore()) {
      const projects = localStorageFallback.get<Project[]>('admin_projects') || [];
      return projects.find((p) => p.id === id) || null;
    }

    try {
      const projectRef = doc(db, COLLECTIONS.PROJECTS, id);
      const projectSnap = await getDoc(projectRef);
      if (projectSnap.exists()) {
        return { id: projectSnap.id, ...projectSnap.data() } as Project;
      }
      return null;
    } catch (error) {
      console.error(`Error fetching project ${id}:`, error);
      return null;
    }
  },

  // Set all projects (replace entire collection)
  async setAll(projects: Project[]): Promise<void> {
    // Validate and sanitize all projects
    const validatedProjects = projects.map((project) => {
      const validation = validateProject(project);
      if (!validation.valid) {
        throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
      }

      return {
        ...project,
        name: sanitizeString(project.name || ''),
        description: sanitizeString(project.description || ''),
        category: sanitizeString(project.category || ''),
        tags: (project.tags || []).map((tag) => sanitizeString(tag)),
      };
    });

    // Check rate limiting
    const rateLimitCheck = checkRateLimit();
    if (!rateLimitCheck.allowed) {
      const resetIn = Math.ceil((rateLimitCheck.resetAt - Date.now()) / 1000);
      throw new Error(`Rate limit exceeded. Please try again in ${resetIn} seconds.`);
    }

    // Update localStorage as backup
    localStorageFallback.set<Project[]>('admin_projects', validatedProjects);

    if (!shouldUseFirestore()) {
      return;
    }

    // Only admins can write (also enforced by firestore.rules)
    if (!(await isCurrentUserAdmin())) {
      console.warn('User is not an admin. Write operation skipped.');
      return;
    }

    try {
      // Get old projects for audit log
      const oldProjects = await this.getAll();
      
      const batch = [];
      const projectsRef = collection(db, COLLECTIONS.PROJECTS);

      // Get existing projects to delete ones that are removed
      const existingSnapshot = await getDocs(projectsRef);
      const existingIds = new Set(existingSnapshot.docs.map((d) => d.id));
      const newIds = new Set(validatedProjects.map((p) => p.id));

      // Delete removed projects
      for (const id of existingIds) {
        if (!newIds.has(id)) {
          batch.push(deleteDoc(doc(db, COLLECTIONS.PROJECTS, id)));
        }
      }

      // Set/update projects
      for (const project of validatedProjects) {
        const projectRef = doc(db, COLLECTIONS.PROJECTS, project.id);
        const oldProject = oldProjects?.find((p: Project) => p.id === project.id);
        
        batch.push(setDoc(projectRef, { ...project }, { merge: true }));

        // Audit log
        if (oldProject) {
          auditProjects.update(project.id, oldProject, project);
        } else {
          auditProjects.create(project.id, project);
        }
      }

      // Audit deleted projects
      const deletedProjects = oldProjects?.filter(
        (old: Project) => !validatedProjects.find((p: Project) => p.id === old.id)
      ) || [];
      for (const deleted of deletedProjects) {
        auditProjects.delete(deleted.id, deleted);
      }

      await Promise.all(batch);
    } catch (error) {
      console.error('Error setting projects:', error);
      throw error;
    }
  },

  // Add a project
  async add(project: Project): Promise<void> {
    const projects = (await this.getAll()) || [];
    projects.push(project);
    await this.setAll(projects);
  },

  // Update a project
  async update(id: string, updates: Partial<Project>): Promise<void> {
    const projects = (await this.getAll()) || [];
    const index = projects.findIndex((p: Project) => p.id === id);
    if (index !== -1) {
      projects[index] = { ...projects[index], ...updates };
      await this.setAll(projects);
    }
  },

  // Delete a project
  async delete(id: string): Promise<void> {
    // Check rate limiting
    const rateLimitCheck = checkRateLimit();
    if (!rateLimitCheck.allowed) {
      const resetIn = Math.ceil((rateLimitCheck.resetAt - Date.now()) / 1000);
      throw new Error(`Rate limit exceeded. Please try again in ${resetIn} seconds.`);
    }

    // Get project before deletion for audit log
    const project = await this.getById(id);

    if (!shouldUseFirestore()) {
      const projects = (localStorageFallback.get<Project[]>('admin_projects') || []).filter(
        (p) => p.id !== id
      );
      localStorageFallback.set<Project[]>('admin_projects', projects);
      if (project) {
        auditProjects.delete(id, project);
      }
      return;
    }

    // Only admins can write (also enforced by firestore.rules)
    if (!(await isCurrentUserAdmin())) {
      console.warn('User is not an admin. Delete operation skipped.');
      return;
    }

    try {
      await deleteDoc(doc(db, COLLECTIONS.PROJECTS, id));
      // Also update localStorage
      const projects = (localStorageFallback.get<Project[]>('admin_projects') || []).filter(
        (p) => p.id !== id
      );
      localStorageFallback.set<Project[]>('admin_projects', projects);

      // Audit log
      if (project) {
        auditProjects.delete(id, project);
      }
    } catch (error) {
      console.error(`Error deleting project ${id}:`, error);
      throw error;
    }
  },

  // Subscribe to real-time updates
  subscribe(callback: (projects: Project[]) => void): (() => void) | null {
    if (!shouldUseFirestore()) {
      // For localStorage, we can't have real-time updates
      // Just call once with current data
      const projects = localStorageFallback.get<Project[]>('admin_projects') || [];
      callback(projects);
      return () => {}; // Return empty unsubscribe function
    }

    try {
      const projectsRef = collection(db, COLLECTIONS.PROJECTS);
      const unsubscribe = onSnapshot(projectsRef, (snapshot: QuerySnapshot<DocumentData>) => {
        const projects: Project[] = [];
        snapshot.forEach((doc) => {
          projects.push({ id: doc.id, ...doc.data() } as Project);
        });
        callback(projects);
        // Also update localStorage as backup
        localStorageFallback.set<Project[]>('admin_projects', projects);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error subscribing to projects:', error);
      return null;
    }
  },
};

/**
 * Translations Service
 */
export const translationsService = {
  // Get translations
  async get(): Promise<Record<string, Record<string, string>> | null> {
    if (!shouldUseFirestore()) {
      return localStorageFallback.get<Record<string, Record<string, string>>>('admin_translations');
    }

    try {
      const translationsRef = doc(db, COLLECTIONS.TRANSLATIONS, 'main');
      const translationsSnap = await getDoc(translationsRef);
      if (translationsSnap.exists()) {
        return translationsSnap.data() as Record<string, Record<string, string>>;
      }
      return null;
    } catch (error) {
      console.error('Error fetching translations:', error);
      return localStorageFallback.get<Record<string, Record<string, string>>>('admin_translations');
    }
  },

  // Set translations
  async set(translations: Record<string, Record<string, string>>): Promise<void> {
    // Validate translations
    for (const lang in translations) {
      for (const key in translations[lang]) {
        const validation = validateTranslation(key, translations[lang][key]);
        if (!validation.valid) {
          throw new Error(`Translation validation failed for ${lang}.${key}: ${validation.errors.join(', ')}`);
        }
        // Sanitize value
        translations[lang][key] = sanitizeString(translations[lang][key]);
      }
    }

    // Check rate limiting
    const rateLimitCheck = checkRateLimit();
    if (!rateLimitCheck.allowed) {
      const resetIn = Math.ceil((rateLimitCheck.resetAt - Date.now()) / 1000);
      throw new Error(`Rate limit exceeded. Please try again in ${resetIn} seconds.`);
    }

    // Get old translations for audit log
    const oldTranslations = await this.get();

    localStorageFallback.set<Record<string, Record<string, string>>>('admin_translations', translations);

    if (!shouldUseFirestore()) {
      // Audit log changes
      if (oldTranslations) {
        for (const lang in translations) {
          for (const key in translations[lang]) {
            const oldValue = oldTranslations[lang]?.[key];
            const newValue = translations[lang][key];
            if (oldValue !== newValue) {
              auditTranslations.update(lang, key, oldValue, newValue);
            }
          }
        }
      }
      return;
    }

    // Only admins can write (also enforced by firestore.rules)
    if (!(await isCurrentUserAdmin())) {
      console.warn('User is not an admin. Write operation skipped.');
      return;
    }

    try {
      const translationsRef = doc(db, COLLECTIONS.TRANSLATIONS, 'main');
      await setDoc(translationsRef, translations, { merge: true });

      // Audit log changes
      if (oldTranslations) {
        for (const lang in translations) {
          for (const key in translations[lang]) {
            const oldValue = oldTranslations[lang]?.[key];
            const newValue = translations[lang][key];
            if (oldValue !== newValue) {
              auditTranslations.update(lang, key, oldValue, newValue);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error setting translations:', error);
      throw error;
    }
  },

  // Subscribe to real-time updates
  subscribe(callback: (translations: Record<string, Record<string, string>>) => void): (() => void) | null {
    if (!shouldUseFirestore()) {
      const translations = localStorageFallback.get<Record<string, Record<string, string>>>('admin_translations');
      if (translations) callback(translations);
      return () => {};
    }

    try {
      const translationsRef = doc(db, COLLECTIONS.TRANSLATIONS, 'main');
      const unsubscribe = onSnapshot(translationsRef, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data() as Record<string, Record<string, string>>;
          callback(data);
          localStorageFallback.set<Record<string, Record<string, string>>>('admin_translations', data);
        }
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error subscribing to translations:', error);
      return null;
    }
  },
};

/**
 * Constants Service
 */
export const constantsService = {
  // Get constants
  async get(): Promise<Record<string, string> | null> {
    if (!shouldUseFirestore()) {
      return localStorageFallback.get<Record<string, string>>('admin_constants');
    }

    try {
      const constantsRef = doc(db, COLLECTIONS.CONSTANTS, 'main');
      const constantsSnap = await getDoc(constantsRef);
      if (constantsSnap.exists()) {
        return constantsSnap.data() as Record<string, string>;
      }
      return null;
    } catch (error) {
      console.error('Error fetching constants:', error);
      return localStorageFallback.get<Record<string, string>>('admin_constants');
    }
  },

  // Set constants
  async set(constants: Record<string, string>): Promise<void> {
    // Validate constants
    for (const key in constants) {
      const validation = validateConstant(key, constants[key]);
      if (!validation.valid) {
        throw new Error(`Constant validation failed for ${key}: ${validation.errors.join(', ')}`);
      }
      // Sanitize value
      constants[key] = sanitizeString(constants[key]);
    }

    // Check rate limiting
    const rateLimitCheck = checkRateLimit();
    if (!rateLimitCheck.allowed) {
      const resetIn = Math.ceil((rateLimitCheck.resetAt - Date.now()) / 1000);
      throw new Error(`Rate limit exceeded. Please try again in ${resetIn} seconds.`);
    }

    // Get old constants for audit log
    const oldConstants = await this.get();

    localStorageFallback.set<Record<string, string>>('admin_constants', constants);

    if (!shouldUseFirestore()) {
      // Audit log changes
      if (oldConstants) {
        for (const key in constants) {
          const oldValue = oldConstants[key];
          const newValue = constants[key];
          if (oldValue !== newValue) {
            auditConstants.update(key, oldValue, newValue);
          }
        }
      }
      return;
    }

    // Only admins can write (also enforced by firestore.rules)
    if (!(await isCurrentUserAdmin())) {
      console.warn('User is not an admin. Write operation skipped.');
      return;
    }

    try {
      const constantsRef = doc(db, COLLECTIONS.CONSTANTS, 'main');
      await setDoc(constantsRef, constants, { merge: true });

      // Audit log changes
      if (oldConstants) {
        for (const key in constants) {
          const oldValue = oldConstants[key];
          const newValue = constants[key];
          if (oldValue !== newValue) {
            auditConstants.update(key, oldValue, newValue);
          }
        }
      }
    } catch (error) {
      console.error('Error setting constants:', error);
      throw error;
    }
  },

  // Subscribe to real-time updates
  subscribe(callback: (constants: Record<string, string>) => void): (() => void) | null {
    if (!shouldUseFirestore()) {
      const constants = localStorageFallback.get<Record<string, string>>('admin_constants');
      if (constants) callback(constants);
      return () => {};
    }

    try {
      const constantsRef = doc(db, COLLECTIONS.CONSTANTS, 'main');
      const unsubscribe = onSnapshot(constantsRef, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data() as Record<string, string>;
          callback(data);
          localStorageFallback.set<Record<string, string>>('admin_constants', data);
        }
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error subscribing to constants:', error);
      return null;
    }
  },
};


/**
 * Experience service: work history entered in the admin panel.
 * One document per job in slots job-0 ... job-7 (the slot is the position in the list),
 * so each document stays small enough for the rules to validate in full.
 * getAll() returns null when nothing was saved, so the homepage keeps its static fallback.
 */
const EXPERIENCE_STORAGE_KEY = 'admin_experience_jobs';
const slotId = (index: number) => `job-${index}`;

export const experienceService = {
  async getAll(): Promise<Job[] | null> {
    if (!shouldUseFirestore()) {
      return localStorageFallback.get<Job[]>(EXPERIENCE_STORAGE_KEY);
    }

    try {
      const snapshot = await getDocs(collection(db, COLLECTIONS.EXPERIENCE));
      return snapshot.docs.map((d) => d.data() as Job).sort((a, b) => a.order - b.order);
    } catch (error) {
      console.error('Error fetching experience:', error);
      return localStorageFallback.get<Job[]>(EXPERIENCE_STORAGE_KEY);
    }
  },

  /** Replaces the whole list in one atomic batch. Throws when invalid, not an admin or the rules refuse. */
  async setAll(jobs: Job[]): Promise<void> {
    const validation = validateJobs(jobs);
    if (!validation.valid) {
      throw new Error(`Job validation failed: ${Object.keys(validation.errors).join(', ')}`);
    }

    const rateLimitCheck = checkRateLimit();
    if (!rateLimitCheck.allowed) {
      const resetIn = Math.ceil((rateLimitCheck.resetAt - Date.now()) / 1000);
      throw new Error(`Rate limit exceeded. Please try again in ${resetIn} seconds.`);
    }

    if (!shouldUseFirestore()) {
      localStorageFallback.set<Job[]>(EXPERIENCE_STORAGE_KEY, jobs);
      return;
    }

    if (!(await isCurrentUserAdmin())) {
      throw new Error('Only an admin can save work experience.');
    }

    const batch = writeBatch(db);
    jobs.forEach((job, index) => batch.set(doc(db, COLLECTIONS.EXPERIENCE, slotId(index)), job));
    // Free the slots after the last job (deleting a missing document is harmless)
    for (let index = jobs.length; index < JOB_LIMITS.maxJobs; index++) {
      batch.delete(doc(db, COLLECTIONS.EXPERIENCE, slotId(index)));
    }
    await batch.commit();
    localStorageFallback.set<Job[]>(EXPERIENCE_STORAGE_KEY, jobs);
  },

  subscribe(callback: (jobs: Job[]) => void): (() => void) | null {
    if (!shouldUseFirestore()) return () => {};

    try {
      return onSnapshot(
        collection(db, COLLECTIONS.EXPERIENCE),
        (snapshot) => callback(snapshot.docs.map((d) => d.data() as Job).sort((a, b) => a.order - b.order)),
        (error) => console.error('Error subscribing to experience:', error)
      );
    } catch (error) {
      console.error('Error subscribing to experience:', error);
      return null;
    }
  },
};
