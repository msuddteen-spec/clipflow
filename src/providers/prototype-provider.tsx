"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { mockUser } from "@/data/mock-user";
import { mockProducts } from "@/data/mock-products";
import { mockProjects } from "@/data/mock-projects";
import { mockStoryboards } from "@/data/mock-storyboards";
import { mockScenes } from "@/data/mock-storyboards";
import { mockGenerationJobs } from "@/data/mock-generation-jobs";
import { mockWallet } from "@/data/mock-wallet";
import { mockPostingKit } from "@/data/mock-posting-kit";
import { approveMockScene, assembleMockFinalVideo, createMockProject, generateMockStoryboard, startMockGeneration } from "@/lib/mock-services";
import type { CreditWallet, GenerationJob, PostingKit, Product, Project, Scene, Storyboard, User } from "@/types/domain";

type PrototypeContextValue = {
  hydrated: boolean;
  user: User | null;
  products: Product[];
  projects: Project[];
  storyboards: Storyboard[];
  scenes: Scene[];
  jobs: GenerationJob[];
  wallet: CreditWallet;
  postingKit: PostingKit;
  login: () => void;
  completeOnboarding: () => void;
  logout: () => void;
  resetDemo: () => void;
  createProject: (input: Partial<Project>) => Promise<Project>;
  generateStoryboard: (project: Project) => Promise<Storyboard>;
  updateScene: (sceneId: string, patch: Partial<Scene>) => void;
  approveScene: (sceneId: string) => Promise<void>;
  toggleSkipScene: (sceneId: string) => void;
  startGeneration: (projectId: string, sceneIds: string[], requestId: string) => Promise<GenerationJob[]>;
  advanceJobs: (projectId: string, progress: number) => void;
  retryScene: (sceneId: string) => void;
  selectScene: (sceneId: string) => void;
  assembleFinal: (projectId: string, requestId: string) => Promise<GenerationJob>;
  selectCaption: (captionId: string) => void;
  selectCover: (coverId: string) => void;
  toggleChecklist: (itemId: string) => void;
  findProject: (projectId: string) => Project | undefined;
  findStoryboard: (projectId: string) => Storyboard | undefined;
  projectScenes: (projectId: string) => Scene[];
};

const STORAGE_KEY = "clipflow-prototype-v1";
const makeId = (prefix: string) => `${prefix}-${crypto.randomUUID?.() ?? Date.now()}`;

const defaultState = () => ({ user: null as User | null, products: mockProducts, projects: mockProjects, storyboards: mockStoryboards, scenes: mockScenes, jobs: mockGenerationJobs, wallet: mockWallet, postingKit: mockPostingKit });
const PrototypeContext = createContext<PrototypeContextValue | null>(null);

export function PrototypeProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState(defaultState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const initial = defaultState();
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) setState({ ...initial, ...JSON.parse(saved) });
      } catch { /* prototype storage is best effort */ }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (hydrated) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [hydrated, state]);

  const login = useCallback(() => setState((current) => ({ ...current, user: { ...mockUser, onboardingCompleted: false } })), []);
  const completeOnboarding = useCallback(() => setState((current) => ({ ...current, user: current.user ? { ...current.user, onboardingCompleted: true } : { ...mockUser, onboardingCompleted: true } })), []);
  const logout = useCallback(() => setState((current) => ({ ...current, user: null })), []);
  const resetDemo = useCallback(() => { window.localStorage.removeItem(STORAGE_KEY); setState(defaultState()); }, []);

  const createProject = useCallback(async (input: Partial<Project>) => { const project = await createMockProject(input); setState((current) => ({ ...current, projects: [project, ...current.projects] })); return project; }, []);
  const generateStoryboard = useCallback(async (project: Project) => { const storyboard = await generateMockStoryboard(project); const nextScenes = mockScenes.map((scene) => ({ ...scene, id: makeId("scene"), storyboardId: storyboard.id, status: "pending_approval" as const })); setState((current) => ({ ...current, storyboards: [storyboard, ...current.storyboards], scenes: [...nextScenes, ...current.scenes], projects: current.projects.map((item) => item.id === project.id ? { ...item, status: "waiting_approval", updatedAt: new Date().toISOString() } : item) })); return storyboard; }, []);
  const updateScene = useCallback((sceneId: string, patch: Partial<Scene>) => setState((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === sceneId ? { ...scene, ...patch, updatedAt: new Date().toISOString() } : scene) })), []);
  const approveScene = useCallback(async (sceneId: string) => { const current = state.scenes.find((scene) => scene.id === sceneId); if (!current) return; const approved = await approveMockScene(current); setState((next) => ({ ...next, scenes: next.scenes.map((scene) => scene.id === sceneId ? approved : scene) })); }, [state.scenes]);
  const toggleSkipScene = useCallback((sceneId: string) => updateScene(sceneId, { status: "skipped" }), [updateScene]);
  const startGeneration = useCallback(async (projectId: string, sceneIds: string[], requestId: string) => { const jobs = await startMockGeneration(projectId, sceneIds, requestId); setState((current) => ({ ...current, jobs: [...jobs, ...current.jobs], projects: current.projects.map((project) => project.id === projectId ? { ...project, status: "generating", updatedAt: new Date().toISOString() } : project), scenes: current.scenes.map((scene) => sceneIds.includes(scene.id) ? { ...scene, status: "queued" } : scene) })); return jobs; }, []);
  const advanceJobs = useCallback((projectId: string, progress: number) => setState((current) => ({ ...current, jobs: current.jobs.map((job) => job.projectId === projectId && job.status === "processing" ? { ...job, progress, status: progress >= 100 ? "succeeded" : "processing", completedAt: progress >= 100 ? new Date().toISOString() : job.completedAt } : job), scenes: current.scenes.map((scene) => { const job = current.jobs.find((item) => item.sceneId === scene.id && item.projectId === projectId); return job ? { ...scene, status: progress >= 100 ? "ready_for_review" : "processing" } : scene; }), projects: current.projects.map((project) => project.id === projectId ? { ...project, status: progress >= 100 ? "scene_review" : "generating", updatedAt: new Date().toISOString() } : project) })), []);
  const retryScene = useCallback((sceneId: string) => setState((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === sceneId ? { ...scene, retryCount: scene.retryCount + 1, status: "processing" } : scene), jobs: [...current.jobs, { id: makeId("job-retry"), projectId: current.scenes.find((scene) => scene.id === sceneId)?.storyboardId ?? "", sceneId, type: "video", status: "processing", progress: 12, attemptNumber: 2, maxAttempts: 2, estimatedCostSatang: 400, actualCostSatang: 0, createdAt: new Date().toISOString() }] })), []);
  const selectScene = useCallback((sceneId: string) => setState((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === sceneId ? { ...scene, status: "selected" } : scene) })), []);
  const assembleFinal = useCallback(async (projectId: string, requestId: string) => { const job = await assembleMockFinalVideo(projectId, requestId); setState((current) => ({ ...current, jobs: [job, ...current.jobs], projects: current.projects.map((project) => project.id === projectId ? { ...project, status: "assembling" } : project) })); return job; }, []);
  const selectCaption = useCallback((captionId: string) => setState((current) => ({ ...current, postingKit: { ...current.postingKit, captions: current.postingKit.captions.map((caption) => ({ ...caption, selected: caption.id === captionId })) } })), []);
  const selectCover = useCallback((coverId: string) => setState((current) => ({ ...current, postingKit: { ...current.postingKit, covers: current.postingKit.covers.map((cover) => ({ ...cover, selected: cover.id === coverId })) } })), []);
  const toggleChecklist = useCallback((itemId: string) => setState((current) => ({ ...current, postingKit: { ...current.postingKit, checklist: current.postingKit.checklist.map((item) => item.id === itemId ? { ...item, checked: !item.checked } : item) } })), []);
  const value = useMemo<PrototypeContextValue>(() => ({ hydrated, ...state, login, completeOnboarding, logout, resetDemo, createProject, generateStoryboard, updateScene, approveScene, toggleSkipScene, startGeneration, advanceJobs, retryScene, selectScene, assembleFinal, selectCaption, selectCover, toggleChecklist, findProject: (id) => state.projects.find((project) => project.id === id), findStoryboard: (id) => state.storyboards.find((storyboard) => storyboard.projectId === id), projectScenes: (id) => state.scenes.filter((scene) => { const storyboard = state.storyboards.find((item) => item.projectId === id); return storyboard?.id === scene.storyboardId; }) }), [hydrated, state, login, completeOnboarding, logout, resetDemo, createProject, generateStoryboard, updateScene, approveScene, toggleSkipScene, startGeneration, advanceJobs, retryScene, selectScene, assembleFinal, selectCaption, selectCover, toggleChecklist]);
  return <PrototypeContext.Provider value={value}>{children}</PrototypeContext.Provider>;
}

export function usePrototype() { const context = useContext(PrototypeContext); if (!context) throw new Error("usePrototype must be used within PrototypeProvider"); return context; }
