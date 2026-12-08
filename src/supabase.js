import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// The public site has to render even when these are missing, which is the
// case for a local preview and for a Vercel preview build (the variables are
// set for production only). Calls then fail and the meeting block stays hidden.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.invalid',
  supabaseAnonKey || 'public-anon-placeholder',
  {
    auth: {
      flowType: 'implicit',
      detectSessionInUrl: true,
    },
  },
)
