import { render, screen } from '@testing-library/react-native';

import { ReplyCard } from '../studentAnswerParts';

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));

describe('ReplyCard wording (R3L-4)', () => {
  it('names the teacher who set it and waits for the due date', async () => {
    await render(<ReplyCard marks={null} max={10} reply={null} teacher="QA Test Teacher" />);
    expect(screen.getByText('QA Test Teacher will grade this after the due date.')).toBeTruthy();
  });

  it('stops promising "after the due date" once it has passed', async () => {
    await render(
      <ReplyCard marks={null} max={10} reply={null} teacher="QA Test Teacher" duePassed />,
    );
    expect(screen.getByText('QA Test Teacher will grade this soon.')).toBeTruthy();
    expect(screen.queryByText(/after the due date/)).toBeNull();
  });
});
