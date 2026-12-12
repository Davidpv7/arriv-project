import { centreSquare } from './photo';

jest.mock('expo-image-manipulator', () => ({ ImageManipulator: {}, SaveFormat: {} }));
jest.mock('expo-image-picker', () => ({}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

describe('profile photo crop', () => {
  it('takes the centred square of a wide photo', () => {
    expect(centreSquare(1200, 800)).toEqual({ originX: 200, originY: 0, width: 800, height: 800 });
  });

  it('takes the centred square of a tall photo', () => {
    expect(centreSquare(600, 1000)).toEqual({ originX: 0, originY: 200, width: 600, height: 600 });
  });
});
