package org.example.highconcurrencyreservationengine.model;

import jakarta.persistence.*;
import lombok.Data;


@MappedSuperclass
@Data
public abstract class BaseClass {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
}
