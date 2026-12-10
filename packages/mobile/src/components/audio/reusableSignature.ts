export const SIGNATURE_REUSE_MS = 1000 * 60

export const createReusableSignature = <TArgs extends unknown[], TResult>(
  sign: (...args: TArgs) => Promise<TResult>,
  now: () => number = Date.now
) => {
  let cached: { at: number; promise: Promise<TResult> } | undefined

  return (...args: TArgs): Promise<TResult> => {
    if (cached && now() - cached.at < SIGNATURE_REUSE_MS) {
      return cached.promise
    }
    const promise = sign(...args)
    const entry = { at: now(), promise }
    cached = entry
    promise.catch(() => {
      if (cached === entry) cached = undefined
    })
    return promise
  }
}
