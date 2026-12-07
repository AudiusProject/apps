import { createSerialQueue } from './serialQueue'

const deferred = () => {
  let resolve!: () => void
  const promise = new Promise<void>((_resolve) => {
    resolve = _resolve
  })
  return { promise, resolve }
}

describe('createSerialQueue', () => {
  it('runs a job only after the one before it settles', async () => {
    const run = createSerialQueue()
    const log: string[] = []
    const gate = deferred()

    const first = run(async () => {
      log.push('first:start')
      await gate.promise
      log.push('first:end')
    })
    const second = run(async () => {
      log.push('second')
    })

    await Promise.resolve()
    expect(log).toEqual(['first:start'])

    gate.resolve()
    await Promise.all([first, second])
    expect(log).toEqual(['first:start', 'first:end', 'second'])
  })

  it('keeps going after a job fails', async () => {
    const run = createSerialQueue()
    const failed = run(async () => {
      throw new Error('boom')
    })
    await expect(failed).rejects.toThrow('boom')
    await expect(run(async () => 'ok')).resolves.toBe('ok')
  })
})
