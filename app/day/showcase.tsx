import { MoodFaceShowcase } from '../../components/MoodFace/MoodFaceShowcase';

/**
 * Dev-only route: /day/showcase
 * Shows all 27 MoodFace emotions at multiple sizes for visual QA.
 * Remove this file before production release.
 */
export default function ShowcaseRoute() {
  return <MoodFaceShowcase />;
}
