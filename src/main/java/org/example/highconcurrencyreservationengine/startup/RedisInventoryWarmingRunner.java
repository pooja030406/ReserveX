package org.example.highconcurrencyreservationengine.startup;

import org.example.highconcurrencyreservationengine.model.Event;
import org.example.highconcurrencyreservationengine.model.Status;
import org.example.highconcurrencyreservationengine.repository.EventRepository;
import org.example.highconcurrencyreservationengine.repository.TicketRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class RedisInventoryWarmingRunner implements ApplicationRunner {
    private final TicketRepository ticketRepository;
    private final EventRepository eventRepository;
    private final StringRedisTemplate stringRedisTemplate;
    RedisInventoryWarmingRunner(TicketRepository ticketRepository,EventRepository eventRepository,StringRedisTemplate stringRedisTemplate){
        this.ticketRepository = ticketRepository;
        this.eventRepository = eventRepository;
        this.stringRedisTemplate = stringRedisTemplate;
    }
    @Override
    public void run(ApplicationArguments args) throws Exception {
        System.out.println("Starting Redis Inventory Warming Runner");
        List<Event> events = eventRepository.findAll();
        for (Event event : events) {
            long availableCount = ticketRepository.countByEventIdAndStatus(event.getId(), Status.Available);

            String redisKey = "event:" + event.getId() + ":available_tickets";

            stringRedisTemplate.opsForValue().set(redisKey, String.valueOf(availableCount));

            System.out.println("Cache Warmed: " + redisKey + " = " + availableCount);
        }

        System.out.println("Cache warm-up complete. System is ready for high concurrency.");
    }
}
