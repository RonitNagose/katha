import { validateSupabaseEnv } from '../lib/supabase';

export interface SupabaseEnvConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  r2PublicCdnUrl: string;
  r2BucketName: string;
  multipartChunkSizeBytes: number;
}

export const DEFAULT_BACKEND_CONFIG: SupabaseEnvConfig = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
  r2PublicCdnUrl: import.meta.env.VITE_R2_PUBLIC_URL ?? 'pending-r2-integration',
  r2BucketName: 'katha-wedding-masters',
  multipartChunkSizeBytes: 16 * 1024 * 1024, // 16 MB parts (future R2 phase)
};

export const isSupabaseConfigured = (): boolean => validateSupabaseEnv().valid;
