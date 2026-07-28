export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row extends Record<string, unknown>> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export type ProfileRow = { id: string; email: string | null; display_name: string | null; avatar_url: string | null; onboarding_completed: boolean; created_at: string; updated_at: string };
export type WorkspaceRow = { id: string; name: string; slug: string | null; owner_user_id: string; workspace_type: string; created_at: string; updated_at: string };
export type WorkspaceMemberRow = { id: string; workspace_id: string; user_id: string; role: string; created_at: string };
export type ProductRow = { id: string; workspace_id: string; created_by: string; name: string; category: string | null; description: string | null; selling_points: Json; target_audience: string | null; price_satang: number | null; tiktok_shop_url: string | null; prohibited_claims: string | null; status: string; created_at: string; updated_at: string };
export type ProductAssetRow = { id: string; workspace_id: string; product_id: string; created_by: string; asset_type: string; storage_bucket: string; storage_path: string; filename: string | null; mime_type: string | null; file_size_bytes: number | null; width: number | null; height: number | null; is_primary: boolean; sort_order: number; created_at: string };
export type ProjectRow = { id: string; workspace_id: string; product_id: string; created_by: string; name: string; mode: string; status: string; content_format: string | null; target_duration_seconds: number; scene_count: number; resolution: string; max_retries: number; budget_type: string; budget_limit_satang: number | null; estimated_cost_min_satang: number; estimated_cost_max_satang: number; actual_cost_satang: number; settings: Json; created_at: string; updated_at: string };
export type StoryboardRow = { id: string; workspace_id: string; project_id: string; version: number; status: string; hook_text: string | null; full_script: string | null; estimated_duration_seconds: number | null; created_by: string; created_at: string; updated_at: string };
export type SceneRow = { id: string; workspace_id: string; storyboard_id: string; project_id: string; scene_number: number; start_second: number; end_second: number; scene_type: string; status: string; visual_description: string | null; voiceover_text: string | null; on_screen_text: string | null; generation_method: string; estimated_cost_min_satang: number; estimated_cost_max_satang: number; preview_image_path: string | null; selected_asset_id: string | null; raw_image_prompt: string | null; raw_video_prompt: string | null; retry_count: number; max_retries: number; created_at: string; updated_at: string };
export type GenerationJobRow = { id: string; workspace_id: string; project_id: string; scene_id: string | null; created_by: string; job_type: string; status: string; progress: number; attempt_number: number; max_attempts: number; idempotency_key: string; provider: string | null; provider_job_id: string | null; estimated_cost_satang: number; actual_cost_satang: number; error_code: string | null; error_message: string | null; request_payload: Json; response_payload: Json; created_at: string; started_at: string | null; completed_at: string | null };
export type GeneratedAssetRow = { id: string; workspace_id: string; project_id: string; scene_id: string | null; generation_job_id: string | null; created_by: string; asset_type: string; status: string; storage_bucket: string; storage_path: string; mime_type: string | null; file_size_bytes: number | null; width: number | null; height: number | null; resolution: string | null; duration_seconds: number | null; metadata: Json; created_at: string };
export type CreditWalletRow = { id: string; workspace_id: string; balance_satang: number; free_scene_credits: number; reserved_satang: number; created_at: string; updated_at: string };
export type CreditTransactionRow = { id: string; workspace_id: string; wallet_id: string; project_id: string | null; generation_job_id: string | null; transaction_type: string; amount_satang: number; balance_after_satang: number; idempotency_key: string; description: string | null; metadata: Json; created_at: string };
export type ActivityLogRow = { id: string; workspace_id: string; user_id: string | null; project_id: string | null; action: string; entity_type: string | null; entity_id: string | null; metadata: Json; created_at: string };

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow>;
      workspaces: Table<WorkspaceRow>;
      workspace_members: Table<WorkspaceMemberRow>;
      products: Table<ProductRow>;
      product_assets: Table<ProductAssetRow>;
      projects: Table<ProjectRow>;
      storyboards: Table<StoryboardRow>;
      scenes: Table<SceneRow>;
      generation_jobs: Table<GenerationJobRow>;
      generated_assets: Table<GeneratedAssetRow>;
      credit_wallets: Table<CreditWalletRow>;
      credit_transactions: Table<CreditTransactionRow>;
      activity_logs: Table<ActivityLogRow>;
    };
    Views: Record<string, never>;
    Functions: {
      reserve_free_scene_credit: { Args: { p_workspace_id: string; p_project_id: string; p_idempotency_key: string }; Returns: { wallet_id: string; remaining_credits: number; already_reserved: boolean }[] };
      release_free_scene_credit: { Args: { p_idempotency_key: string }; Returns: boolean };
      consume_free_scene_credit: { Args: { p_idempotency_key: string }; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
