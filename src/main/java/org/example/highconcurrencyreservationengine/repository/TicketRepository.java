package org.example.highconcurrencyreservationengine.repository;

import org.example.highconcurrencyreservationengine.model.Status;
import org.example.highconcurrencyreservationengine.model.Ticket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface TicketRepository extends JpaRepository<Ticket, Long> {
    Optional<Ticket> findFirstByEventIdAndStatus(Long eventId, Status status);

    Optional<Ticket> findFirstByEventIdAndCustomerIdAndStatus(Long eventId, Long customerId, Status status);

    List<Ticket> findByEventId(Long eventId);

    List<Ticket> findByStatusAndLockedAtBefore(Status status, LocalDateTime cutoffTime);

    long countByEventIdAndStatus(Long eventId, Status status);
}
