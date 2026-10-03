import { Asset, getPermissionsAsync, requestPermissionsAsync } from 'expo-media-library';
import { saveToGallery } from '../lib/gallery';

jest.mock('expo-media-library', () => ({
  Asset: { create: jest.fn() },
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(Asset.create).mockResolvedValue({} as Asset);
});

it('requests only write access when saving and never asks for media reading', async () => {
  jest.mocked(getPermissionsAsync).mockResolvedValue({ granted: false, canAskAgain: true } as any);
  jest.mocked(requestPermissionsAsync).mockResolvedValue({ granted: true } as any);
  expect(await saveToGallery('file:///demo.png')).toEqual({ status: 'saved' });
  expect(getPermissionsAsync).toHaveBeenCalledWith(true, []);
  expect(requestPermissionsAsync).toHaveBeenCalledWith(true, []);
  expect(Asset.create).toHaveBeenCalledWith('file:///demo.png');
});

it('does not write or ask again after a permanent refusal', async () => {
  jest.mocked(getPermissionsAsync).mockResolvedValue({ granted: false, canAskAgain: false } as any);
  expect(await saveToGallery('file:///demo.png')).toEqual({ status: 'denied' });
  expect(requestPermissionsAsync).not.toHaveBeenCalled();
  expect(Asset.create).not.toHaveBeenCalled();
});
