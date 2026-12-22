import { createClient } from '@supabase/supabase-js'
import { SUPER, readBody, requireAdmin } from './_guard.js'

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// listUsers is paginated (50 by default). Walk every page so a member past
// the first page still has their sign-in account removed with the RSVP.
async function findAuthUser(email) {
  const target = email.trim().toLowerCase()
  const perPage = 200
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage })
    if (error) {
      console.error('remove-member: could not list users', error.message)
      return null
    }
    const users = data?.users || []
    const match = users.find(user => (user.email || '').toLowerCase() === target)
    if (match) return match
    if (users.length < perPage) return null
  }
  return null
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  if (!await requireAdmin(supabase, req, res, 'x-superadmin-token', [SUPER()])) return
  const { email } = readBody(req)
  if (!email || typeof email !== 'string') return res.status(400).json({ error: 'Email required' })

  const normalized = email.trim().toLowerCase()
  const authUser = await findAuthUser(normalized)
  if (authUser) await supabase.auth.admin.deleteUser(authUser.id)

  const { error } = await supabase.from('rsvps').delete().eq('email', normalized)
  if (error) return res.status(500).json({ error: error.message })
  return res.status(200).json({ ok: true })
}
