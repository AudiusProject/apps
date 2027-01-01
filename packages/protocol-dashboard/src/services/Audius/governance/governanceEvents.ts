type EventFilter = Record<string, number | string[]>

export type GovernanceLog = {
  blockNumber: number
  returnValues: {
    _proposalId: string
  }
}

type ReadLogs = (
  event: string,
  options: {
    fromBlock: number
    toBlock: number
    filter?: EventFilter
  }
) => Promise<GovernanceLog[]>

const REORG_LOOKBACK = 12

export function createGovernanceEvents(
  startBlock: number,
  getBlockNumber: () => Promise<number>,
  getPastEvents: ReadLogs
) {
  async function read(
    event: string,
    {
      fromBlock = startBlock,
      toBlock,
      filter
    }: { fromBlock?: number; toBlock?: number; filter?: EventFilter } = {}
  ) {
    const endBlock = toBlock ?? (await getBlockNumber())
    if (fromBlock > endBlock) return []

    const readRange = (start: number, end: number) =>
      getPastEvents(event, { fromBlock: start, toBlock: end, filter })

    try {
      return await readRange(fromBlock, endBlock)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const match = message.match(/range [\d,]+ exceeds limit of ([\d,]+)/i)
      const limit = Number(match?.[1].replace(/,/g, ''))
      if (
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        endBlock - fromBlock < limit
      ) {
        throw error
      }

      const logs: GovernanceLog[] = []
      for (let start = fromBlock; start <= endBlock; start += limit) {
        const end = Math.min(start + limit - 1, endBlock)
        logs.push(...(await readRange(start, end)))
      }
      return logs
    }
  }

  function createHistory(event: string) {
    let throughBlock: number | undefined
    let logs: GovernanceLog[] = []
    let pending: Promise<GovernanceLog[]> | undefined

    return () => {
      if (pending) return pending

      pending = (async () => {
        const toBlock = await getBlockNumber()
        if (throughBlock === toBlock) return logs

        // Re-read the tip to account for recently replaced blocks.
        const fromBlock =
          throughBlock === undefined
            ? startBlock
            : Math.max(
                startBlock,
                Math.min(throughBlock, toBlock) - REORG_LOOKBACK + 1
              )
        const nextLogs = await read(event, { fromBlock, toBlock })
        logs = logs
          .filter((log) => log.blockNumber < fromBlock)
          .concat(nextLogs)
        throughBlock = toBlock
        return logs
      })().finally(() => {
        pending = undefined
      })
      return pending
    }
  }

  return {
    read,
    submissions: createHistory('ProposalSubmitted'),
    evaluations: createHistory('ProposalOutcomeEvaluated')
  }
}
