package com.slotsync;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.TimeZone;

@SpringBootApplication
@EnableScheduling
public class SlotSyncApplication {

    static {
        // Ensure wall-clock campus schedules (TIME/DATE) and Instant timestamps remain consistent across host timezones
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
    }

    public static void main(String[] args) {
        SpringApplication.run(SlotSyncApplication.class, args);
    }
}
