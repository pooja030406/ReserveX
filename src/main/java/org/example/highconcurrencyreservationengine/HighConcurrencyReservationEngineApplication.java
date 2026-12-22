package org.example.highconcurrencyreservationengine;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class HighConcurrencyReservationEngineApplication {

    public static void main(String[] args) {
        SpringApplication.run(HighConcurrencyReservationEngineApplication.class, args);
    }

}
