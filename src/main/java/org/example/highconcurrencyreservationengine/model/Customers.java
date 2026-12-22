package org.example.highconcurrencyreservationengine.model;

import jakarta.persistence.Entity;
import lombok.Data;

@Data
@Entity
public class Customers extends BaseClass{
    private String  firstName;
    private String lastName;
    private String email;
    private String password;
}
