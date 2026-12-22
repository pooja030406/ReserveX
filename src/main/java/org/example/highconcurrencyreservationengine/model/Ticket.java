package org.example.highconcurrencyreservationengine.model;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Version;
import jdk.jfr.Timestamp;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@NoArgsConstructor
@AllArgsConstructor
@Data
@Entity
public class Ticket extends BaseClass{
    private Long eventId;
    @Enumerated(EnumType.STRING)
    private Status status;
    private Long customerId;
    @Version
    private Long version;
    private LocalDateTime lockedAt;

}
