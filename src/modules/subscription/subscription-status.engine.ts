import { SubscriptionStatus } from './entities/subscription.entity';

interface SubscriptionData {
    status: SubscriptionStatus;
    paidAmount: number;
    requiredAmount: number;
    graceDeadline: string;
}

interface AttendanceCheck {
    hasAttendance: boolean;
}

export function calculateStatus(
    subscription: SubscriptionData,
    today: string,
    attendanceCheck?: AttendanceCheck,
): SubscriptionStatus {
    if (subscription.status === SubscriptionStatus.CANCELLED) {
        return SubscriptionStatus.CANCELLED;
    }

    if (subscription.paidAmount >= subscription.requiredAmount) {
        return SubscriptionStatus.ACTIVE;
    }

    const hasAttendance = attendanceCheck?.hasAttendance ?? false;

    if (!hasAttendance && subscription.paidAmount === 0) {
        return SubscriptionStatus.NOT_STARTED;
    }

    const todayDate = new Date(today);
    todayDate.setHours(0, 0, 0, 0);
    const graceDeadlineDate = new Date(subscription.graceDeadline);
    graceDeadlineDate.setHours(0, 0, 0, 0);

    if (todayDate <= graceDeadlineDate) {
        if (subscription.paidAmount > 0) {
            return SubscriptionStatus.PARTIAL;
        } else {
            return SubscriptionStatus.GRACE;
        }
    }

    // today > graceDeadline
    if (subscription.paidAmount > 0 && subscription.paidAmount < subscription.requiredAmount) {
        return SubscriptionStatus.PARTIAL; // but BLOCKED for entry — see canEnter
    }

    return SubscriptionStatus.BLOCKED;
}

export function canEnter(
    subscription: SubscriptionData,
    today: string,
): boolean {
    const status = calculateStatus(subscription, today);

    if (status === SubscriptionStatus.ACTIVE) return true;
    if (status === SubscriptionStatus.GRACE) return true;

    const todayDate = new Date(today);
    todayDate.setHours(0, 0, 0, 0);
    const graceDeadlineDate = new Date(subscription.graceDeadline);
    graceDeadlineDate.setHours(0, 0, 0, 0);

    // PARTIAL or NOT_STARTED within grace period
    if (status === SubscriptionStatus.PARTIAL && todayDate <= graceDeadlineDate) {
        return true;
    }
    if (status === SubscriptionStatus.NOT_STARTED && todayDate <= graceDeadlineDate) {
        return true;
    }

    return false; // BLOCKED, PARTIAL after grace
}

export function getRemainingAmount(subscription: SubscriptionData): number {
    return Math.max(0, subscription.requiredAmount - subscription.paidAmount);
}