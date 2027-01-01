const assert = require('node:assert/strict')
const { test } = require('node:test')

const {
  createGovernanceEvents
} = require('../src/services/Audius/governance/governanceEvents.ts')

const log = (blockNumber, proposalId = blockNumber) => ({
  blockNumber,
  returnValues: { _proposalId: String(proposalId) }
})

test('reads a proposal submission in one block without fetching the head', async () => {
  const events = createGovernanceEvents(
    100,
    async () => assert.fail('An exact block does not need the chain head'),
    async (event, options) => {
      assert.equal(event, 'ProposalSubmitted')
      assert.deepEqual(options, {
        fromBlock: 120,
        toBlock: 120,
        filter: { _proposalId: 7 }
      })
      return [log(120, 7)]
    }
  )

  assert.deepEqual(
    await events.read('ProposalSubmitted', {
      fromBlock: 120,
      toBlock: 120,
      filter: { _proposalId: 7 }
    }),
    [log(120, 7)]
  )
})

test('retries a provider range limit with contiguous pages and the same filter', async () => {
  const ranges = []
  const filter = { _proposalId: 7 }
  const events = createGovernanceEvents(
    100,
    async () => 20100,
    async (event, options) => {
      assert.equal(event, 'ProposalVoteUpdated')
      assert.deepEqual(options.filter, filter)
      const { fromBlock, toBlock } = options
      ranges.push([fromBlock, toBlock])
      if (toBlock - fromBlock + 1 > 10000) {
        throw new Error('range 20001 exceeds limit of 10000')
      }
      return [log(fromBlock, 7)]
    }
  )

  assert.deepEqual(await events.read('ProposalVoteUpdated', { filter }), [
    log(100, 7),
    log(10100, 7),
    log(20100, 7)
  ])
  assert.deepEqual(ranges, [
    [100, 20100],
    [100, 10099],
    [10100, 20099],
    [20100, 20100]
  ])
})

test('shares concurrent history reads and replaces changed logs near the tip', async () => {
  let head = 120
  let onChain = [log(100, 1), log(119, 2)]
  const ranges = []
  const events = createGovernanceEvents(
    100,
    async () => head,
    async (event, { fromBlock, toBlock }) => {
      assert.equal(event, 'ProposalSubmitted')
      ranges.push([fromBlock, toBlock])
      return onChain.filter(
        ({ blockNumber }) => blockNumber >= fromBlock && blockNumber <= toBlock
      )
    }
  )

  const first = events.submissions()
  assert.equal(events.submissions(), first)
  assert.deepEqual(await first, onChain)
  assert.deepEqual(await events.submissions(), onChain)

  head = 121
  onChain = [log(100, 1), log(121, 3)]
  assert.deepEqual(await events.submissions(), onChain)
  assert.deepEqual(ranges, [
    [100, 120],
    [109, 121]
  ])
})

test('keeps the last successful history cursor when a refresh fails', async () => {
  let head = 120
  let fail = false
  const ranges = []
  const events = createGovernanceEvents(
    100,
    async () => head,
    async (event, { fromBlock, toBlock }) => {
      assert.equal(event, 'ProposalOutcomeEvaluated')
      ranges.push([fromBlock, toBlock])
      if (fail) throw new Error('RPC unavailable')
      return [log(toBlock)]
    }
  )

  assert.deepEqual(await events.evaluations(), [log(120)])
  head = 135
  fail = true
  await assert.rejects(events.evaluations(), /RPC unavailable/)

  fail = false
  head = 150
  assert.deepEqual(await events.evaluations(), [log(150)])
  assert.deepEqual(ranges, [
    [100, 120],
    [109, 135],
    [109, 150]
  ])
})
