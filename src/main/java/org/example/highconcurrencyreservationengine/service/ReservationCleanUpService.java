package org.example.highconcurrencyreservationengine.service;

import jakarta.transaction.Transactional;
import lombok.extern.slf4j.Slf4j;
import org.example.highconcurrencyreservationengine.model.Status;
import org.example.highconcurrencyreservationengine.model.Ticket;
import org.example.highconcurrencyreservationengine.repository.TicketRepository;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
public class ReservationCleanUpService {
    private final TicketRepository ticketRepository;
    private final StringRedisTemplate stringRedisTemplate;

    public ReservationCleanUpService(TicketRepository ticketRepository, StringRedisTemplate stringRedisTemplate) {
        this.ticketRepository = ticketRepository;
        this.stringRedisTemplate = stringRedisTemplate;
    }

    @Scheduled(fixedRate = 60000)
    @Transactional
    public void cleanup() {
        cleanupAndCount();
    }

    @Transactional
    public int cleanupAndCount() {
        LocalDateTime fiveMinutesAgo = LocalDateTime.now().minusMinutes(5);
        List<Ticket> abandonedTickets = ticketRepository.findByStatusAndLockedAtBefore(Status.Locked, fiveMinutesAgo);
        if (abandonedTickets.isEmpty()) {
            return 0;
        }

        Map<Long, Integer> releasedByEvent = new HashMap<>();
        for (Ticket ticket : abandonedTickets) {
            ticket.setStatus(Status.Available);
            ticket.setCustomerId(null);
            ticket.setLockedAt(null);
            releasedByEvent.merge(ticket.getEventId(), 1, Integer::sum);
        }

        // Persist and flush Postgres FIRST (source of truth)
        ticketRepository.saveAllAndFlush(abandonedTickets);

        // Sync Redis to exact Postgres available count ONLY after DB transaction commits
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                for (Map.Entry<Long, Integer> entry : releasedByEvent.entrySet()) {
                    Long eventId = entry.getKey();
                    long dbAvailable = ticketRepository.countByEventIdAndStatus(eventId, Status.Available);
                    stringRedisTemplate.opsForValue().set(
                            ReservationService.redisKeyFor(eventId),
                            String.valueOf(dbAvailable)
                    );
                    System.out.println(
                            "Sweeper Action: Released " + entry.getValue()
                                    + " ticket(s) for event " + eventId
                                    + ". Redis synced to exact DB count = " + dbAvailable
                    );
                }
            }
        });

        return abandonedTickets.size();
    }
}
