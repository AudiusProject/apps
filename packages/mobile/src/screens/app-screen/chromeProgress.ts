// Ignore rubber-banding at both ends when computing direction. Keep negative
// offsets for the top header, which follows the pull-to-refresh gesture.
export const boundedScrollY = (
  y: number,
  content: number,
  viewport: number
) => {
  'worklet'
  return Math.min(y, Math.max(0, content - viewport))
}

export const nextHiddenProgress = (
  hidden: number,
  previousY: number,
  currentY: number,
  rowHeight: number
) => {
  'worklet'
  const distance = Math.max(1, rowHeight)
  if (currentY <= 0) return 0
  // Start collapsing once the title scrolls away. A reversal must also
  // unwind any progress from a release spring, even inside the first row.
  const delta =
    currentY < previousY
      ? currentY - previousY
      : Math.max(0, currentY - Math.max(distance, previousY))
  return Math.min(1, Math.max(0, hidden + delta / distance))
}

export const compactFadeProgress = (y: number, end: number) => {
  'worklet'
  return Math.min(1, Math.max(0, (y - (end - 20)) / 28))
}
