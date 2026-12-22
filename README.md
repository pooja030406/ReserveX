
# ⚡ Flash Sale War Room
### Real-Time High-Concurrency Reservation & Monitoring Platform

A full-stack high-concurrency reservation system designed to simulate real-world flash sales and high-demand ticket booking scenarios.

Flash Sale War Room combines a Spring Boot REST API, PostgreSQL transactional consistency, Redis caching, and an interactive frontend dashboard to handle massive booking requests while preventing duplicate reservations.

---

# Overview

Flash Sale War Room provides an end-to-end reservation experience with real-time inventory monitoring and concurrent buyer simulation.

The platform consists of:

- **Interactive Frontend Dashboard** for monitoring events, ticket inventory, and reservation activity.
- **Spring Boot REST API** for handling reservation requests and business logic.
- **PostgreSQL** as the primary source of truth for ticket inventory.
- **Redis** as an in-memory caching layer for fast availability lookups.
- **Background Cleanup Scheduler** for automatically reclaiming expired reservations.
- **Concurrency Simulator** for generating hundreds of simultaneous booking requests.

---

# 🖥️ Application Preview

Flash Sale War Room provides an interactive dashboard for monitoring ticket inventory, managing reservations, and analyzing system performance under concurrent traffic.

## Main Dashboard

The operations dashboard displays event-wise ticket availability, total capacity, locked reservations, sold tickets, and Redis synchronization status.
![Main Dashboard](./screenshots/dashboard.png)


## Buyer View & Stress-Test Console

The buyer interface provides a live reservation experience, while the stress-testing console simulates hundreds of concurrent buyers and visualizes system responses.

![Stress Test Console](./screenshots/stress-test.png)

# Application Features

## 1. Operations Dashboard

A centralized monitoring interface that provides visibility into the complete reservation system.

- Displays total ticket capacity across events.
- Tracks available, locked, and sold tickets.
- Shows event-wise inventory statistics.
- Monitors PostgreSQL and Redis inventory counts.
- Displays Redis synchronization status.
- Provides manual Sync and Reset operations.

---

## 2. Buyer Reservation Interface

A dedicated buyer-facing interface for the ticket reservation experience.

- Displays available events and ticket inventory.
- Shows real-time availability information.
- Provides reservation status visibility.
- Uses Redis-powered availability reads.
- Integrates with the backend reservation API.

---

## 3. Concurrent Burst Generator

A browser-based stress-testing interface that simulates multiple buyers competing for limited tickets.

Features:

- Configurable concurrent buyer count.
- Parallel reservation requests.
- Simultaneous HTTP POST requests.
- Live request progress tracking.
- Automatic response classification.
- Total execution time monitoring.

The simulator helps evaluate system behavior under sudden traffic spikes.

---

## 4. Stress-Test & Telemetry Console

Provides visual analytics of the system's behavior during load testing.

Tracks:

- `200 OK` – Successful ticket locks.
- `409 CONFLICT` – Concurrent transaction conflicts.
- `404 NOT FOUND` – Unavailable or sold-out tickets.
- Total requests processed.
- Request completion progress.
- Error statistics and execution time.

---

# Architecture & Engineering

## Phase 1 — Database-Level Concurrency Control

PostgreSQL acts as the ultimate source of truth.

- Uses Spring Data JPA and Hibernate.
- Implements optimistic locking through JPA `@Version`.
- Prevents stale transactions from overwriting newer updates.
- Protects ticket inventory from duplicate reservations.

```java
@Version
private Long version;
```

---

## Phase 2 — Reservation Lifecycle

Each ticket follows a controlled reservation lifecycle:

`AVAILABLE` → `LOCKED` → `SOLD`

Reservation workflow:

1. Buyer sends a reservation request.
2. Backend validates ticket availability.
3. Ticket status changes from `AVAILABLE` to `LOCKED`.
4. The database version is checked during transaction commit.
5. Successful reservations update Redis inventory.
6. Conflicting or unavailable requests receive appropriate HTTP responses.

---

## Phase 3 — Automatic Reservation Cleanup

A scheduled background process automatically reclaims abandoned reservations.

Each reservation stores a `lockedAt` timestamp.

A scheduled task executes every 60 seconds:

```java
@Scheduled(fixedRate = 60000)
public void cleanupExpiredReservations() {
    // Reclaim expired reservations
}
```

Reservations locked for more than 5 minutes are automatically:

- Reset to `AVAILABLE`.
- Disassociated from the previous user.
- Restored to available inventory.
- Reflected in the Redis cache.

---

## Phase 4 — Redis Caching & Synchronization

Redis provides fast access to ticket availability information.

Example Redis key:

```text
event:{id}:available_tickets
```

Cache management:

- Application startup → Loads inventory from PostgreSQL.
- Reservation success → Decrements Redis availability.
- Reservation expiration → Increments Redis availability.
- Manual synchronization → Reconciles Redis with database inventory.

PostgreSQL remains the source of truth, while Redis handles fast availability reads.

---

## Phase 5 — Concurrent Load Testing

The standalone `FlashSaleSimulator` uses Java concurrency utilities to generate simultaneous reservation traffic.

Technologies:

- ExecutorService
- CountDownLatch
- Java HttpClient

The frontend also provides a browser-native Promise-based simulator using parallel HTTP requests.

### Sample Stress Test Results

| Metric | Result |
|---|---:|
| Concurrent Requests | 500 |
| Total Tickets | 50 |
| Successful Reservations | 50 |
| Rejected Requests | 450 |
| Double Bookings | 0 |

The system successfully demonstrates inventory protection under concurrent booking attempts.

---

# Tech Stack

### Frontend
- React
- TypeScript
- Vite
- HTML5
- CSS3

### Backend
- Java 17+
- Spring Boot
- Spring Web
- Spring Data JPA
- Spring Data Redis
- Hibernate
- Lombok
- Jakarta Persistence

### Database & Caching
- PostgreSQL
- Redis

### Concurrency & Testing
- Java ExecutorService
- CountDownLatch
- Java HttpClient
- JavaScript Promise.all
- Concurrent HTTP Requests

### Tools & Infrastructure
- Docker
- IntelliJ IDEA
- Git
- GitHub
- npm

---

# Getting Started

## Prerequisites

- Java 17+
- Node.js and npm
- Docker Desktop
- PostgreSQL
- Redis
- IntelliJ IDEA

---

## 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd High-Concurrency-Reservation-Engine
```

---

## 2. Start PostgreSQL

```bash
docker run --name reservation-postgres \
-e POSTGRES_PASSWORD=postgres \
-p 5432:5432 \
-d postgres
```

---

## 3. Start Redis

```bash
docker run --name reservation-redis \
-p 6379:6379 \
-d redis
```

---

## 4. Create Database

```sql
CREATE DATABASE reservation_engine;
```

---

## 5. Configure application.properties

```properties
spring.datasource.url=jdbc:postgresql://localhost:5432/reservation_engine
spring.datasource.username=postgres
spring.datasource.password=postgres

spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=true

spring.data.redis.host=localhost
spring.data.redis.port=6379
```

---

## 6. Run the Backend

Open the backend project in IntelliJ IDEA and run the Spring Boot application.

Backend API:

```text
http://localhost:8080
```

---

## 7. Run the Frontend

Open a terminal inside the frontend directory:

```bash
cd frontend
npm install
npm run dev
```

Frontend Dashboard:

```text
http://localhost:3000
```

---

# Future Improvements

- Kafka-based asynchronous event processing.
- Distributed Redis locking.
- API rate limiting.
- Prometheus and Grafana monitoring.
- Horizontal application scaling.
- WebSocket-based live inventory updates.
- Authentication and user reservation history.
- Complete Docker Compose deployment.

---

# Key Engineering Concepts Demonstrated

- High-concurrency transaction processing.
- Optimistic locking and race-condition prevention.
- Double-booking prevention.
- Redis caching and inventory synchronization.
- Background scheduling and automatic cleanup.
- Parallel HTTP request execution.
- REST API development.
- Full-stack application architecture.
- Real-time monitoring and telemetry.

---

# Author

**Pooja Singh**

B.Tech – Computer Science & Engineering  
IIIT Bhagalpur

GitHub: https://github.com/pooja030406

---

Built with ❤️ using Java, Spring Boot, React, PostgreSQL, and Redis.
