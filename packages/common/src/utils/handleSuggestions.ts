const MAX_SUGGESTED_HANDLE_LENGTH = 30
const MIN_BASE_LENGTH = 3
const SUFFIX_DIGITS = 4

export const handleBaseFromEmail = (email: string): string | null => {
  const localPart = email.trim().split('@')[0]?.split('+')[0] ?? ''
  const base = localPart
    .replace(/[^a-zA-Z0-9_.]/g, '')
    .replace(/^[._]+|[._]+$/g, '')
    .slice(0, MAX_SUGGESTED_HANDLE_LENGTH - SUFFIX_DIGITS)
  return base.length >= MIN_BASE_LENGTH ? base : null
}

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
    const digits = 2 + Math.floor(random() * (SUFFIX_DIGITS - 1))
    const min = 10 ** (digits - 1)
    const suffix = min + Math.floor(random() * (9 * min))
    candidates.add(`${base}${suffix}`)
  }
  return [...candidates]
}
