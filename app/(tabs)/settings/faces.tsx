import { useRouter } from 'expo-router';
import { MoodFaceShowcase } from '../../../components/MoodFace/MoodFaceShowcase';

/**
 * Browse every built-in mood face (route: /settings/faces).
 *
 * The seeded moods only use 10 of the 27 emotions, so without this screen the
 * rest are only visible one at a time inside the mood editor's picker.
 */
export default function FaceGalleryScreen() {
  const router = useRouter();
  return <MoodFaceShowcase onBack={() => router.back()} />;
}
