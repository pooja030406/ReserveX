package org.example.highconcurrencyreservationengine.service;

import jakarta.transaction.Transactional;
import org.example.highconcurrencyreservationengine.model.Event;
import org.example.highconcurrencyreservationengine.model.Status;
import org.example.highconcurrencyreservationengine.model.Ticket;
import org.example.highconcurrencyreservationengine.repository.EventRepository;
import org.example.highconcurrencyreservationengine.repository.TicketRepository;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class ReservationService {
    private final TicketRepository ticketRepository;
    private final EventRepository eventRepository;
    private final StringRedisTemplate stringRedisTemplate;

    public ReservationService(
            TicketRepository ticketRepository,
            EventRepository eventRepository,
            StringRedisTemplate stringRedisTemplate
    ) {
        this.ticketRepository = ticketRepository;
        this.eventRepository = eventRepository;
        this.stringRedisTemplate = stringRedisTemplate;
    }

    public static String redisKeyFor(Long eventId) {
        return "event:" + eventId + ":available_tickets";
    }

    @Transactional
    public String reserveTicket(Long eventId, Long customerId) {
        String redisKey = redisKeyFor(eventId);
        try {
            Optional<Ticket> optionalTicket = ticketRepository.findFirstByEventIdAndStatus(eventId, Status.Available);
            if (optionalTicket.isEmpty()) {
                // Reconcile Redis immediately if Postgres has no Available tickets
                stringRedisTemplate.opsForValue().set(redisKey, "0");
                return "404 Not Found: No tickets available for this event.";
            }

            Ticket ticket = optionalTicket.get();
            ticket.setCustomerId(customerId);
            ticket.setStatus(Status.Locked);
            ticket.setLockedAt(LocalDateTime.now());
            ticketRepository.saveAndFlush(ticket);

            // Decrement Redis ONLY after Postgres transaction commits successfully
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    Long after = stringRedisTemplate.opsForValue().decrement(redisKey);
                    if (after != null && after < 0) {
                        syncRedisFromPostgres(eventId);
                    }
                }
            });

            return "200 OK: Ticket reserved successfully!";
        } catch (ObjectOptimisticLockingFailureException e) {
            System.out.println("💥 COLLISION BLOCKED: Another thread tried to steal a locked ticket!");
            return "409 Conflict: Ticket just sold, please try again.";
        }
    }

    @Transactional
    public String confirmCheckout(Long eventId, Long customerId) {
        Optional<Ticket> optionalTicket = ticketRepository.findFirstByEventIdAndCustomerIdAndStatus(
                eventId, customerId, Status.Locked
        );
        if (optionalTicket.isEmpty()) {
            return "404 Not Found: No active locked ticket found for this buyer.";
        }

        Ticket ticket = optionalTicket.get();
        ticket.setStatus(Status.Sold);
        ticketRepository.saveAndFlush(ticket);
        return "200 OK: Ticket purchase confirmed!";
    }

    @Transactional
    public Map<String, Object> createEvent(String name, long totalTickets) {
        Event event = new Event();
        event.setName(name);
        event.setTotalTickets(totalTickets);
        Event saved = eventRepository.saveAndFlush(event);

        List<Ticket> tickets = new ArrayList<>((int) totalTickets);
        for (long i = 0; i < totalTickets; i++) {
            Ticket ticket = new Ticket();
            ticket.setEventId(saved.getId());
            ticket.setStatus(Status.Available);
            tickets.add(ticket);
        }
        ticketRepository.saveAllAndFlush(tickets);

        Long eventId = saved.getId();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                stringRedisTemplate.opsForValue().set(redisKeyFor(eventId), String.valueOf(totalTickets));
            }
        });

        return buildSummary(saved, totalTickets, 0, 0, totalTickets);
    }

    @Transactional
    public Map<String, Object> resetEvent(Long eventId) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));

        List<Ticket> tickets = ticketRepository.findByEventId(eventId);
        for (Ticket ticket : tickets) {
            ticket.setStatus(Status.Available);
            ticket.setCustomerId(null);
            ticket.setLockedAt(null);
        }
        ticketRepository.saveAllAndFlush(tickets);

        long total = tickets.size();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                stringRedisTemplate.opsForValue().set(redisKeyFor(eventId), String.valueOf(total));
            }
        });

        return buildSummary(event, total, 0, 0, total);
    }

    public long syncRedisFromPostgres(Long eventId) {
        long dbAvailable = ticketRepository.countByEventIdAndStatus(eventId, Status.Available);
        stringRedisTemplate.opsForValue().set(redisKeyFor(eventId), String.valueOf(dbAvailable));
        return dbAvailable;
    }

    public List<Map<String, Object>> getEventSummaries() {
        List<Event> events = eventRepository.findAll();
        events.sort((a, b) -> Long.compare(a.getId(), b.getId()));
        List<Map<String, Object>> summaries = new ArrayList<>();

        for (Event event : events) {
            Long id = event.getId();
            long available = ticketRepository.countByEventIdAndStatus(id, Status.Available);
            long locked = ticketRepository.countByEventIdAndStatus(id, Status.Locked);
            long sold = ticketRepository.countByEventIdAndStatus(id, Status.Sold);
            String rawRedis = stringRedisTemplate.opsForValue().get(redisKeyFor(id));
            long redisCount = rawRedis != null ? Long.parseLong(rawRedis) : 0L;
            summaries.add(buildSummary(event, available, locked, sold, redisCount));
        }
        return summaries;
    }

    private Map<String, Object> buildSummary(
            Event event,
            long available,
            long locked,
            long sold,
            long redisCount
    ) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", event.getId());
        map.put("name", event.getName());
        map.put("totalTickets", event.getTotalTickets());
        map.put("availableCount", available);
        map.put("lockedCount", locked);
        map.put("soldCount", sold);
        map.put("redisAvailableCount", redisCount);
        map.put("inSync", available == redisCount);
        return map;
    }
}
