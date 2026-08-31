import { moodDefinitions } from '../db/schema';

describe('Database Schema', () => {
  it('should have a moodDefinitions table defined', () => {
    expect(moodDefinitions).toBeDefined();
  });
});
