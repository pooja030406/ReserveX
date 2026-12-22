package org.example.highconcurrencyreservationengine.model;

import jakarta.persistence.Entity;
import lombok.Data;


public enum Status {
    Available,
    Locked,
    Sold
}
