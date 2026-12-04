const MAX_SUGGESTED_HANDLE_LENGTH = 30
const MIN_BASE_LENGTH = 3
// Leave room for a numeric suffix when the plain handle is taken.
const SUFFIX_DIGITS = 4

/**
 * Turns the part of an email before the @ into a handle base: drops any
 * "+tag", keeps only characters handles allow (A-Z, 0-9, . and _), and trims
 * dots and underscores from the ends. Returns null when too little is left.
 */
export const handleBaseFromEmail = (email: string): string | null => {
  const localPart = email.trim().split('@')[0]?.split('+')[0] ?? ''
  const base = localPart
    .replace(/[^a-zA-Z0-9_.]/g, '')
    .replace(/^[._]+|[._]+$/g, '')
    .slice(0, MAX_SUGGESTED_HANDLE_LENGTH - SUFFIX_DIGITS)
  return base.length >= MIN_BASE_LENGTH ? base : null
}

/**
 * Handle candidates to try, in order, for someone signing up with this email:
 * the plain base first, then the base with a few random number suffixes.
 * Returns an empty list when the email gives nothing usable.
 */
export const handleCandidatesFromEmail = (
  email: string,
  {
    count = 4,
    random = Math.random
  }: { count?: number; random?: () => number } = {}
): string[] => {
  const base = handleBaseFromEmail(email)
  if (!base) return []
  const candidates = new Set<string>([base])
  let attempts = 0
  while (candidates.size < count && attempts < count * 4) {
    attempts++
    // 2 to 4 digits, never starting with 0
    const digits = 2 + Math.floor(random() * (SUFFIX_DIGITS - 1))
    const min = 10 ** (digits - 1)
    const suffix = min + Math.floor(random() * (9 * min))
    candidates.add(`${base}${suffix}`)
  }
  return [...candidates]
}
