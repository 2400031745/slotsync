package com.slotsync.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

@Configuration
public class TimeConfig {

    public static final ZoneId CAMPUS_ZONE = ZoneId.of("Asia/Kolkata");

    /**
     * Business wall-clock timezone for KL University (IST, Asia/Kolkata).
     * JVM and database remain strictly in UTC while slot checks, reminders,
     * no-show transitions, and analytics evaluate "now"/"today" in IST.
     */
    @Bean
    public Clock campusClock() {
        return Clock.system(CAMPUS_ZONE);
    }
}
