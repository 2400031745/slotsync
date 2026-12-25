package com.slotsync.exception;

import org.springframework.http.HttpStatus;

public class ResourceNotFoundException extends SlotSyncException {
    public ResourceNotFoundException(String message) {
        super(HttpStatus.NOT_FOUND, message);
    }
}
