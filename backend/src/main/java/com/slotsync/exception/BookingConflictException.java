package com.slotsync.exception;

import org.springframework.http.HttpStatus;

public class BookingConflictException extends SlotSyncException {
    public BookingConflictException(String message, Object conflictPayload) {
        super(HttpStatus.CONFLICT, message, conflictPayload);
    }

    public BookingConflictException(String message) {
        super(HttpStatus.CONFLICT, message);
    }
}
