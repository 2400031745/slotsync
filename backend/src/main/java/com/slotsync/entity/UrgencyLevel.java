package com.slotsync.entity;

public enum UrgencyLevel {
    LOW(25.0),
    NORMAL(50.0),
    HIGH(80.0),
    CRITICAL(100.0);

    private final double normalizedScore;

    UrgencyLevel(double normalizedScore) {
        this.normalizedScore = normalizedScore;
    }

    public double getNormalizedScore() {
        return normalizedScore;
    }
}
