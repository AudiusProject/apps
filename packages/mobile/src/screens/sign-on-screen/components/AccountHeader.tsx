import type { Image } from '@audius/common/store'
import {
  getCoverPhotoField,
  getHandleField,
  getIsVerified,
  getNameField,
  getProfileImageField
} from '@audius/web/src/common/store/pages/signon/selectors'
import type { ImageFieldValue } from '@audius/web/src/pages/sign-up-page/components/ImageField'
import { css } from '@emotion/native'
import { isEmpty } from 'lodash'
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import type { ImageSourcePropType } from 'react-native'
import { useSelector } from 'react-redux'

import {
  Avatar,
  Divider,
  Flex,
  CoverPhoto as HarmonyCoverPhoto,
  IconCamera,
  IconImage,
  IconVerified,
  LinearGradient,
  Text,
  useTheme
} from '@audius/harmony-native'

import { useIsDarkSignOn } from './glass/useIsDarkSignOn'

const PLACEHOLDER_LIGHT = '#EDE8FF'
const PLACEHOLDER_DARK = '#5B4BA6'

const messages = {
  selectCoverPhoto: 'Select Cover Photo',
  selectProfilePicture: 'Select Profile Picture'
}

type AccountHeaderProps = {
  onSelectCoverPhoto?: () => void
  onSelectProfilePicture?: () => void
  profilePicture: Image | undefined | null
  coverPhoto: Image | undefined | null
  displayName: string
  handle: string
  isVerified: boolean
}

export const AccountHeader = (props: AccountHeaderProps) => {
  const { width: windowWidth } = useWindowDimensions()
  const {
    onSelectCoverPhoto,
    onSelectProfilePicture,
    profilePicture,
    coverPhoto,
    displayName,
    handle,
    isVerified
  } = props

  const { spacing } = useTheme()

  return (
    <Flex style={{ zIndex: 2 }} w='100%'>
      <CoverPhoto
        onSelectCoverPhoto={onSelectCoverPhoto}
        profilePicture={profilePicture}
        coverPhoto={coverPhoto}
      />
      <Divider />
      <Flex
        direction='row'
        alignItems='flex-start'
        gap='s'
        style={css({
          position: 'absolute',
          left: spacing.unit4,
          top: spacing.unit10,
          width: windowWidth - spacing.unit16
        })}
      >
        <ProfilePicture
          profilePicture={profilePicture}
          onSelectProfilePicture={onSelectProfilePicture}
        />
        <AccountDetails
          displayName={displayName}
          handle={handle}
          isVerified={isVerified}
        />
      </Flex>
    </Flex>
  )
}

export const ReadOnlyAccountHeader = () => {
  const { value: handle } = useSelector(getHandleField)
  const coverPhoto = useSelector(getCoverPhotoField)
  const { value: displayName } = useSelector(getNameField)
  const profileImage = useSelector(getProfileImageField)
  const isVerified = useSelector(getIsVerified)

  return (
    <AccountHeader
      handle={handle}
      coverPhoto={isEmpty(coverPhoto) ? undefined : coverPhoto}
      displayName={displayName}
      profilePicture={isEmpty(profileImage) ? undefined : profileImage}
      isVerified={isVerified}
    />
  )
}

type CoverPhotoProps = {
  onSelectCoverPhoto?: () => void
  profilePicture?: Image | null | undefined
  coverPhoto?: Image | null | undefined
}

const CoverPhoto = (props: CoverPhotoProps) => {
  const { onSelectCoverPhoto, profilePicture, coverPhoto } = props
  const { spacing } = useTheme()

  return (
    <HarmonyCoverPhoto
      profilePicture={profilePicture}
      coverPhoto={coverPhoto}
      topCornerRadius={onSelectCoverPhoto ? 'm' : undefined}
    >
      {isEmpty(coverPhoto) && isEmpty(profilePicture) ? (
        // Until the user picks a photo, show a soft brand gradient instead of
        // an empty slab so the header sits comfortably on the glass card.
        <LinearGradient
          colors={['#7F6AD6', '#A74CFF', '#E35BB5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents='none'
        />
      ) : null}
      {onSelectCoverPhoto ? (
        <Pressable
          hitSlop={{
            bottom: spacing.unit10,
            left: spacing.unit7,
            right: 0,
            top: 0
          }}
          onPress={onSelectCoverPhoto}
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            display: 'flex'
          }}
        >
          <View
            accessibilityRole='button'
            accessibilityLabel={messages.selectCoverPhoto}
            style={[styles.coverButton, { margin: spacing.m }]}
          >
            <IconImage size='m' color='staticWhite' />
          </View>
        </Pressable>
      ) : null}
    </HarmonyCoverPhoto>
  )
}

export const ReadOnlyCoverPhotoBanner = () => {
  const coverPhoto = useSelector(getCoverPhotoField)
  const profileImage = useSelector(getProfileImageField)

  return <CoverPhoto coverPhoto={coverPhoto} profilePicture={profileImage} />
}

type ProfilePictureProps = {
  profilePicture?: ImageFieldValue
  onSelectProfilePicture?: () => void
}

export const ProfilePicture = (props: ProfilePictureProps) => {
  const { profilePicture, onSelectProfilePicture } = props
  const { color } = useTheme()
  const isDark = useIsDarkSignOn()

  return (
    <Pressable
      onPress={onSelectProfilePicture}
      accessibilityRole={onSelectProfilePicture ? 'button' : undefined}
      accessibilityLabel={
        onSelectProfilePicture && !profilePicture
          ? messages.selectProfilePicture
          : undefined
      }
    >
      <Avatar
        accessibilityLabel='Profile Picture'
        size='xl'
        variant='strong'
        source={
          (profilePicture?.file as ImageSourcePropType) ?? { uri: undefined }
        }
      >
        {onSelectProfilePicture && !profilePicture ? (
          // Brand-tinted placeholder instead of a flat gray disc, bright
          // enough to read against the cover gradient in both themes.
          <View
            style={[
              styles.placeholder,
              {
                backgroundColor: isDark ? PLACEHOLDER_DARK : PLACEHOLDER_LIGHT
              }
            ]}
          >
            <IconCamera
              size='2xl'
              fill={isDark ? color.icon.staticWhite : color.primary.primary}
            />
          </View>
        ) : null}
      </Avatar>
    </Pressable>
  )
}

export const ReadOnlyProfilePicture = () => {
  const profileImage = useSelector(getProfileImageField)
  return <ProfilePicture profilePicture={profileImage} />
}

type AccountDetailsProps = {
  displayName?: string
  handle?: string
  isVerified?: boolean
}

const AccountDetails = (props: AccountDetailsProps) => {
  const { displayName, handle, isVerified } = props
  // Always lift the white text off the cover: the default brand gradient is
  // bright enough on its own to wash it out.
  const shadow = 'emphasis'
  return (
    <Flex flex={1}>
      <Text
        variant='heading'
        size='s'
        strength='strong'
        color='staticWhite'
        ellipsizeMode='tail'
        numberOfLines={1}
        style={{ flex: 1, flexShrink: 1 }}
        shadow={shadow}
      >
        {displayName || ' '}
      </Text>
      <Flex h={50}>
        <Text
          variant='title'
          size='m'
          strength='strong'
          color='staticWhite'
          shadow={shadow}
          numberOfLines={1}
        >
          {' '}
          @{handle}{' '}
        </Text>
        {isVerified ? <IconVerified size='s' /> : null}
      </Flex>
    </Flex>
  )
}

const styles = StyleSheet.create({
  placeholder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center'
  },
  coverButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.24)'
  }
})
