import type { ComponentType } from 'react'

import MaskedView from '@react-native-masked-view/masked-view'
import type { SvgProps } from 'react-native-svg'

import { LinearGradient } from '@audius/harmony-native'
import { useThemeColors } from 'app/utils/theme'

type GradientIconProps = SvgProps & {
  icon: ComponentType<SvgProps>
  colors?: string[]
}

export const GradientIcon = (props: GradientIconProps) => {
  const { pageHeaderGradientColor1, pageHeaderGradientColor2 } =
    useThemeColors()
  const {
    icon: Icon,
    colors = [pageHeaderGradientColor1, pageHeaderGradientColor2],
    ...other
  } = props

  return (
    <MaskedView maskElement={<Icon {...other} fill='white' />}>
      <LinearGradient
        colors={colors}
        start={{ x: 1, y: 1 }}
        end={{ x: 0, y: 0 }}
      >
        <Icon {...other} fill='transparent' />
      </LinearGradient>
    </MaskedView>
  )
}
