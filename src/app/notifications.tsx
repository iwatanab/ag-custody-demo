/**
 * Notifications live on Home now (docs/PRINCIPLES.md, 12): what waits for
 * your answer at the top, and what was written about your work on each piece
 * of it. Old links to this page land there.
 */
import {Redirect} from 'expo-router'

export default function NotificationsRoute() {
  return <Redirect href="/" />
}
