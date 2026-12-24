import { createContext, useContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import { Project } from '~alias~/lib/projects';
import { translations, Language } from '~alias~/lib/translations';
import { ENV_VARS, withoutRetiredCv } from '~alias~/lib/constants';
import { JOBS, sortJobs, type Job } from '~alias~/lib/profile';

// Firebase is large, so pages render with defaults first and load it afterwards
const loadServices = () => import('~alias~/lib/services/firestoreService');

// Default data
const DEFAULT_PROJECTS: Project[] = [
  {
    id: '2',
    name: 'Portfolio Website',
    description: 'Trang web portfolio cá nhân được xây dựng với React và TypeScript',
    icon: '🚀',
    category: 'Web Development',
    tags: ['React', 'TypeScript', 'SCSS'],
    link: '/',
    github: import.meta.env.VITE_PROFILE_GITHUB_URL || '',
    featured: true,
    pinned: false,
    order: 0,
    hidden: false,
  },
];

interface DataContextType {
  projects: Project[];
  translations: typeof translations;
  constants: typeof ENV_VARS & Record<string, string>;
  /** Work experience: saved in the admin panel, else the static fallback in lib/profile.ts */
  jobs: Job[];
  isLoading: boolean;
  updateProjects: (projects: Project[]) => void;
  addProject: (project: Project) => void;
  updateProject: (id: string, project: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  reorderProjects: (activeId: string, overId: string) => void;
  togglePinProject: (id: string) => void;
  toggleHideProject: (id: string) => void;
  updateTranslations: (lang: Language, key: string, value: string) => void;
  updateConstants: (key: string, value: string) => void;
  /** Saves the job list to Firestore; rejects when the save fails */
  saveJobs: (jobs: Job[]) => Promise<void>;
  resetData: () => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [appTranslations, setAppTranslations] = useState<typeof translations>(translations);
  const [constants, setConstants] = useState<typeof ENV_VARS & Record<string, string>>(ENV_VARS);
  const [jobs, setJobs] = useState<Job[]>(JOBS);
  const [isLoading, setIsLoading] = useState(true);
  const isSyncingProjects = useRef(false);
  const isSyncingTranslations = useRef(false);
  const isSyncingConstants = useRef(false);

  // Initialize and subscribe to data
  useEffect(() => {
    let cancelled = false;
    let unsubscribeProjects: (() => void) | null = null;
    let unsubscribeTranslations: (() => void) | null = null;
    let unsubscribeConstants: (() => void) | null = null;
    let unsubscribeExperience: (() => void) | null = null;

    const initializeData = async () => {
      try {
        const { projectsService, translationsService, constantsService, experienceService } = await loadServices();
        if (cancelled) return;

        // Load initial data
        const [loadedProjects, loadedTranslations, loadedConstants, loadedJobs] = await Promise.all([
          projectsService.getAll(),
          translationsService.get(),
          constantsService.get(),
          experienceService.getAll(),
        ]);

        if (cancelled) return;

        const hasProjects = !!loadedProjects && loadedProjects.length > 0;
        const nextProjects = hasProjects
          ? loadedProjects.map((project: Project, index: number) => ({
              ...project,
              order: project.order ?? index,
              pinned: project.pinned ?? false,
              hidden: project.hidden ?? false,
            }))
          : DEFAULT_PROJECTS;
        const nextTranslations = {
          vi: { ...translations.vi, ...loadedTranslations?.vi },
          en: { ...translations.en, ...loadedTranslations?.en },
        } as typeof translations;
        // Merge with defaults so that newly added constants are included
        const nextConstants = withoutRetiredCv({ ...ENV_VARS, ...loadedConstants });

        // Apply everything in one render so the page changes once
        setProjects(nextProjects);
        setAppTranslations(nextTranslations);
        setConstants(nextConstants);
        if (loadedJobs?.length) setJobs(sortJobs(loadedJobs));

        // Save the merged data so new fields reach Firestore (does nothing unless an admin is signed in)
        await Promise.all([
          hasProjects ? undefined : projectsService.setAll(nextProjects),
          translationsService.set(nextTranslations),
          constantsService.set(nextConstants),
        ]);

        if (cancelled) return;

        // Subscribe to real-time updates
        unsubscribeProjects = projectsService.subscribe((updatedProjects: Project[]) => {
          if (updatedProjects && updatedProjects.length > 0) {
            isSyncingProjects.current = true;
            const normalizedProjects = updatedProjects.map((project: Project, index: number) => ({
              ...project,
              order: project.order !== undefined ? project.order : index,
              pinned: project.pinned !== undefined ? project.pinned : false,
              hidden: project.hidden !== undefined ? project.hidden : false,
            }));
            setProjects(normalizedProjects);
            // Reset flag after state update
            setTimeout(() => { isSyncingProjects.current = false; }, 0);
          }
        });

        unsubscribeTranslations = translationsService.subscribe((updatedTranslations: any) => {
          if (updatedTranslations) {
            isSyncingTranslations.current = true;
            const mergedTranslations = {
              vi: { ...translations.vi, ...updatedTranslations.vi },
              en: { ...translations.en, ...updatedTranslations.en },
            };
            setAppTranslations(mergedTranslations);
            setTimeout(() => { isSyncingTranslations.current = false; }, 0);
          }
        });

        unsubscribeExperience = experienceService.subscribe((updatedJobs: Job[]) =>
          setJobs(updatedJobs.length ? sortJobs(updatedJobs) : JOBS)
        );

        unsubscribeConstants = constantsService.subscribe((updatedConstants: any) => {
          if (updatedConstants) {
            isSyncingConstants.current = true;
            const mergedConstants = withoutRetiredCv({ ...ENV_VARS, ...updatedConstants });
            setConstants(mergedConstants);
            setTimeout(() => { isSyncingConstants.current = false; }, 0);
          }
        });
      } catch (error) {
        console.error('Error initializing data:', error);
        // Fallback to defaults if Firestore fails
        setProjects(DEFAULT_PROJECTS);
        setAppTranslations(translations);
        setConstants(ENV_VARS);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    initializeData();

    // Cleanup subscriptions on unmount
    return () => {
      cancelled = true;
      if (unsubscribeProjects) unsubscribeProjects();
      if (unsubscribeTranslations) unsubscribeTranslations();
      if (unsubscribeConstants) unsubscribeConstants();
      if (unsubscribeExperience) unsubscribeExperience();
    };
  }, []);

  // Sync projects to Firestore với debounce và skip khi đang sync từ subscription
  useEffect(() => {
    if (!isLoading && projects.length > 0 && !isSyncingProjects.current) {
      const timer = setTimeout(() => {
        loadServices().then(({ projectsService }) => projectsService.setAll(projects)).catch((error) => {
          console.error('Error syncing projects:', error);
        });
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [projects, isLoading]);

  // Sync translations với debounce và skip khi đang sync từ subscription
  useEffect(() => {
    if (!isLoading && !isSyncingTranslations.current) {
      const timer = setTimeout(() => {
        loadServices().then(({ translationsService }) => translationsService.set(appTranslations)).catch((error) => {
          console.error('Error syncing translations:', error);
        });
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [appTranslations, isLoading]);

  // Sync constants với debounce và skip khi đang sync từ subscription
  useEffect(() => {
    if (!isLoading && !isSyncingConstants.current) {
      const timer = setTimeout(() => {
        loadServices().then(({ constantsService }) => constantsService.set(constants)).catch((error) => {
          console.error('Error syncing constants:', error);
        });
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [constants, isLoading]);

  const updateProjects = useCallback((newProjects: Project[]) => {
    setProjects(newProjects);
  }, []);

  const addProject = useCallback((project: Project) => {
    // Validation is done in firestoreService.setAll
    setProjects((prev) => {
      const maxOrder = Math.max(...prev.map((p) => p.order || 0), -1);
      return [
        ...prev,
        {
          ...project,
          order: maxOrder + 1,
          pinned: project.pinned || false,
          hidden: project.hidden || false,
        },
      ];
    });
  }, []);

  const updateProject = useCallback((id: string, updates: Partial<Project>) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updates } : p))
    );
  }, []);

  const deleteProject = useCallback((id: string) => {
    loadServices().then(({ projectsService }) => projectsService.delete(id)).catch((error) => {
      console.error('Error deleting project:', error);
    });
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const reorderProjects = useCallback((activeId: string, overId: string) => {
    setProjects((prev) => {
      // Separate pinned and unpinned projects
      const pinnedProjects = prev.filter((p) => p.pinned).sort((a, b) => (a.order || 0) - (b.order || 0));
      const unpinnedProjects = prev.filter((p) => !p.pinned).sort((a, b) => (a.order || 0) - (b.order || 0));
      
      const activeProject = prev.find((p) => p.id === activeId);
      const overProject = prev.find((p) => p.id === overId);
      
      if (!activeProject || !overProject) return prev;

      // Determine which list to reorder
      const activeIsPinned = activeProject.pinned;
      const overIsPinned = overProject.pinned;

      if (activeIsPinned && overIsPinned) {
        // Reorder within pinned projects
        const activeIndex = pinnedProjects.findIndex((p) => p.id === activeId);
        const overIndex = pinnedProjects.findIndex((p) => p.id === overId);
        if (activeIndex !== -1 && overIndex !== -1) {
          const [moved] = pinnedProjects.splice(activeIndex, 1);
          pinnedProjects.splice(overIndex, 0, moved);
        }
      } else if (!activeIsPinned && !overIsPinned) {
        // Reorder within unpinned projects
        const activeIndex = unpinnedProjects.findIndex((p) => p.id === activeId);
        const overIndex = unpinnedProjects.findIndex((p) => p.id === overId);
        if (activeIndex !== -1 && overIndex !== -1) {
          const [moved] = unpinnedProjects.splice(activeIndex, 1);
          unpinnedProjects.splice(overIndex, 0, moved);
        }
      } else {
        // Moving between pinned and unpinned - not allowed, just return
        return prev;
      }

      // Reassign order values
      const reordered = [
        ...pinnedProjects.map((p, index) => ({ ...p, order: index })),
        ...unpinnedProjects.map((p, index) => ({ ...p, order: pinnedProjects.length + index })),
      ];

      return reordered;
    });
  }, []);

  const togglePinProject = useCallback((id: string) => {
    setProjects((prev) => {
      const project = prev.find((p) => p.id === id);
      if (!project) return prev;

      const isPinned = project.pinned || false;
      
      // Separate pinned and unpinned
      const pinnedProjects = prev.filter((p) => p.pinned && p.id !== id).sort((a, b) => (a.order || 0) - (b.order || 0));
      const unpinnedProjects = prev.filter((p) => !p.pinned && p.id !== id).sort((a, b) => (a.order || 0) - (b.order || 0));

      if (isPinned) {
        // Unpin: move to end of unpinned
        const maxUnpinnedOrder = unpinnedProjects.length > 0 
          ? Math.max(...unpinnedProjects.map((p) => p.order || 0))
          : -1;
        unpinnedProjects.push({
          ...project,
          pinned: false,
          order: maxUnpinnedOrder + 1,
        });
      } else {
        // Pin: move to end of pinned
        const maxPinnedOrder = pinnedProjects.length > 0
          ? Math.max(...pinnedProjects.map((p) => p.order || 0))
          : -1;
        pinnedProjects.push({
          ...project,
          pinned: true,
          order: maxPinnedOrder + 1,
        });
      }

      // Reassign order values
      return [
        ...pinnedProjects.map((p, index) => ({ ...p, order: index })),
        ...unpinnedProjects.map((p, index) => ({ ...p, order: pinnedProjects.length + index })),
      ];
    });
  }, []);

  const toggleHideProject = useCallback((id: string) => {
    setProjects((prev) => {
      const updated = prev.map((p) => {
        if (p.id === id) {
          const newHidden = !(p.hidden ?? false);
          return { ...p, hidden: newHidden };
        }
        return p;
      });
      return updated;
    });
  }, []);

  const updateTranslations = useCallback(
    (lang: Language, key: string, value: string) => {
      setAppTranslations((prev) => ({
        ...prev,
        [lang]: {
          ...prev[lang],
          [key]: value,
        },
      }));
    },
    []
  );

  const updateConstants = useCallback((key: string, value: string) => {
    setConstants((prev) => ({
      ...prev,
      [key]: value,
    }));
  }, []);

  const saveJobs = useCallback(async (nextJobs: Job[]) => {
    const { experienceService } = await loadServices();
    await experienceService.setAll(nextJobs);
    setJobs(nextJobs.length ? sortJobs(nextJobs) : JOBS);
  }, []);

  const resetData = useCallback(async () => {
    try {
      const { projectsService, translationsService, constantsService } = await loadServices();
      await Promise.all([
        projectsService.setAll(DEFAULT_PROJECTS),
        translationsService.set(translations),
        constantsService.set(ENV_VARS),
      ]);
      setProjects(DEFAULT_PROJECTS);
      setAppTranslations(translations);
      setConstants(ENV_VARS);
    } catch (error) {
      console.error('Error resetting data:', error);
    }
  }, []);

  return (
    <DataContext.Provider
      value={{
        projects,
        translations: appTranslations,
        constants,
        jobs,
        isLoading,
        updateProjects,
        addProject,
        updateProject,
        deleteProject,
        reorderProjects,
        togglePinProject,
        toggleHideProject,
        updateTranslations,
        updateConstants,
        saveJobs,
        resetData,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useDataContext() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useDataContext must be used within a DataProvider');
  }
  return context;
}