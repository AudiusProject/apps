export type SerialQueue = <T>(job: () => Promise<T>) => Promise<T>

export const createSerialQueue = (): SerialQueue => {
  let tail: Promise<unknown> = Promise.resolve()
  return <T>(job: () => Promise<T>) => {
    const run = tail.then(job, job)
    tail = run.then(
      () => undefined,
      () => undefined
    )
    return run
  }
}
