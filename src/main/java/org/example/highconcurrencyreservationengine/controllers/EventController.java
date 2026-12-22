package org.example.highconcurrencyreservationengine.controllers;

import org.example.highconcurrencyreservationengine.service.ReservationCleanUpService;
import org.example.highconcurrencyreservationengine.service.ReservationService;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/events")
public class EventController {
    private final StringRedisTemplate stringRedisTemplate;
    private final ReservationService reservationService;
    private final ReservationCleanUpService cleanupService;

    public EventController(
            StringRedisTemplate stringRedisTemplate,
            ReservationService reservationService,
            ReservationCleanUpService cleanupService
    ) {
        this.stringRedisTemplate = stringRedisTemplate;
        this.reservationService = reservationService;
        this.cleanupService = cleanupService;
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> listEvents() {
        return ResponseEntity.ok(reservationService.getEventSummaries());
    }

    @PostMapping
    public ResponseEntity<?> createEvent(@RequestBody Map<String, Object> payload) {
        Object rawName = payload.get("name");
        Object rawTotal = payload.get("totalTickets");

        if (rawName == null || rawName.toString().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Event name is required"));
        }

        long totalTickets;
        try {
            totalTickets = Long.parseLong(String.valueOf(rawTotal));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", "totalTickets must be a valid number"));
        }

        if (totalTickets < 1 || totalTickets > 5000) {
            return ResponseEntity.badRequest().body(Map.of("error", "totalTickets must be between 1 and 5000"));
        }

        Map<String, Object> created = reservationService.createEvent(rawName.toString().trim(), totalTickets);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/{id}/tickets/count")
    public ResponseEntity<String> getAvailableTicketCount(@PathVariable Long id) {
        String redisKey = ReservationService.redisKeyFor(id);
        String count = stringRedisTemplate.opsForValue().get(redisKey);

        if (count == null) {
            return ResponseEntity.notFound().build();
        }

        // Guard against any negative legacy drift
        long parsed = Long.parseLong(count);
        if (parsed < 0) {
            parsed = reservationService.syncRedisFromPostgres(id);
        }

        return ResponseEntity.ok("Tickets available: " + parsed);
    }

    @PostMapping("/{eventId}/reserve")
    public ResponseEntity<String> reserveTicket(@PathVariable Long eventId, @RequestBody Map<String, Long> payload) {
        Long userId = payload.get("userId");

        try {
            String result = reservationService.reserveTicket(eventId, userId);

            if (result.contains("404")) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(result);
            }
            if (result.contains("409")) {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(result);
            }

            return ResponseEntity.ok(result);
        } catch (ObjectOptimisticLockingFailureException e) {
            System.out.println("💥 COLLISION BLOCKED: Another thread tried to steal a locked ticket!");
            return ResponseEntity.status(HttpStatus.CONFLICT).body("409 Conflict: Ticket just sold, please try again");
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Server Error: " + e.getMessage());
        }
    }

    @PostMapping("/{eventId}/confirm")
    public ResponseEntity<String> confirmCheckout(@PathVariable Long eventId, @RequestBody Map<String, Long> payload) {
        Long userId = payload.get("userId");
        String result = reservationService.confirmCheckout(eventId, userId);
        if (result.contains("404")) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(result);
        }
        return ResponseEntity.ok(result);
    }

    @PostMapping("/{eventId}/sync")
    public ResponseEntity<Map<String, Object>> syncEventRedis(@PathVariable Long eventId) {
        long count = reservationService.syncRedisFromPostgres(eventId);
        return ResponseEntity.ok(Map.of("eventId", eventId, "redisAvailableCount", count));
    }

    @PostMapping("/{eventId}/reset")
    public ResponseEntity<?> resetEvent(@PathVariable Long eventId) {
        try {
            return ResponseEntity.ok(reservationService.resetEvent(eventId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/cleanup")
    public ResponseEntity<Map<String, Object>> triggerCleanup() {
        int released = cleanupService.cleanupAndCount();
        return ResponseEntity.ok(Map.of("releasedCount", released));
    }
}
