import { fireEvent, render, screen } from '@testing-library/react-native';

import { PickList } from '@/components/editor';

// parts.tsx reaches the Supabase client through the session; tests never call it.
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));

const options = [
  { value: 'b1', label: '9 State Evening', group: 'Class 9' },
  { value: 'b2', label: '9 CBSE Morning', group: 'Class 9' },
  { value: 'b3', label: '10 CBSE Morning', group: 'Class 10' },
];

function renderList(selected: string[], onChange = jest.fn()) {
  return render(
    <PickList
      label="Batches"
      options={options}
      selected={selected}
      onChange={onChange}
      allLabel="All batches"
      groupLabel={(group) => `All of ${group}`}
    />,
  );
}

describe('PickList', () => {
  it('ticks every batch of a class at once', async () => {
    const onChange = jest.fn();
    await renderList(['b3'], onChange);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'All of Class 9' }));
    expect(onChange).toHaveBeenCalledWith(['b1', 'b2', 'b3']);
  });

  it('shows a class as ticked only when all its batches are', async () => {
    await renderList(['b1']);
    expect(screen.getByRole('checkbox', { name: 'All of Class 9' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: '9 State Evening' })).toBeChecked();
  });

  it('unticks everything with "All batches"', async () => {
    const onChange = jest.fn();
    await renderList(['b1', 'b2', 'b3'], onChange);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'All batches' }));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
