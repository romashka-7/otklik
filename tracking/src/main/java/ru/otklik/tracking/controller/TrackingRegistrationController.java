package ru.otklik.tracking.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ru.otklik.tracking.repository.TrackingOpenCodeRepository;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/integration/v1/tracking")
public class TrackingRegistrationController {

    private static final Pattern CODE_PATTERN =
            Pattern.compile("[A-Za-z0-9_-]{22,128}");

    private final TrackingOpenCodeRepository repository;
    private final byte[] expectedAuthorization;

    public TrackingRegistrationController(TrackingOpenCodeRepository repository,
            @Value("${otklik.tracking.service-token}") String serviceToken) {
        if (serviceToken.isBlank()) {
            throw new IllegalArgumentException("TRACKING_SERVICE_TOKEN пуст");
        }

        this.repository = repository;
        this.expectedAuthorization = ("Bearer " + serviceToken).getBytes(StandardCharsets.UTF_8);
    }

    @PutMapping("/{code}")
    public ResponseEntity<?> register(
            @PathVariable("code") String code,

            @RequestHeader(name = HttpHeaders.AUTHORIZATION, required = false)
            String authorization,
            @RequestBody RegistrationRequest request
    ) {
        if (!authorized(authorization)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(new ApiError(
                            "UNAUTHORIZED",
                            "Требуется служебный токен"
                    ));
        }

        if (!CODE_PATTERN.matcher(code).matches()
                || !"OPEN".equals(request.type())
                || request.targetUrl() != null) {
            return ResponseEntity.badRequest().body(new ApiError(
                    "INVALID_TRACKING_REGISTRATION",
                    "Для OPEN нужны корректный код и targetUrl: null"
            ));
        }

        int inserted = repository.registerOpenCode(code);
        HttpStatus status = inserted == 1 ? HttpStatus.CREATED : HttpStatus.OK;

        return ResponseEntity.status(status)
                .body(new RegistrationResponse(code, "OPEN"));
    }

    private boolean authorized(String authorization) {
        return authorization != null && MessageDigest.isEqual(expectedAuthorization,
                authorization.getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/events")
    public ResponseEntity<?> events(@RequestHeader(name = HttpHeaders.AUTHORIZATION, required = false) String token) {
        if (!authorized(token)) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(repository.pending());
    }

    @PostMapping("/events/ack")
    public ResponseEntity<?> acknowledge(@RequestHeader(name = HttpHeaders.AUTHORIZATION, required = false) String token,
                                          @RequestBody List<UUID> ids) {
        if (!authorized(token)) return ResponseEntity.status(401).build();
        if (ids.isEmpty() || ids.size() > 100) return ResponseEntity.badRequest().build();
        repository.acknowledge(ids);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{message}/links/{link}")
    public ResponseEntity<?> link(@RequestHeader(name = HttpHeaders.AUTHORIZATION, required = false) String token,
                                  @PathVariable String message, @PathVariable String link,
                                  @RequestBody LinkRequest request) {
        if (!authorized(token)) return ResponseEntity.status(401).build();
        if (!CODE_PATTERN.matcher(message).matches() || !CODE_PATTERN.matcher(link).matches()
                || request.url() == null) return ResponseEntity.badRequest().build();
        URI uri;
        try {
            uri = URI.create(request.url());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().build();
        }
        if (!("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme()))
                || uri.getHost() == null || uri.getUserInfo() != null) return ResponseEntity.badRequest().build();
        return repository.registerLink(link, message, uri.toASCIIString()) == 1
                ? ResponseEntity.status(201).build() : ResponseEntity.status(409).build();
    }

    public record LinkRequest(String url) {}

    public record RegistrationRequest(String type, String targetUrl) {}
    public record RegistrationResponse(String code, String type) {}
    public record ApiError(String code, String message) {}
}