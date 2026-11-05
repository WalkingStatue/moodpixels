import { afterEntrySave } from '../lib/onboardingNavigation';

it('opens a dedicated onboarding reminder step after saving the first entry', () => {
  expect(afterEntrySave('1')).toBe('/onboarding-reminder');
});
