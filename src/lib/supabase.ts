import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

export interface SupabaseEnvValidation {
  valid: boolean;
  url: string;
  anonKey: string;
  errors: string[];
}

export function validateSupabaseEnv(): SupabaseEnvValidation {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const errors: string[] = [];

  if (!url) {
    errors.push('VITE_SUPABASE_URL is missing in environment configuration.');
  } else {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        errors.push('VITE_SUPABASE_URL must use https:// or http://.');
      }
    } catch {
      errors.push('VITE_SUPABASE_URL is not a valid URL.');
    }
  }

  if (!anonKey) {
    errors.push('VITE_SUPABASE_ANON_KEY is missing in environment configuration.');
  }

  return {
    valid: errors.length === 0,
    url,
    anonKey,
    errors,
  };
}

const env = validateSupabaseEnv();

if (!env.valid && import.meta.env.MODE !== 'test') {
  // Surface configuration errors early without exposing credentials.
  console.error('[KATHA Supabase Config Error]', env.errors.join(' '));
}

export const supabase: SupabaseClient<Database> = createClient<Database>(
  env.url || 'https://placeholder.supabase.co',
  env.anonKey || 'placeholder-anon-key',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  },
);
