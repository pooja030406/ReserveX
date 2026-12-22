package org.example.highconcurrencyreservationengine.model;

import jakarta.persistence.Entity;
import lombok.Data;

@Data
@Entity
public class Event extends BaseClass{
    private String Name;
    private Long totalTickets;

}
