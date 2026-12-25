package com.slotsync.entity;

public enum Role {
    STUDENT,
    FACULTY,
    ADMIN,
    DEV;

    public boolean isStaffOrAbove() {
        return this == ADMIN || this == DEV;
    }

    public boolean isDev() {
        return this == DEV;
    }
}
