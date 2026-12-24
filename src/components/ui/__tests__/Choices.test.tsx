import { fireEvent, render, screen } from '@testing-library/react-native';

import { Checkbox } from '../Checkbox';
import { RadioGroup } from '../RadioGroup';

describe('Checkbox', () => {
  it('reports its state and toggles', async () => {
    const onChange = jest.fn();
    await render(<Checkbox label="I agree" checked={false} onChange={onChange} />);
    const box = screen.getByRole('checkbox', { name: 'I agree' });
    expect(box).not.toBeChecked();
    await fireEvent.press(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('RadioGroup', () => {
  it('marks the chosen option and reports a new choice', async () => {
    const onChange = jest.fn();
    await render(
      <RadioGroup
        label="Relation"
        options={[
          { value: 'mother', label: 'Mother' },
          { value: 'father', label: 'Father' },
        ]}
        value="mother"
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Mother' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Father' }));
    expect(onChange).toHaveBeenCalledWith('father');
  });
});
