export const SIGNATURE_REUSE_MS = 1000 * 60

export const createReusableSignature = <TArgs extends unknown[], TResult>(
  sign: (...args: TArgs) => Promise<TResult>,
  now: () => number = Date.now
) => {
  let cached:
    | { key: unknown; at: number; promise: Promise<TResult> }
    | undefined

  return (key: unknown, ...args: TArgs): Promise<TResult> => {
    if (
      cached &&
      cached.key === key &&
      now() - cached.at < SIGNATURE_REUSE_MS
    ) {
      return cached.promise
    }
    const promise = sign(...args)
    const entry = { key, at: now(), promise }
    cached = entry
    promise.catch(() => {
      if (cached === entry) cached = undefined
    })
    return promise
  }
}
