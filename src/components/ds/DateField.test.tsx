import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { DateField } from './DateField';

const parts = { day: 'DD', month: 'MM', year: 'YYYY' };

/** A form that holds the date, like the real screens do. */
function Form({ start, seen }: { start: string | null; seen: (v: string | null) => void }) {
  const [value, setValue] = useState(start);
  return (
    <DateField
      label="Arrival"
      value={value}
      parts={parts}
      onChange={(v) => {
        seen(v);
        setValue(v);
      }}
    />
  );
}

describe('DateField', () => {
  it('lets someone clear the day and type 20 (not stuck at 02)', async () => {
    const seen = jest.fn();
    await render(<Form start="2027-01-05" seen={seen} />);
    const day = screen.getByLabelText('Arrival, DD');
    expect(day.props.value).toBe('05');

    await fireEvent.changeText(day, '');
    await fireEvent.changeText(day, '2');
    expect(screen.getByLabelText('Arrival, DD').props.value).toBe('2');
    await fireEvent.changeText(day, '20');

    expect(screen.getByLabelText('Arrival, DD').props.value).toBe('20');
    expect(seen).toHaveBeenLastCalledWith('2027-01-20');
  });

  it('still shows a new date set from outside', async () => {
    const { rerender } = await render(
      <DateField label="Arrival" value="2027-01-05" parts={parts} onChange={jest.fn()} />,
    );
    await rerender(
      <DateField label="Arrival" value="2028-11-30" parts={parts} onChange={jest.fn()} />,
    );
    expect(screen.getByLabelText('Arrival, DD').props.value).toBe('30');
    expect(screen.getByLabelText('Arrival, MM').props.value).toBe('11');
    expect(screen.getByLabelText('Arrival, YYYY').props.value).toBe('2028');
  });
});
