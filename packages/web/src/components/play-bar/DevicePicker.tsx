import { useRef } from 'react'

import { usePlaybackDevices } from '@audius/common/hooks'
import { IconDesktop, IconButton } from '@audius/harmony'

import styles from './DevicePicker.module.css'

export const DevicePicker = () => {
  const devices = usePlaybackDevices()
  const ref = useRef<HTMLDialogElement>(null)
  if (!devices) return null
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <IconButton
        icon={IconDesktop}
        aria-label={'Playback devices, current ' + devices.current}
        onClick={() => ref.current?.showModal()}
      />
      <dialog
        ref={ref}
        className={styles.dialog}
        aria-label='Playback devices'
        style={{
          maxHeight: '80vh',
          overflowY: 'auto',
          maxWidth: 'min(360px,90vw)',
          padding: 24,
          border: 0,
          borderRadius: 16,
          boxShadow: '0 8px 40px #0004',
          lineHeight: 1.5
        }}
      >
        <strong>Playback devices</strong>
        <p role='status'>{devices.message}</p>
        {devices.options.map((o) => (
          <button
            key={o.id}
            disabled={o.current}
            style={{
              display: 'block',
              width: '100%',
              padding: 12,
              textAlign: 'left'
            }}
            onClick={() => devices.transfer(o.id)}
          >
            {o.current ? 'Current · ' : 'Move to '}
            {o.name}
          </button>
        ))}
        <button style={{ padding: 12 }} onClick={() => ref.current?.close()}>
          Close
        </button>
      </dialog>
    </div>
  )
}
