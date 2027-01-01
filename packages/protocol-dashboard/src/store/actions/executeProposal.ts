import { useState, useCallback, useEffect } from 'react'

import { AnyAction } from '@reduxjs/toolkit'
import { useDispatch } from 'react-redux'
import { Action } from 'redux'
import { ThunkAction, ThunkDispatch } from 'redux-thunk'

import Audius from 'services/Audius'
import { fetchProposal } from 'store/cache/proposals/hooks'
import { AppState } from 'store/types'
import { Status } from 'types'

function executeAudiusProposal(
  proposalId: number,
  setStatus: (status: Status) => void,
  setError: (msg: string) => void
): ThunkAction<void, AppState, Audius, Action<string>> {
  return async (dispatch, getState, aud) => {
    setStatus(Status.Loading)
    try {
      await aud.Governance.evaluateProposalOutcome({ proposalId })
    } catch (err) {
      setStatus(Status.Failure)
      setError(err.message)
      return
    }

    setStatus(Status.Success)
    dispatch(fetchProposal(proposalId)).catch((error) =>
      console.error('Unable to refresh the executed proposal', error)
    )
  }
}

export const useExecuteProposal = (shouldReset?: boolean) => {
  const [status, setStatus] = useState<undefined | Status>()
  const [error, setError] = useState<string>('')
  const dispatch: ThunkDispatch<AppState, Audius, AnyAction> = useDispatch()

  useEffect(() => {
    if (shouldReset) {
      setStatus(undefined)
      setError('')
    }
  }, [shouldReset, setStatus, setError])

  const executeProposal = useCallback(
    (proposalId: number) => {
      dispatch(executeAudiusProposal(proposalId, setStatus, setError))
    },
    [dispatch, setStatus, setError]
  )

  return { status, error, executeProposal }
}
