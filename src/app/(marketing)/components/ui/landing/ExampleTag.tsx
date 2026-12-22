import { Badge } from '@ui'

/**
 * The tag every landing demo wears (FE-678): the people, prices and dates in it
 * are made up, and this says so in sight, not only to a screen reader. It sits
 * across the top edge of the drawn device, off the screen, so it reads as a
 * label on the picture and not as part of the app.
 *
 * Put it in the box the device is placed in (`position: relative`). It is out
 * of the flow, so nothing moves to make room for it. At 20px tall it stays
 * between the site header and the phone's island on a short desktop window, and
 * inside the 16px gutter over a cropped phone.
 */
export function ExampleTag({
  children,
  deviceTop = '0px',
  rise = 8,
}: {
  children: string
  /** Where the device's top edge is in that box, when it is not the box's own. */
  deviceTop?: string
  /** How many of the tag's 20px stand over that edge; the rest lie on it. */
  rise?: number
}) {
  return (
    <Badge
      position="absolute"
      top={`calc(${deviceTop} - ${rise}px)`}
      left="50%"
      transform="translateX(-50%)"
      zIndex={1}
      py={0}
    >
      {children}
    </Badge>
  )
}
