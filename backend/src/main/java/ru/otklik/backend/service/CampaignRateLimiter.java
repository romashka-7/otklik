package ru.otklik.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.types.Expiration;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.TimeUnit;

@Component
@ConditionalOnProperty(name = "otklik.campaign.redis-limit-enabled", havingValue = "true")
public class CampaignRateLimiter {
    private final StringRedisTemplate redis;
    private final String key;
    private final Expiration expiration;
    private final long retryDelayMs;

    public CampaignRateLimiter(StringRedisTemplate redis,
                               @Value("${otklik.campaign.rabbit-enabled:false}") boolean rabbitEnabled,
                               @Value("${otklik.campaign.redis-rate-key:otklik:campaign:smtp-rate}") String key,
                               @Value("${otklik.campaign.emails-per-minute:60}") int emailsPerMinute) {
        if (!rabbitEnabled) {
            throw new IllegalArgumentException("Campaign Redis rate limit requires RabbitMQ");
        }
        if (emailsPerMinute < 1 || emailsPerMinute > 60_000 || key.isBlank()) {
            throw new IllegalArgumentException("Set a Redis rate key and emails-per-minute in [1, 60000]");
        }

        long intervalMs = Math.ceilDiv(60_000L, emailsPerMinute);
        this.redis = redis;
        this.key = key;
        this.expiration = Expiration.milliseconds(intervalMs);
        this.retryDelayMs = Math.min(intervalMs, 200);
    }

    public void awaitPermit() {
        long deadline = System.nanoTime() + Duration.ofSeconds(5).toNanos();
        try {
            do {
                if (Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(key, "1", expiration))) {
                    return;
                }
                TimeUnit.MILLISECONDS.sleep(retryDelayMs);
            } while (System.nanoTime() < deadline);
        } catch (DataAccessException failure) {
            throw new Unavailable(failure);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new Unavailable(interrupted);
        }
        throw new Unavailable(null);
    }

    public static class Unavailable extends RuntimeException {
        private Unavailable(Throwable cause) {
            super("Campaign SMTP rate permit unavailable", cause);
        }
    }
}
