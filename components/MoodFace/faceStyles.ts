export const faceStyles = [
  { id: 'classic', label: 'Classic' },
  { id: 'pixel', label: 'Pixel' },
  { id: 'doodle', label: 'Doodle' },
  { id: 'origami', label: 'Origami' },
  { id: 'bot', label: 'Bot' },
  { id: 'bloom', label: 'Bloom' },
] as const;

export type FaceStyle = (typeof faceStyles)[number]['id'];
