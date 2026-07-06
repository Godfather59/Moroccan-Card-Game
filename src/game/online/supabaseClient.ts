import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

let client: SupabaseClient | undefined

export const isSupabaseConfigured = (): boolean => Boolean(supabaseUrl && supabaseKey)

export const getSupabaseClient = (): SupabaseClient | undefined => {
  if (!isSupabaseConfigured()) return undefined

  client ??= createClient(supabaseUrl!, supabaseKey!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })

  return client
}
