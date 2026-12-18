import {
  createReusableSignature,
  SIGNATURE_REUSE_MS
} from './reusableSignature'

describe('createReusableSignature', () => {
  it('signs once for calls inside the reuse window', async () => {
    let time = 0
    const sign = jest.fn(async () => ({ signature: `sig-${time}` }))
    const getSignature = createReusableSignature(sign, () => time)

    const [a, b] = await Promise.all([getSignature(1), getSignature(1)])
    time = SIGNATURE_REUSE_MS - 1
    const c = await getSignature(1)

    expect(sign).toHaveBeenCalledTimes(1)
    expect(a).toBe(b)
    expect(c).toBe(a)
  })

  it('signs again once the window has passed', async () => {
    let time = 0
    const sign = jest.fn(async () => ({ signature: `sig-${time}` }))
    const getSignature = createReusableSignature(sign, () => time)

    await getSignature(1)
    time = SIGNATURE_REUSE_MS
    const fresh = await getSignature(1)

    expect(sign).toHaveBeenCalledTimes(2)
    expect(fresh).toEqual({ signature: `sig-${SIGNATURE_REUSE_MS}` })
  })

  it('does not reuse a failed signature', async () => {
    const sign = jest
      .fn()
      .mockRejectedValueOnce(new Error('no wallet'))
      .mockResolvedValueOnce({ signature: 'ok' })
    const getSignature = createReusableSignature(sign, () => 0)

    await expect(getSignature(1)).rejects.toThrow('no wallet')
    await expect(getSignature(1)).resolves.toEqual({ signature: 'ok' })
    expect(sign).toHaveBeenCalledTimes(2)
  })

  it('signs again when the account changes', async () => {
    const sign = jest.fn(async () => ({ signature: 'sig' }))
    const getSignature = createReusableSignature(sign, () => 0)

    await getSignature(1)
    await getSignature(2)
    await getSignature(null)

    expect(sign).toHaveBeenCalledTimes(3)
  })
})
