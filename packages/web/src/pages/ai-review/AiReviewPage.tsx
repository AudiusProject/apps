import {
  useAiReviewQueue,
  useAiReviewStats,
  useReviewAiTrack
} from '@audius/common/api'
import { Button, Flex, LoadingSpinner, Paper, Text } from '@audius/harmony'
import { HashId } from '@audius/sdk'

import { Header } from 'components/header/desktop/Header'
import { TextLink } from 'components/link'
import { Page } from 'components/page/Page'

const messages = {
  title: 'AI Review',
  description: 'Tracks that listeners flagged as AI-generated.',
  queue: 'Waiting for review',
  empty: 'Nothing to review.',
  notReviewer: 'Only AI reviewers can see this page.',
  by: 'by',
  flags: (counted: number, total: number) =>
    `${counted} counted flag${counted === 1 ? '' : 's'} (${total} total)`,
  secondLook: 'Artist asked for a second look',
  artistMarked: 'Artist marked it AI-generated',
  confirm: 'Confirm AI',
  dismiss: 'Not AI',
  keepLabel: 'Keep Label',
  removeLabel: 'Remove Label',
  weeks: 'Last 12 weeks',
  week: 'Week of',
  weekCounts: (w: {
    flags: number
    queued: number
    confirmed: number
    dismissed: number
  }) =>
    `${w.flags} flags, ${w.queued} queued, ${w.confirmed} confirmed, ${w.dismissed} overturned`
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString()

export const AiReviewPage = () => {
  const { data: queue, isPending, isError } = useAiReviewQueue()
  const { data: weeks } = useAiReviewStats()
  const { mutate: review, isPending: isReviewing } = useReviewAiTrack()

  const renderQueue = () => {
    if (isPending) return <LoadingSpinner css={{ width: 32, height: 32 }} />
    if (isError) return <Text variant='body'>{messages.notReviewer}</Text>
    if (!queue?.length) return <Text variant='body'>{messages.empty}</Text>
    return queue.map((item) => {
      const trackId = HashId.parse(item.track.id)
      return (
        <Paper key={item.track.id} direction='column' gap='s' p='l' w='100%'>
          <Flex gap='xs' alignItems='center' wrap='wrap'>
            <TextLink variant='visible' to={item.track.permalink}>
              {item.track.title}
            </TextLink>
            <Text variant='body' color='subdued'>
              {messages.by} {item.track.user.handle}
            </Text>
          </Flex>
          <Text variant='body' size='s' color='subdued'>
            {messages.flags(item.countedFlagCount, item.flagCount)}
            {item.isSecondLook ? ` · ${messages.secondLook}` : ''}
            {item.artistMarked ? ` · ${messages.artistMarked}` : ''}
          </Text>
          <Flex gap='s'>
            <Button
              size='small'
              variant='primary'
              disabled={isReviewing}
              onClick={() => review({ trackId, decision: 'confirm' })}
            >
              {item.isSecondLook ? messages.keepLabel : messages.confirm}
            </Button>
            <Button
              size='small'
              variant='secondary'
              disabled={isReviewing}
              onClick={() => review({ trackId, decision: 'dismiss' })}
            >
              {item.isSecondLook ? messages.removeLabel : messages.dismiss}
            </Button>
          </Flex>
        </Paper>
      )
    })
  }

  return (
    <Page
      title={messages.title}
      description={messages.description}
      header={<Header primary={messages.title} />}
    >
      <Flex direction='column' gap='xl' p='l'>
        <Flex direction='column' gap='m'>
          <Text variant='title' size='l'>
            {messages.queue}
          </Text>
          {renderQueue()}
        </Flex>
        {weeks?.length ? (
          <Flex direction='column' gap='s'>
            <Text variant='title' size='l'>
              {messages.weeks}
            </Text>
            {weeks.map((w) => (
              <Text key={w.weekStart} variant='body'>
                {messages.week} {formatDate(w.weekStart)}:{' '}
                {messages.weekCounts(w)}
              </Text>
            ))}
          </Flex>
        ) : null}
      </Flex>
    </Page>
  )
}

export default AiReviewPage
