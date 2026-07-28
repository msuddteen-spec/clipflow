"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { mockGenerationJobs } from "@/data/mock-generation-jobs";
import { mockPostingKit } from "@/data/mock-posting-kit";
import { mockProducts } from "@/data/mock-products";
import { mockProjects } from "@/data/mock-projects";
import { mockScenes, mockStoryboards } from "@/data/mock-storyboards";
import { mockUser } from "@/data/mock-user";
import { mockWallet } from "@/data/mock-wallet";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { safeNextPath } from "@/lib/supabase/redirects";
import { approveMockScene, assembleMockFinalVideo, createMockProject, generateMockStoryboard, startMockGeneration } from "@/lib/mock-services";
import type { CreditWallet, GeneratedAsset, GenerationJob, PostingKit, Product, Project, Scene, Storyboard, User } from "@/types/domain";

type CreateProjectInput = Partial<Project> & {
  requestId?: string;
  productName?: string;
  category?: string;
  description?: string;
  sellingPoints?: string;
  targetAudience?: string;
  priceSatang?: number;
  tiktokShopUrl?: string;
  prohibitedClaims?: string;
  assetFiles?: File[];
};

type PrototypeContextValue = {
  hydrated: boolean;
  dataError: string | null;
  unlimitedGeneration: boolean;
  user: User | null;
  products: Product[];
  projects: Project[];
  storyboards: Storyboard[];
  scenes: Scene[];
  jobs: GenerationJob[];
  generatedAssets: GeneratedAsset[];
  wallet: CreditWallet;
  postingKit: PostingKit;
  login: () => Promise<boolean>;
  completeOnboarding: () => Promise<void>;
  logout: () => Promise<void>;
  retryBackendState: () => Promise<void>;
  resetDemo: () => void;
  createProject: (input: CreateProjectInput) => Promise<Project>;
  generateStoryboard: (project: Project) => Promise<Storyboard>;
  updateScene: (sceneId: string, patch: Partial<Scene>) => Promise<void>;
  approveScene: (sceneId: string) => Promise<void>;
  toggleSkipScene: (sceneId: string) => Promise<void>;
  startGeneration: (projectId: string, sceneIds: string[], requestId: string) => Promise<GenerationJob[]>;
  advanceJobs: (projectId: string, progress: number) => void;
  refreshGeneration: (projectId: string) => Promise<{ project: Project; jobs: GenerationJob[]; scenes: Scene[]; assets: GeneratedAsset[] }>;
  executeGenerationJob: (jobId: string) => Promise<GenerationJob>;
  retryScene: (sceneId: string) => Promise<void>;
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
const BACKEND_ERROR_MESSAGE = "โหลดข้อมูลจาก Supabase ไม่สำเร็จ กรุณาลองอีกครั้ง";
const makeId = (prefix: string) => `${prefix}-${crypto.randomUUID?.() ?? Date.now()}`;
const configured = isSupabaseConfigured();

const defaultState = () => ({ user: null as User | null, unlimitedGeneration: true, products: mockProducts, projects: mockProjects, storyboards: mockStoryboards, scenes: mockScenes, jobs: mockGenerationJobs, generatedAssets: [] as GeneratedAsset[], wallet: mockWallet, postingKit: mockPostingKit });
const emptyBackendState = () => ({ user: null as User | null, unlimitedGeneration: false, products: [], projects: [], storyboards: [], scenes: [], jobs: [], generatedAssets: [], wallet: { userId: "", balanceSatang: 0, freeSceneCredits: 0, updatedAt: new Date().toISOString() }, postingKit: { projectId: "", finalVideoUrl: "", cleanVideoUrl: "", covers: [], captions: [], hashtags: [], pinnedComments: [], replyTemplates: [], checklist: [] } as PostingKit });
const initialState = configured ? emptyBackendState() : defaultState();
const PrototypeContext = createContext<PrototypeContextValue | null>(null);

async function readJson<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "DATABASE_ERROR");
  return body as T;
}

export function PrototypeProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState(initialState);
  const [hydrated, setHydrated] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  const refreshBackendState = useCallback(async () => {
    try {
      const response = await fetch("/api/bootstrap", { cache: "no-store" });
      const data = await readJson<Pick<ReturnType<typeof emptyBackendState>, "user" | "unlimitedGeneration" | "products" | "projects" | "storyboards" | "scenes" | "jobs" | "wallet">>(response);
      setState((current) => ({ ...current, ...data }));
      setDataError(null);
    } catch (error) {
      setDataError(BACKEND_ERROR_MESSAGE);
      throw error;
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      if (!configured) {
        try {
          const saved = window.localStorage.getItem(STORAGE_KEY);
          if (saved) setState({ ...defaultState(), ...JSON.parse(saved) });
        } catch { /* Demo storage is best effort. */ }
        setHydrated(true);
        return;
      }

      try {
        const supabase = createBrowserSupabase();
        const { data: { user } } = await supabase.auth.getUser();
        if (user) await refreshBackendState();
        else {
          setState(emptyBackendState());
          setDataError(null);
        }
      } catch {
        setState(emptyBackendState());
        setDataError(BACKEND_ERROR_MESSAGE);
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshBackendState]);

  useEffect(() => {
    if (hydrated && !configured) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [hydrated, state]);

  const login = useCallback(async () => {
    if (configured) {
      const supabase = createBrowserSupabase();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      const nextPath = safeNextPath(new URLSearchParams(window.location.search).get("next"), "");
      if (nextPath) callbackUrl.searchParams.set("next", nextPath);
      const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: callbackUrl.toString() } });
      if (error) throw error;
      if (data.url && window.location.href !== data.url) window.location.assign(data.url);
      return true;
    }
    setState((current) => ({ ...current, user: { ...mockUser, onboardingCompleted: false } }));
    return false;
  }, []);

  const completeOnboarding = useCallback(async () => {
    if (configured) {
      try {
        createBrowserSupabase();
        await readJson(await fetch("/api/profile/onboarding", { method: "PATCH" }));
        setDataError(null);
        setState((current) => ({ ...current, user: current.user ? { ...current.user, onboardingCompleted: true } : current.user }));
        return;
      } catch (error) {
        setDataError(BACKEND_ERROR_MESSAGE);
        throw error;
      }
    }
    setState((current) => ({ ...current, user: current.user ? { ...current.user, onboardingCompleted: true } : { ...mockUser, onboardingCompleted: true } }));
  }, []);

  const logout = useCallback(async () => {
    if (configured) {
      try {
        await createBrowserSupabase().auth.signOut({ scope: "local" });
      } catch {
        // Local cleanup and navigation must still work when the auth endpoint is unavailable.
      } finally {
        window.localStorage.removeItem("clipflow-create-draft");
        setState(emptyBackendState());
        setDataError(null);
      }
      return;
    }
    setState((current) => ({ ...current, user: null }));
  }, []);

  const resetDemo = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem("clipflow-create-draft");
    if (configured) void refreshBackendState().catch(() => undefined);
    else setState(defaultState());
  }, [refreshBackendState]);

  const createProject = useCallback(async (input: CreateProjectInput) => {
    if (configured) {
      const form = new FormData();
      const fields: Record<string, string | number | undefined> = {
        productId: input.productId,
        requestId: input.requestId,
        productName: input.productName ?? input.name,
        category: input.category,
        description: input.description,
        sellingPoints: input.sellingPoints,
        audience: input.targetAudience,
        priceSatang: input.priceSatang,
        tiktokShopUrl: input.tiktokShopUrl,
        prohibitedClaims: input.prohibitedClaims,
        projectName: input.name,
        contentFormat: input.contentFormat,
        budgetType: input.budgetType,
        budgetLimitSatang: input.budgetLimitSatang,
        estimatedCostMinSatang: input.estimatedCostMinSatang,
        estimatedCostMaxSatang: input.estimatedCostMaxSatang,
        sceneCount: input.sceneCount,
        targetDurationSeconds: input.targetDurationSeconds,
        maxRetries: input.maxRetries,
      };
      Object.entries(fields).forEach(([key, value]) => { if (value !== undefined) form.append(key, String(value)); });
      (input.assetFiles ?? []).forEach((file) => form.append("images", file, file.name));
      try {
        const data = await readJson<{ project: Project; product: Product }>(await fetch("/api/projects", { method: "POST", body: form }));
        setDataError(null);
        setState((current) => ({ ...current, products: [data.product, ...current.products.filter((product) => product.id !== data.product.id)], projects: [data.project, ...current.projects] }));
        return data.project;
      } catch (error) {
        setDataError(BACKEND_ERROR_MESSAGE);
        throw error;
      }
    }
    const project = await createMockProject(input);
    setState((current) => ({ ...current, projects: [project, ...current.projects] }));
    return project;
  }, []);

  const generateStoryboard = useCallback(async (project: Project) => {
    if (configured) {
      try {
        const data = await readJson<{ storyboard: Storyboard; scenes: Scene[]; project: Project }>(await fetch(`/api/projects/${project.id}/storyboard`, { method: "POST" }));
        setDataError(null);
        setState((current) => ({ ...current, storyboards: [data.storyboard, ...current.storyboards.filter((item) => item.projectId !== project.id)], scenes: [...data.scenes, ...current.scenes.filter((scene) => !data.scenes.some((next) => next.id === scene.id))], projects: current.projects.map((item) => item.id === project.id ? data.project : item) }));
        return data.storyboard;
      } catch (error) {
        setDataError(BACKEND_ERROR_MESSAGE);
        throw error;
      }
    }
    const storyboard = await generateMockStoryboard(project);
    const nextScenes = mockScenes.slice(0, project.sceneCount).map((scene) => ({ ...scene, id: makeId("scene"), storyboardId: storyboard.id, status: "pending_approval" as const }));
    setState((current) => ({ ...current, storyboards: [storyboard, ...current.storyboards], scenes: [...nextScenes, ...current.scenes], projects: current.projects.map((item) => item.id === project.id ? { ...item, status: "waiting_approval", updatedAt: new Date().toISOString() } : item) }));
    return storyboard;
  }, []);

  const updateScene = useCallback(async (sceneId: string, patch: Partial<Scene>) => {
    if (configured) {
      setState((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === sceneId ? { ...scene, ...patch, updatedAt: new Date().toISOString() } : scene) }));
      const scene = state.scenes.find((item) => item.id === sceneId);
      if (!scene) return;
      const project = state.projects.find((item) => state.storyboards.some((storyboard) => storyboard.id === scene.storyboardId && storyboard.projectId === item.id));
      if (!project) return;
      const body = { ...(patch.status ? { status: patch.status } : {}), ...(patch.voiceoverText !== undefined ? { voiceoverText: patch.voiceoverText } : {}), ...(patch.onScreenText !== undefined ? { onScreenText: patch.onScreenText } : {}), ...(patch.visualDescription !== undefined ? { visualDescription: patch.visualDescription } : {}), ...(patch.generationMethod ? { generationMethod: patch.generationMethod } : {}) };
      try {
        await readJson(await fetch(`/api/projects/${project.id}/scenes/${sceneId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
        setDataError(null);
      } catch {
        setDataError(BACKEND_ERROR_MESSAGE);
        await refreshBackendState().catch(() => undefined);
        setDataError(BACKEND_ERROR_MESSAGE);
      }
      return;
    }
    setState((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === sceneId ? { ...scene, ...patch, updatedAt: new Date().toISOString() } : scene) }));
  }, [refreshBackendState, state.projects, state.scenes, state.storyboards]);

  const approveScene = useCallback(async (sceneId: string) => {
    if (configured) return updateScene(sceneId, { status: "approved" });
    const current = state.scenes.find((scene) => scene.id === sceneId);
    if (!current) return;
    const approved = await approveMockScene(current);
    setState((next) => ({ ...next, scenes: next.scenes.map((scene) => scene.id === sceneId ? approved : scene) }));
  }, [state.scenes, updateScene]);

  const toggleSkipScene = useCallback((sceneId: string) => updateScene(sceneId, { status: "skipped" }), [updateScene]);

  const startGeneration = useCallback(async (projectId: string, sceneIds: string[], requestId: string) => {
    if (configured) {
      try {
        const data = await readJson<{ jobs: GenerationJob[]; project: Project }>(await fetch(`/api/projects/${projectId}/generate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sceneIds, requestId }) }));
        setDataError(null);
        setState((current) => ({ ...current, jobs: [...data.jobs, ...current.jobs.filter((job) => !data.jobs.some((next) => next.id === job.id))], projects: current.projects.map((project) => project.id === projectId ? data.project : project), scenes: current.scenes.map((scene) => sceneIds.includes(scene.id) ? { ...scene, status: "queued" } : scene) }));
        return data.jobs;
      } catch (error) {
        setDataError(BACKEND_ERROR_MESSAGE);
        throw error;
      }
    }
    const jobs = await startMockGeneration(projectId, sceneIds, requestId);
    setState((current) => ({ ...current, jobs: [...jobs, ...current.jobs], projects: current.projects.map((project) => project.id === projectId ? { ...project, status: "generating", updatedAt: new Date().toISOString() } : project), scenes: current.scenes.map((scene) => sceneIds.includes(scene.id) ? { ...scene, status: "queued" } : scene) }));
    return jobs;
  }, []);

  const refreshGeneration = useCallback(async (projectId: string) => {
    if (!configured) {
      const current = stateRef.current;
      const project = current.projects.find((item) => item.id === projectId);
      if (!project) throw new Error("NOT_FOUND");
      return { project, jobs: current.jobs.filter((job) => job.projectId === projectId), scenes: current.scenes.filter((scene) => current.storyboards.some((storyboard) => storyboard.projectId === projectId && storyboard.id === scene.storyboardId)), assets: current.generatedAssets.filter((asset) => asset.projectId === projectId) };
    }
    try {
      const data = await readJson<{ project: Project; jobs: GenerationJob[]; scenes: Scene[]; assets: GeneratedAsset[] }>(await fetch(`/api/projects/${projectId}/generation`, { cache: "no-store" }));
      setDataError(null);
      setState((current) => ({ ...current, projects: [data.project, ...current.projects.filter((item) => item.id !== projectId)], jobs: [...data.jobs, ...current.jobs.filter((item) => item.projectId !== projectId)], scenes: [...data.scenes, ...current.scenes.filter((item) => !data.scenes.some((next) => next.id === item.id))], generatedAssets: [...data.assets, ...current.generatedAssets.filter((item) => item.projectId !== projectId)] }));
      return data;
    } catch (error) {
      setDataError(BACKEND_ERROR_MESSAGE);
      throw error;
    }
  }, []);

  const executeGenerationJob = useCallback(async (jobId: string) => {
    if (!configured) {
      const job = stateRef.current.jobs.find((item) => item.id === jobId);
      if (!job) throw new Error("NOT_FOUND");
      const progress = job.progress >= 70 ? 100 : job.progress >= 35 ? 70 : 35;
      const nextJob = { ...job, progress, status: progress >= 100 ? "succeeded" as const : "processing" as const, startedAt: job.startedAt ?? new Date().toISOString(), completedAt: progress >= 100 ? new Date().toISOString() : job.completedAt };
      setState((current) => ({ ...current, jobs: current.jobs.map((item) => item.id === jobId ? nextJob : item), scenes: current.scenes.map((scene) => scene.id === job.sceneId ? { ...scene, status: progress >= 100 ? "ready_for_review" as const : "processing" as const } : scene) }));
      return nextJob;
    }
    try {
      const data = await readJson<{ job: GenerationJob }>(await fetch(`/api/generation-jobs/${jobId}/execute`, { method: "POST" }));
      setDataError(null);
      setState((current) => ({ ...current, jobs: [data.job, ...current.jobs.filter((item) => item.id !== jobId)] }));
      return data.job;
    } catch (error) {
      setDataError(BACKEND_ERROR_MESSAGE);
      throw error;
    }
  }, []);

  const advanceJobs = useCallback((projectId: string, progress: number) => {
    if (configured) {
      setState((current) => ({ ...current, jobs: current.jobs.map((job) => job.projectId === projectId && (job.status === "processing" || job.status === "queued") ? { ...job, progress, status: progress >= 100 ? "succeeded" : "processing" } : job), scenes: current.scenes.map((scene) => { const job = current.jobs.find((item) => item.sceneId === scene.id && item.projectId === projectId); return job ? { ...scene, status: progress >= 100 ? "ready_for_review" : "processing" } : scene; }), projects: current.projects.map((project) => project.id === projectId ? { ...project, status: progress >= 100 ? "scene_review" : "generating" } : project) }));
      state.jobs.filter((job) => job.projectId === projectId && (job.status === "processing" || job.status === "queued")).forEach((job) => {
        void fetch(`/api/generation-jobs/${job.id}/advance`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ progress }) })
          .then((response) => { if (!response.ok) throw new Error("DATABASE_ERROR"); })
          .catch(() => setDataError(BACKEND_ERROR_MESSAGE));
      });
      return;
    }
    setState((current) => ({ ...current, jobs: current.jobs.map((job) => job.projectId === projectId && job.status === "processing" ? { ...job, progress, status: progress >= 100 ? "succeeded" : "processing", completedAt: progress >= 100 ? new Date().toISOString() : job.completedAt } : job), scenes: current.scenes.map((scene) => { const job = current.jobs.find((item) => item.sceneId === scene.id && item.projectId === projectId); return job ? { ...scene, status: progress >= 100 ? "ready_for_review" : "processing" } : scene; }), projects: current.projects.map((project) => project.id === projectId ? { ...project, status: progress >= 100 ? "scene_review" : "generating", updatedAt: new Date().toISOString() } : project) }));
  }, [state.jobs]);

  const retryScene = useCallback(async (sceneId: string) => {
    if (configured) {
      const scene = state.scenes.find((item) => item.id === sceneId);
      const storyboard = scene ? state.storyboards.find((item) => item.id === scene.storyboardId) : undefined;
      if (!scene || !storyboard) return;
      try {
        const response = await fetch(`/api/projects/${storyboard.projectId}/scenes/${sceneId}/retry`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId: makeId("retry") }) });
        const data = await readJson<{ job: GenerationJob; scene: Scene; project: Project }>(response);
        setDataError(null);
        setState((current) => ({ ...current, jobs: [data.job, ...current.jobs.filter((job) => job.id !== data.job.id)], scenes: current.scenes.map((item) => item.id === data.scene.id ? data.scene : item), projects: current.projects.map((item) => item.id === data.project.id ? data.project : item) }));
        return;
      } catch (error) {
        setDataError(BACKEND_ERROR_MESSAGE);
        throw error;
      }
    }
    setState((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === sceneId ? { ...scene, retryCount: scene.retryCount + 1, status: "processing" } : scene), jobs: [...current.jobs, { id: makeId("job-retry"), projectId: current.scenes.find((scene) => scene.id === sceneId)?.storyboardId ?? "", sceneId, type: "video", status: "processing", progress: 12, attemptNumber: 2, maxAttempts: 2, estimatedCostSatang: 400, actualCostSatang: 0, createdAt: new Date().toISOString() }] }));
  }, [state.scenes, state.storyboards]);
  const selectScene = useCallback((sceneId: string) => { if (configured) void updateScene(sceneId, { status: "selected" }); else setState((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === sceneId ? { ...scene, status: "selected" } : scene) })); }, [updateScene]);
  const assembleFinal = useCallback(async (projectId: string, requestId: string) => {
    if (configured) {
      try {
        const data = await readJson<{ job: GenerationJob; project: Project }>(await fetch(`/api/projects/${projectId}/final`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId }) }));
        setDataError(null);
        setState((current) => ({ ...current, jobs: [data.job, ...current.jobs.filter((job) => job.id !== data.job.id)], projects: current.projects.map((project) => project.id === projectId ? data.project : project) }));
        return data.job;
      } catch (error) {
        setDataError(BACKEND_ERROR_MESSAGE);
        throw error;
      }
    }
    const job = await assembleMockFinalVideo(projectId, requestId);
    setState((current) => ({ ...current, jobs: [job, ...current.jobs], projects: current.projects.map((project) => project.id === projectId ? { ...project, status: "assembling" } : project) }));
    return job;
  }, []);
  useEffect(() => {
    if (!configured || !hydrated) return;
    const match = window.location.pathname.match(/^\/projects\/([^/]+)\/final$/);
    const requestId = new URLSearchParams(window.location.search).get("assembling");
    if (!match || requestId !== "1") return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void assembleFinal(match[1], `assembly-${match[1]}`).then((job) => {
        if (cancelled) return;
        window.setTimeout(() => { void fetch(`/api/generation-jobs/${job.id}/advance`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ progress: 100 }) }); }, 2000);
      }).catch(() => undefined);
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [assembleFinal, hydrated]);
  const selectCaption = useCallback((captionId: string) => setState((current) => ({ ...current, postingKit: { ...current.postingKit, captions: current.postingKit.captions.map((caption) => ({ ...caption, selected: caption.id === captionId })) } })), []);
  const selectCover = useCallback((coverId: string) => setState((current) => ({ ...current, postingKit: { ...current.postingKit, covers: current.postingKit.covers.map((cover) => ({ ...cover, selected: cover.id === coverId })) } })), []);
  const toggleChecklist = useCallback((itemId: string) => setState((current) => ({ ...current, postingKit: { ...current.postingKit, checklist: current.postingKit.checklist.map((item) => item.id === itemId ? { ...item, checked: !item.checked } : item) } })), []);

  const value = useMemo<PrototypeContextValue>(() => ({ hydrated, dataError, ...state, login, completeOnboarding, logout, retryBackendState: refreshBackendState, resetDemo, createProject, generateStoryboard, updateScene, approveScene, toggleSkipScene, startGeneration, advanceJobs, refreshGeneration, executeGenerationJob, retryScene, selectScene, assembleFinal, selectCaption, selectCover, toggleChecklist, findProject: (id) => state.projects.find((project) => project.id === id), findStoryboard: (id) => state.storyboards.find((storyboard) => storyboard.projectId === id), projectScenes: (id) => state.scenes.filter((scene) => { const storyboard = state.storyboards.find((item) => item.projectId === id); return storyboard?.id === scene.storyboardId; }) }), [hydrated, dataError, state, login, completeOnboarding, logout, refreshBackendState, resetDemo, createProject, generateStoryboard, updateScene, approveScene, toggleSkipScene, startGeneration, advanceJobs, refreshGeneration, executeGenerationJob, retryScene, selectScene, assembleFinal, selectCaption, selectCover, toggleChecklist]);
  return <PrototypeContext.Provider value={value}>{children}</PrototypeContext.Provider>;
}

export function usePrototype() {
  const context = useContext(PrototypeContext);
  if (!context) throw new Error("usePrototype must be used within PrototypeProvider");
  return context;
}
