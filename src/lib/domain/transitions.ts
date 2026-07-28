import type { ProjectStatus, SceneStatus } from "@/types/domain";

const PROJECT_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  draft: ["analyzing", "archived"],
  analyzing: ["storyboard_ready", "failed"],
  storyboard_ready: ["waiting_approval", "failed"],
  waiting_approval: ["generating", "failed", "archived"],
  generating: ["scene_review", "failed"],
  scene_review: ["assembling", "generating", "failed"],
  assembling: ["completed", "failed"],
  completed: ["assembling", "archived"],
  failed: ["analyzing", "waiting_approval", "generating", "archived"],
  archived: ["draft"],
};

const SCENE_TRANSITIONS: Record<SceneStatus, SceneStatus[]> = {
  draft: ["pending_approval", "skipped"],
  pending_approval: ["approved", "skipped", "failed"],
  approved: ["queued", "skipped", "pending_approval"],
  skipped: ["pending_approval", "approved"],
  queued: ["processing", "failed"],
  processing: ["ready_for_review", "failed", "queued"],
  ready_for_review: ["selected", "rejected", "processing"],
  selected: ["rejected", "processing"],
  rejected: ["processing", "selected"],
  failed: ["queued", "approved", "skipped"],
};

export function canTransitionProject(from: ProjectStatus, to: ProjectStatus) {
  return from === to || PROJECT_TRANSITIONS[from].includes(to);
}

export function canTransitionScene(from: SceneStatus, to: SceneStatus) {
  return from === to || SCENE_TRANSITIONS[from].includes(to);
}
