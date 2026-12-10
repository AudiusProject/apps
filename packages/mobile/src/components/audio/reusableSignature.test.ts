import {
  createReusableSignature,
  SIGNATURE_REUSE_MS
} from './reusableSignature'

describe('createReusableSignature', () => {
  it('signs once for calls inside the reuse window', async () => {
    let time = 0
    const sign = jest.fn(async () => ({ signature: `sig-${time}` }))
    const getSignature = createReusableSignature(sign, () => time)

    const [a, b] = await Promise.all([getSignature(), getSignature()])
    time = SIGNATURE_REUSE_MS - 1
    const c = await getSignature()

    expect(sign).toHaveBeenCalledTimes(1)
    expect(a).toBe(b)
    expect(c).toBe(a)
  })

  it('signs again once the window has passed', async () => {
    let time = 0
    const sign = jest.fn(async () => ({ signature: `sig-${time}` }))
    const getSignature = createReusableSignature(sign, () => time)

    await getSignature()
    time = SIGNATURE_REUSE_MS
    const fresh = await getSignature()

    expect(sign).toHaveBeenCalledTimes(2)
    expect(fresh).toEqual({ signature: `sig-${SIGNATURE_REUSE_MS}` })
  })

  it('does not reuse a failed signature', async () => {
    const sign = jest
      .fn()
      .mockRejectedValueOnce(new Error('no wallet'))
      .mockResolvedValueOnce({ signature: 'ok' })
    const getSignature = createReusableSignature(sign, () => 0)

    await expect(getSignature()).rejects.toThrow('no wallet')
    await expect(getSignature()).resolves.toEqual({ signature: 'ok' })
    expect(sign).toHaveBeenCalledTimes(2)
  })
})
