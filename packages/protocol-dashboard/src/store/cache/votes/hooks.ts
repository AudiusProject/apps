import { useEffect } from 'react'

import { AnyAction } from '@reduxjs/toolkit'
import { useSelector, useDispatch } from 'react-redux'
import { Action } from 'redux'
import { ThunkAction, ThunkDispatch } from 'redux-thunk'

import Audius from 'services/Audius'
import { AppState } from 'store/types'
import { Vote } from 'types'

import { useDispatchBasedOnBlockNumber } from '../protocol/hooks'

import { setVotes, setUserVote } from './slice'

export const getVotes = (
  state: AppState,
  { proposalId }: { proposalId: number }
) => state.cache.votes.votes[proposalId]
export const getVotesFor = (
  state: AppState,
  { proposalId }: { proposalId: number }
) => getVotes(state, { proposalId })?.filter((v) => v.vote === Vote.Yes)
export const getVotesAgainst = (
  state: AppState,
  { proposalId }: { proposalId: number }
) => getVotes(state, { proposalId })?.filter((v) => v.vote === Vote.No)

export const getUserVote = (
  state: AppState,
  { proposalId }: { proposalId: number }
) => state.cache.votes.userVotes[proposalId]

export function fetchVotes(
  proposalId: number
): ThunkAction<Promise<void>, AppState, Audius, Action<string>> {
  return async (dispatch, getState, aud) => {
    const proposal =
      getState().cache.proposals.allProposals[proposalId] ??
      (await aud.Governance.getProposalById(proposalId))
    const { votes, updates } = await aud.Governance.getVotesForProposal(
      proposalId,
      proposal.submissionBlockNumber
    )

    const updatedVotes = new Map(updates.map((vote) => [vote.voter, vote]))
    dispatch(
      setVotes({
        proposalId,
        votes: votes.map((vote) => updatedVotes.get(vote.voter) ?? vote)
      })
    )
  }
}

export function fetchUserVote(
  proposalId: number
): ThunkAction<void, AppState, Audius, Action<string>> {
  return async (dispatch, getState, aud) => {
    const vote = await aud.Governance.getVoteByProposalForOwner(proposalId)
    if (vote) {
      dispatch(setUserVote({ proposalId, vote }))
    }
  }
}

export const useVotes = (proposalId: number) => {
  const votes = useSelector((state) =>
    getVotes(state as AppState, { proposalId })
  )
  const votesFor = useSelector((state) =>
    getVotesFor(state as AppState, { proposalId })
  )
  const votesAgainst = useSelector((state) =>
    getVotesAgainst(state as AppState, { proposalId })
  )
  const dispatch: ThunkDispatch<AppState, Audius, AnyAction> = useDispatch()
  useEffect(() => {
    if (votes === null || votes === undefined) {
      dispatch(fetchVotes(proposalId))
    }
  }, [dispatch, votes, proposalId])

  useDispatchBasedOnBlockNumber([fetchVotes(proposalId)], 5)

  return { votes, votesFor, votesAgainst }
}

export const useUserVote = (proposalId: number) => {
  const userVote = useSelector((state) =>
    getUserVote(state as AppState, { proposalId })
  )
  const dispatch: ThunkDispatch<AppState, Audius, AnyAction> = useDispatch()

  useEffect(() => {
    if (userVote === null || userVote === undefined) {
      dispatch(fetchUserVote(proposalId))
    }
  }, [dispatch, userVote, proposalId])

  return { userVote }
}
