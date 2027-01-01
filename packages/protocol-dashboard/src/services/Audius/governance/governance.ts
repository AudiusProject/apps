import BN from 'bn.js'

import {
  GovernanceProposalEvent,
  GovernanceVoteEvent,
  GovernanceVoteUpdateEvent
} from 'models/TimelineEvents'
import {
  Vote,
  Outcome,
  Proposal,
  ProposalId,
  Address,
  VoteEvent,
  Permission,
  ProposalEvent
} from 'types'
import { ETH_PROVIDER_URL } from 'utils/eth'

import { AudiusClient } from '../AudiusClient'

import { createGovernanceEvents, GovernanceLog } from './governanceEvents'
import { RawProposal, RawVoteEvent } from './types'

const QUERY_PROPOSAL_START_BLOCK = parseInt(
  import.meta.env.VITE_QUERY_PROPOSAL_START_BLOCK || '0'
)

export default class Governance {
  public aud: AudiusClient
  private eventSource?: {
    address: string
    events: ReturnType<typeof createGovernanceEvents>
    web3: InstanceType<Window['Web3']>
  }

  constructor(aud: AudiusClient) {
    this.aud = aud
  }

  async getProposalById(proposalId: ProposalId) {
    await this.aud.hasPermissions()
    const proposal: RawProposal =
      await this.getContract().getProposalById(proposalId)
    return formatProposal(proposal)
  }

  async getProposalSubmissionById(
    proposalId: ProposalId,
    submissionBlock: number
  ) {
    const { events } = await this.getEventSource()
    const [log] = await events.read('ProposalSubmitted', {
      fromBlock: submissionBlock,
      toBlock: submissionBlock,
      filter: { _proposalId: proposalId }
    })
    if (!log) {
      throw new Error(`Missing submission event for proposal ${proposalId}`)
    }
    return this.getContract().formatProposalEvent(log) as ProposalEvent
  }

  async getProposalTargetContractHash(proposalId: ProposalId) {
    await this.aud.hasPermissions()
    const contractHash: string =
      await this.getContract().getProposalTargetContractHash(proposalId)
    return contractHash
  }

  async getProposalEvaluationBlock(proposalId: ProposalId) {
    const { events, web3 } = await this.getEventSource()
    const evaluation = (await events.evaluations()).find(
      (log) => Number(log.returnValues._proposalId) === proposalId
    )
    return evaluation ? web3.eth.getBlock(evaluation.blockNumber) : null
  }

  async getVotingQuorumPercent() {
    await this.aud.hasPermissions()
    const percent: number = await this.getContract().getVotingQuorumPercent()
    return percent
  }

  async getVotingPeriod() {
    await this.aud.hasPermissions()
    const period: number = await this.getContract().getVotingPeriod()
    return period
  }

  async getExecutionDelay() {
    await this.aud.hasPermissions()
    const delay: number = await this.getContract().getExecutionDelay()
    return delay
  }

  async getMaxDescriptionLengthBytes() {
    await this.aud.hasPermissions()
    const length: number = await this.getContract().getMaxDescriptionLength()
    return length
  }

  async getVoteByProposalAndVoter(
    proposalId: ProposalId,
    voterAddress: Address
  ) {
    await this.aud.hasPermissions()
    const vote: 0 | 1 | 2 = await this.getContract().getVoteByProposalAndVoter({
      proposalId,
      voterAddress
    })
    return formatVote(vote)
  }

  async getVoteByProposalForOwner(proposalId: ProposalId) {
    await this.aud.hasPermissions()
    const ownerWallet = this.aud.libs.ethWeb3Manager.ownerWallet
    return this.getVoteByProposalAndVoter(proposalId, ownerWallet)
  }

  async getVotesForProposal(proposalId: ProposalId, submissionBlock: number) {
    const { events, web3 } = await this.getEventSource()
    const toBlock: number = await web3.eth.getBlockNumber()
    const options = {
      fromBlock: submissionBlock,
      toBlock,
      filter: { _proposalId: proposalId }
    }
    const [votes, updates] = await Promise.all([
      events.read('ProposalVoteSubmitted', options),
      events.read('ProposalVoteUpdated', options)
    ])
    return {
      votes: this.formatVoteLogs(votes),
      updates: this.formatVoteLogs(updates)
    }
  }

  async getVotesByAddress(
    addresses: Address[],
    queryStartBlock: number = QUERY_PROPOSAL_START_BLOCK
  ) {
    const { events } = await this.getEventSource()
    const logs = await events.read('ProposalVoteSubmitted', {
      fromBlock: queryStartBlock,
      filter: { _voter: addresses }
    })
    return this.formatVoteLogs(logs)
  }

  async getVoteEventsByAddress(
    addresses: Address[],
    queryStartBlock: number = QUERY_PROPOSAL_START_BLOCK
  ): Promise<GovernanceVoteEvent[]> {
    const votes = await this.getVotesByAddress(addresses, queryStartBlock)
    return votes.map((v) => ({
      ...v,
      _type: 'GovernanceVote'
    }))
  }

  async getVoteUpdatesByAddress(
    addresses: Address[],
    queryStartBlock: number = QUERY_PROPOSAL_START_BLOCK
  ) {
    const { events } = await this.getEventSource()
    const logs = await events.read('ProposalVoteUpdated', {
      fromBlock: queryStartBlock,
      filter: { _voter: addresses }
    })
    return this.formatVoteLogs(logs)
  }

  async getVoteUpdateEventsByAddress(
    addresses: Address[],
    queryStartBlock: number = QUERY_PROPOSAL_START_BLOCK
  ): Promise<GovernanceVoteUpdateEvent[]> {
    const votes = await this.getVoteUpdatesByAddress(addresses, queryStartBlock)
    return votes.map((v) => ({
      ...v,
      _type: 'GovernanceVoteUpdate'
    }))
  }

  async getProposals(): Promise<ProposalEvent[]> {
    const { events } = await this.getEventSource()
    return (await events.submissions()).map(
      this.getContract().formatProposalEvent
    )
  }

  async getInProgressProposalIds(
    queryStartBlock: number = QUERY_PROPOSAL_START_BLOCK
  ) {
    await this.aud.hasPermissions()
    const proposals: ProposalId[] = (
      await this.getContract().getInProgressProposals(queryStartBlock)
    ).map((p: string) => parseInt(p))
    return proposals
  }

  async getProposalsForAddresses(
    addresses: Address[],
    queryStartBlock: number = QUERY_PROPOSAL_START_BLOCK
  ): Promise<GovernanceProposalEvent[]> {
    const { events } = await this.getEventSource()
    const logs = await events.read('ProposalSubmitted', {
      fromBlock: queryStartBlock,
      filter: { _proposer: addresses }
    })
    return logs.map((log) => ({
      ...this.getContract().formatProposalEvent(log),
      _type: 'GovernanceProposal'
    }))
  }

  async getProposalQuorum(proposalId: number): Promise<BN> {
    await this.aud.hasPermissions()
    const quorumAmount: BN =
      await this.getContract().calculateQuorum(proposalId)
    return quorumAmount
  }

  async submitProposal(args: {
    targetContractName: string
    functionSignature: string
    callData: any[]
    name: string
    description: string
  }) {
    const proposal = {
      targetContractRegistryKey:
        this.aud.libs.ethWeb3Manager.web3.utils.utf8ToHex(
          args.targetContractName
        ),
      functionSignature: args.functionSignature,
      callData: args.callData,
      callValue: new BN(0),
      name: args.name,
      description: args.description
    }
    await this.aud.hasPermissions(Permission.WRITE)
    const id: ProposalId = await this.getContract().submitProposal(proposal)
    return id
  }

  async submitVote({
    proposalId,
    vote
  }: {
    proposalId: ProposalId
    vote: Vote
  }) {
    await this.aud.hasPermissions(Permission.WRITE)
    await this.getContract().submitVote({
      proposalId,
      vote: createRawVote(vote)
    })
  }

  async updateVote({
    proposalId,
    vote
  }: {
    proposalId: ProposalId
    vote: Vote
  }) {
    await this.aud.hasPermissions(Permission.WRITE)
    await this.getContract().updateVote({
      proposalId,
      vote: createRawVote(vote)
    })
  }

  async evaluateProposalOutcome({ proposalId }: { proposalId: ProposalId }) {
    await this.aud.hasPermissions(Permission.WRITE)
    await this.getContract().evaluateProposalOutcome(proposalId)
  }

  private async getEventSource() {
    await this.aud.hasPermissions()
    const client = this.getContract()
    const address: string = await client.getAddress()
    if (this.eventSource?.address === address) return this.eventSource

    // Wallet RPCs can cap log ranges. Use the dashboard RPC for event reads.
    const web3 = this.eventSource?.web3 ?? new window.Web3(ETH_PROVIDER_URL)
    const contract = new web3.eth.Contract(client.contractABI, address)
    const events = createGovernanceEvents(
      QUERY_PROPOSAL_START_BLOCK,
      () => web3.eth.getBlockNumber(),
      (event, options) => contract.getPastEvents(event, options)
    )
    this.eventSource = { address, events, web3 }
    return this.eventSource
  }

  private formatVoteLogs(logs: GovernanceLog[]) {
    const votes: RawVoteEvent[] = logs.map(this.getContract().formatVote)
    return votes.map(formatVoteEvent).filter(Boolean) as VoteEvent[]
  }

  getContract() {
    return this.aud.libs.ethContracts.GovernanceClient
  }
}

const proposalOutcomeArr = [
  Outcome.InProgress,
  Outcome.Rejected,
  Outcome.ApprovedExecuted,
  Outcome.QuorumNotMet,
  Outcome.ApprovedExecutionFailed,
  Outcome.Evaluating,
  Outcome.Vetoed,
  Outcome.TargetContractAddressChanged,
  Outcome.TargetContractCodeHashChanged
]

const formatProposal = (proposal: RawProposal): Proposal => {
  const outcome = proposalOutcomeArr[proposal.outcome]
  return {
    ...proposal,
    outcome
  }
}

const formatVote = (rawVote: 0 | 1 | 2): Vote | undefined => {
  if (rawVote === 0) return undefined
  const voteMap = {
    1: Vote.No,
    2: Vote.Yes
  }
  return voteMap[rawVote]
}

const formatVoteEvent = (voteEvent: RawVoteEvent): VoteEvent | undefined => {
  const vote = formatVote(voteEvent.vote)
  if (!vote) return undefined
  return {
    ...voteEvent,
    vote
  }
}

const createRawVote = (vote: Vote): 1 | 2 => {
  const voteMap = {
    [Vote.No]: 1,
    [Vote.Yes]: 2
  } as { [vote: string]: 1 | 2 }
  return voteMap[vote]
}
