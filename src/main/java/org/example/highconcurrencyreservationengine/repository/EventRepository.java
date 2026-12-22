package org.example.highconcurrencyreservationengine.repository;

import jakarta.transaction.Status;
import org.example.highconcurrencyreservationengine.model.Event;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EventRepository extends JpaRepository<Event, Long> {
}
