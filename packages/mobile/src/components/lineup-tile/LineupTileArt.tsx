import type { StyleProp, ViewStyle } from 'react-native'

import { TrackFlair, Size } from 'app/components/track-flair'

import { useStyles as useTrackTileStyles } from './styles'
import type { RenderImage } from './types'

type LineupTileArtProps = {
  renderImage: RenderImage
  style?: StyleProp<ViewStyle>
  artworkSize?: number
  trackId: number
}

export const LineupTileArt = (props: LineupTileArtProps) => {
  const { renderImage, style, trackId } = props
  const trackTileStyles = useTrackTileStyles()
  const image = props.artworkSize
    ? { width: props.artworkSize, height: props.artworkSize, borderRadius: 10 }
    : trackTileStyles.image

  return (
    <TrackFlair trackId={trackId} size={Size.SMALL} style={[style, image]}>
      {renderImage({ style: image })}
    </TrackFlair>
  )
}
