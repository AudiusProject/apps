import { CSSProperties } from 'react'

import { useUser } from '@audius/common/api'
import {
  formatFavoriteMomentOthers,
  formatFavoriteMomentPeople,
  isBigFavoriteMoment,
  type FavoriteMoment
} from '@audius/common/utils'
import { Box, Flex, IconHeart, Text, useTheme } from '@audius/harmony'
import { keyframes } from '@emotion/react'

import { Avatar } from 'components/avatar'

const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

const HEART_RISE = 14
const HEART_OUTLINE = 5
const HEART_REACH = 3
const HEART_MIN_BOTTOM = 30
const SMALL_HEART = { size: 28, gap: 11 }
const BIG_HEART = { size: 36, gap: 14 }

const PILL_HEIGHT = 28
const PILL_AVATAR_SIZE = 24
const PILL_AVATAR_INSET = 14

const heartFade = keyframes`
  0%, 74% { opacity: 1; }
  100% { opacity: 0; }
`

const heartRise = keyframes`
  from { transform: translateY(0); }
  to { transform: translateY(-${HEART_RISE}px); }
`

const heartPop = keyframes`
  0% { transform: scale(0); animation-timing-function: ease-out; }
  53% { transform: scale(1.2); }
  100% { transform: scale(1); }
`

const bigHeartPop = keyframes`
  0% { transform: scale(0); animation-timing-function: ease-out; }
  22% { transform: scale(1.2); }
  42%, 58% { transform: scale(1); }
  79% { transform: scale(1.16); }
  100% { transform: scale(1); }
`

const barJump = keyframes`
  0% { transform: scaleY(1); animation-timing-function: ease-out; }
  50% { transform: scaleY(var(--lift)); animation-timing-function: ease-in; }
  100% { transform: scaleY(1); }
`

const bigBarJump = keyframes`
  0% { transform: scaleY(1); animation-timing-function: ease-out; }
  23% { transform: scaleY(var(--lift)); animation-timing-function: ease-in; }
  46%, 57% { transform: scaleY(1); animation-timing-function: ease-out; }
  78% {
    transform: scaleY(calc(1 + (var(--lift) - 1) * 0.6));
    animation-timing-function: ease-in;
  }
  100% { transform: scaleY(1); }
`

const pillFade = keyframes`
  0% { opacity: 0; }
  5%, 95% { opacity: 1; }
  100% { opacity: 0; }
`

const pillSlide = keyframes`
  from { transform: translateY(6px); }
  to { transform: translateY(0); }
`

type FavoriteHeartProps = {
  moment: FavoriteMoment
  x: number
  bar: number
  barHeights: number[]
}

export const FavoriteHeart = (props: FavoriteHeartProps) => {
  const { moment, x, bar, barHeights } = props
  const isBig = isBigFavoriteMoment(moment)
  const { size, gap } = isBig ? BIG_HEART : SMALL_HEART
  const box = size + HEART_OUTLINE
  const nearby = barHeights.slice(
    Math.max(0, bar - HEART_REACH),
    bar + HEART_REACH + 1
  )
  const bottom = Math.max(HEART_MIN_BOTTOM, ...nearby) + gap - box / 2

  return (
    <Box
      aria-hidden
      css={{
        position: 'absolute',
        left: x - box / 2,
        bottom,
        width: box,
        height: box,
        zIndex: 3,
        pointerEvents: 'none',
        transform: `translateY(-${HEART_RISE}px)`,
        animation: `${heartFade} 1550ms linear both, ${heartRise} 1500ms cubic-bezier(0.33, 1, 0.68, 1) both`,
        [REDUCED_MOTION]: { animation: `${heartFade} 1550ms linear both` }
      }}
    >
      <Flex
        alignItems='center'
        justifyContent='center'
        h='100%'
        w='100%'
        css={{
          position: 'relative',
          animation: isBig
            ? `${bigHeartPop} 720ms ease-in-out both`
            : `${heartPop} 300ms ease-in-out both`,
          [REDUCED_MOTION]: { animation: 'none' }
        }}
      >
        <IconHeart
          color='white'
          width={box}
          height={box}
          css={{ position: 'absolute', inset: 0 }}
        />
        <IconHeart
          color='active'
          width={size}
          height={size}
          css={{ position: 'relative' }}
        />
      </Flex>
    </Box>
  )
}

type FavoriteRippleProps = {
  moment: FavoriteMoment
  bar: number
  barHeights: number[]
  barWidth: number
  barGap: number
  height: number
  fill: string
}

export const FavoriteRipple = (props: FavoriteRippleProps) => {
  const { moment, bar, barHeights, barWidth, barGap, height, fill } = props
  const isBig = isBigFavoriteMoment(moment)
  const spread = isBig ? 5.3 : 3.8
  const reach = Math.ceil(spread * 3)
  const first = Math.max(0, bar - reach)

  return (
    <g
      css={{
        '& rect': {
          transformBox: 'fill-box',
          transformOrigin: 'bottom',
          animation: isBig ? `${bigBarJump} 740ms` : `${barJump} 340ms`
        },
        [REDUCED_MOTION]: { display: 'none' }
      }}
    >
      {barHeights.slice(first, bar + reach + 1).map((barHeight, i) => {
        const index = first + i
        const distance = Math.abs(index - bar)
        const falloff = Math.exp(-(distance ** 2) / (2 * spread ** 2))
        return (
          <rect
            key={index}
            x={index * (barWidth + barGap)}
            y={height - barHeight}
            width={barWidth}
            height={barHeight}
            fill={fill}
            style={
              {
                '--lift': 1 + (isBig ? 0.42 : 0.34) * falloff,
                animationDelay: `${distance * 12}ms`
              } as CSSProperties
            }
          />
        )
      })}
    </g>
  )
}

type FavoritePillProps = {
  moment: FavoriteMoment
  x: number
}

export const FavoritePill = ({ moment, x }: FavoritePillProps) => {
  const { count, followedUserId } = moment
  const { color } = useTheme()
  const { data: name } = useUser(followedUserId, {
    select: (user) => user.name
  })

  if (followedUserId ? !name : count < 2) return null

  const others = formatFavoriteMomentOthers(count)

  return (
    <Flex
      css={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: (PILL_AVATAR_SIZE - PILL_HEIGHT) / 2,
        zIndex: 3,
        pointerEvents: 'none',
        animation: `${pillFade} 4s linear both, ${pillSlide} 180ms ease-out both`,
        [REDUCED_MOTION]: { animation: `${pillFade} 4s linear both` }
      }}
    >
      <Box css={{ flex: `0 1 ${Math.max(0, x - PILL_AVATAR_INSET)}px` }} />
      <Flex
        alignItems='center'
        gap='s'
        h={PILL_HEIGHT}
        pr='m'
        backgroundColor='white'
        border='strong'
        borderRadius='circle'
        css={{
          boxSizing: 'border-box',
          flexShrink: 0,
          maxWidth: '100%',
          paddingLeft: 1,
          pointerEvents: 'auto'
        }}
      >
        {followedUserId ? (
          <Avatar userId={followedUserId} size='small' aria-hidden />
        ) : (
          <Flex
            alignItems='center'
            justifyContent='center'
            h={PILL_AVATAR_SIZE}
            w={PILL_AVATAR_SIZE}
            borderRadius='circle'
            css={{ flexShrink: 0, backgroundColor: color.primary.p300 }}
          >
            <IconHeart color='staticWhite' width={14} height={14} aria-hidden />
          </Flex>
        )}
        <Text variant='body' size='s' ellipses>
          <Text variant='body' size='s' strength='strong' tag='span'>
            {name ?? formatFavoriteMomentPeople(count)}
          </Text>
          {name && others ? ` ${others}` : null}
        </Text>
        {followedUserId ? (
          <IconHeart
            color='active'
            width={16}
            height={16}
            css={{ flexShrink: 0 }}
            aria-hidden
          />
        ) : null}
      </Flex>
    </Flex>
  )
}
