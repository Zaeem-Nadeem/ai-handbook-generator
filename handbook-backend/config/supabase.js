import { createClient } from '@supabase/supabase-js';
import { config } from './env.js';

export const supabase = createClient(
  config.supabase.url,
  config.supabase.serviceKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

// Client for user operations (uses anon key)
export const supabaseAnon = createClient(
  config.supabase.url,
  config.supabase.anonKey,
);
