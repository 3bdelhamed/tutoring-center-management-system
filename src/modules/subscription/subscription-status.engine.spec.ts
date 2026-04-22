import { calculateStatus, canEnter } from './subscription-status.engine';
import { SubscriptionStatus } from './entities/subscription.entity';

describe('SubscriptionStatusEngine', () => {
  const baseSubscription = {
    status: SubscriptionStatus.NOT_STARTED,
    paidAmount: 0,
    requiredAmount: 500,
    graceDeadline: '2025-04-10',
  };

  describe('calculateStatus', () => {
    it('should return CANCELLED if subscription is cancelled', () => {
      const result = calculateStatus(
        { ...baseSubscription, status: SubscriptionStatus.CANCELLED },
        '2025-04-05',
      );
      expect(result).toBe(SubscriptionStatus.CANCELLED);
    });

    it('should return ACTIVE if paid >= required', () => {
      const result = calculateStatus(
        { ...baseSubscription, paidAmount: 500 },
        '2025-04-05',
      );
      expect(result).toBe(SubscriptionStatus.ACTIVE);
    });

    it('should return NOT_STARTED if no attendance, no payment', () => {
      const result = calculateStatus(baseSubscription, '2025-04-05', {
        hasAttendance: false,
      });
      expect(result).toBe(SubscriptionStatus.NOT_STARTED);
    });

    it('should return GRACE if has attendance, within grace, no payment', () => {
      const result = calculateStatus(baseSubscription, '2025-04-05', {
        hasAttendance: true,
      });
      expect(result).toBe(SubscriptionStatus.GRACE);
    });

    it('should return PARTIAL if payment > 0 but < required, within grace', () => {
      const result = calculateStatus(
        { ...baseSubscription, paidAmount: 200 },
        '2025-04-05',
        { hasAttendance: true },
      );
      expect(result).toBe(SubscriptionStatus.PARTIAL);
    });

    it('should return PARTIAL (but blocked for entry) if grace expired and partial payment', () => {
      const result = calculateStatus(
        { ...baseSubscription, paidAmount: 200 },
        '2025-04-15', // After grace deadline of 10th
        { hasAttendance: true },
      );
      expect(result).toBe(SubscriptionStatus.PARTIAL);
    });

    it('should return BLOCKED if grace expired and unpaid', () => {
      const result = calculateStatus(baseSubscription, '2025-04-15', {
        hasAttendance: true,
      });
      expect(result).toBe(SubscriptionStatus.BLOCKED);
    });
  });

  describe('canEnter', () => {
    it('should allow entry for ACTIVE status', () => {
      expect(
        canEnter({ ...baseSubscription, paidAmount: 500 }, '2025-04-05'),
      ).toBe(true);
    });

    it('should allow entry for GRACE status (within grace period)', () => {
      expect(canEnter(baseSubscription, '2025-04-05')).toBe(true);
    });

    it('should allow entry for PARTIAL within grace period', () => {
      expect(
        canEnter({ ...baseSubscription, paidAmount: 200 }, '2025-04-05'),
      ).toBe(true);
    });

    it('should DENY entry for BLOCKED status', () => {
      expect(canEnter(baseSubscription, '2025-04-15')).toBe(false);
    });

    it('should DENY entry for PARTIAL after grace period', () => {
      expect(
        canEnter({ ...baseSubscription, paidAmount: 200 }, '2025-04-15'),
      ).toBe(false);
    });
  });
});
