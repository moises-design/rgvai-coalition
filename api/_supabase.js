// Shared service-role client for API routes. The leading underscore keeps
// Vercel from treating this file as a route.
//
// Preview deployments often lack production env vars. Creating the client
// with empty values throws at import time and Vercel then returns
// FUNCTION_INVOCATION_FAILED. Placeholders keep the route alive so it can
// return a normal JSON error when a database call fails.
import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  process.env.VITE_SUPABASE_URL || 'https://placeholder.invalid',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'missing-service-role-placeholder',
)
