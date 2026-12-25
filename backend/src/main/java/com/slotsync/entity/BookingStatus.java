package com.slotsync.entity;

public enum BookingStatus {
    PENDING_APPROVAL,
    CONFIRMED,
    CHECKED_IN,
    COMPLETED,
    CANCELLED,
    REJECTED,
    NO_SHOW;

    public boolean occupiesCapacity() {
        return this == PENDING_APPROVAL || this == CONFIRMED || this == CHECKED_IN;
    }

    public boolean isCancellable() {
        return this == PENDING_APPROVAL || this == CONFIRMED;
    }
}
