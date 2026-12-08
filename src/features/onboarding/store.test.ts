import { arrivalAnswered, cityAnswered } from './store';

describe('onboarding answers', () => {
  it('needs a landing date from people who are here', () => {
    expect(arrivalAnswered({ landed: 'here', arrivedOn: '2025-03-14', arrivalUnsure: false })).toBe(
      true,
    );
    expect(arrivalAnswered({ landed: 'here', arrivedOn: null, arrivalUnsure: true })).toBe(false);
    expect(arrivalAnswered({ landed: null, arrivedOn: null, arrivalUnsure: false })).toBe(false);
  });

  it('takes a planned date or "Not sure yet" from people who are not here yet', () => {
    expect(
      arrivalAnswered({ landed: 'notYet', arrivedOn: '2027-02-01', arrivalUnsure: false }),
    ).toBe(true);
    expect(arrivalAnswered({ landed: 'notYet', arrivedOn: null, arrivalUnsure: true })).toBe(true);
    expect(arrivalAnswered({ landed: 'notYet', arrivedOn: null, arrivalUnsure: false })).toBe(
      false,
    );
  });

  it('lets only people not here yet skip the city', () => {
    expect(cityAnswered({ landed: 'here', city: 'Perth', cityUnsure: false })).toBe(true);
    expect(cityAnswered({ landed: 'here', city: '', cityUnsure: true })).toBe(false);
    expect(cityAnswered({ landed: 'notYet', city: '', cityUnsure: true })).toBe(true);
    expect(cityAnswered({ landed: 'notYet', city: '  ', cityUnsure: false })).toBe(false);
  });
});
