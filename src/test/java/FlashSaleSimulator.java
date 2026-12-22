import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public class FlashSaleSimulator {

    public static void main(String[] args) throws InterruptedException {
        int totalRequests = 500;

        // Create a thread pool with 500 threads
        ExecutorService executor = Executors.newFixedThreadPool(totalRequests);

        // The "starting gun" - forces all threads to wait until we release them
        CountDownLatch startingGun = new CountDownLatch(1);

        // Tracks when all 500 threads have finished their work
        CountDownLatch completionLatch = new CountDownLatch(totalRequests);

        // Thread-safe counters for our final math verification
        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger conflictCount = new AtomicInteger(0);

        HttpClient client = HttpClient.newHttpClient();

        System.out.println("Preparing " + totalRequests + " concurrent threads...");

        for (int i = 0; i < totalRequests; i++) {
            final int userId = i; // Simulate 500 unique users

            executor.submit(() -> {
                try {
                    // 1. All threads pause here and wait for the countdown
                    startingGun.await();

                    // 2. Build the POST request (Update the URI and JSON to match your exact endpoint)
                    HttpRequest request = HttpRequest.newBuilder()
                            .uri(URI.create("http://localhost:8080/api/events/1/reserve"))
                            .header("Content-Type", "application/json")
                            .POST(HttpRequest.BodyPublishers.ofString("{\"userId\": " + userId + "}"))
                            .build();

                    // 3. Fire the request
                    HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());

                    // 4. Tally the results
                    if (response.statusCode() == 200) {
                        successCount.incrementAndGet();
                    } else if (response.statusCode() == 409) {
                        conflictCount.incrementAndGet();
                    }

                } catch (Exception e) {
                    System.err.println("Request failed: " + e.getMessage());
                } finally {
                    // Mark this thread as completely finished
                    completionLatch.countDown();
                }
            });
        }

        // --- THE FLASH SALE BEGINS ---
        System.out.println("Firing all " + totalRequests + " requests simultaneously!");
        startingGun.countDown(); // Releases the latch, all threads hit the server at once

        // Wait for all 500 requests to finish processing
        completionLatch.await();
        executor.shutdown();

        // --- VERIFY THE MATH ---
        System.out.println("--- Simulation Complete ---");
        System.out.println("Successful Reservations (200 OK): " + successCount.get());
        System.out.println("Rejected Reservations (409 Conflict): " + conflictCount.get());
    }
}