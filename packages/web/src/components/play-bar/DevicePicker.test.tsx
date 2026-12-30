import { fireEvent } from '@testing-library/react'
import { it, vi, expect } from 'vitest'

import { render, screen } from 'test/test-utils'

import { DevicePicker } from './DevicePicker'

const transfer = vi.hoisted(() => vi.fn())
vi.mock('@audius/common/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@audius/common/hooks')>()),
  usePlaybackDevices: () => ({
    message: 'Tap Play on the other device',
    current: 'Phone',
    options: [
      { name: 'Phone', id: 'a', current: true },
      { name: 'This device', id: 'b', current: false }
    ],
    transfer
  })
}))

it('labels the current player and requires a deliberate destination click', () => {
  render(<DevicePicker />)
  const dialog = document.querySelector('dialog')!
  dialog.showModal = () => {
    dialog.open = true
  }
  fireEvent.click(
    screen.getByRole('button', { name: 'Playback devices, current Phone' })
  )
  expect(screen.getByRole('button', { name: 'Current · Phone' })).toBeDisabled()
  expect(transfer).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Move to This device' }))
  expect(transfer).toHaveBeenCalledWith('b')
})
