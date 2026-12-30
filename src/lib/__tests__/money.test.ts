import { formatRupees } from '../money';

describe('formatRupees', () => {
  it('shows whole rupees without decimals', () => {
    expect(formatRupees(150000)).toBe('₹1,500');
    expect(formatRupees(12500000)).toBe('₹1,25,000');
    expect(formatRupees(0)).toBe('₹0');
  });

  it('always shows two decimals when there are paise', () => {
    expect(formatRupees(150050)).toBe('₹1,500.50');
    expect(formatRupees(150005)).toBe('₹1,500.05');
    expect(formatRupees(60099)).toBe('₹600.99');
  });
});
