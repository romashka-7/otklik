package ru.otklik.backend.tracking;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
public class TrackingClient {

    private final tools.jackson.databind.ObjectMapper json;
    private final HttpClient http;
    private final String integrationOrigin;
    private final String publicOrigin;
    private final String serviceToken;

    public TrackingClient(
            @Value("${otklik.tracking.integration-origin:}") String integrationOrigin,
            @Value("${otklik.tracking.public-origin:}") String publicOrigin,
            @Value("${otklik.tracking.service-token:}") String serviceToken,
            tools.jackson.databind.ObjectMapper json
    ) {
        this.json = json;
        this.integrationOrigin = integrationOrigin;
        this.publicOrigin = publicOrigin;
        this.serviceToken = serviceToken;
        this.http = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(3))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
    }

    public String prepareOpenPixel(String html, String code)
            throws IOException, InterruptedException {

        if (integrationOrigin.isBlank() || publicOrigin.isBlank() || serviceToken.isBlank()) {
            throw new IllegalStateException("Не заданы настройки модуля tracking");
        }

        String outgoingHtml = OpenPixel.addToHtml(html, URI.create(publicOrigin), code);

        URI registrationUrl = URI.create(integrationOrigin)
                .resolve("/integration/v1/tracking/" + code);

        HttpRequest request = HttpRequest.newBuilder(registrationUrl)
                .timeout(Duration.ofSeconds(5))
                .header("Authorization", "Bearer " + serviceToken)
                .header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString("""
                        {"type":"OPEN","targetUrl":null}
                        """))
                .build();

        int status = http.send(request, HttpResponse.BodyHandlers.discarding())
                .statusCode();

        if (status != 201 && status != 200) {
            throw new IOException("Регистрация OPEN вернула HTTP " + status);
        }

        var document = org.jsoup.Jsoup.parse(outgoingHtml);
        document.outputSettings().prettyPrint(false);
        boolean changed = false;

        for (var anchor : document.select("a[href]")) {
            URI target;
            try {
                target = URI.create(anchor.attr("href"));
            } catch (IllegalArgumentException malformed) {
                continue;
            }
            if (target.getHost() == null || target.getUserInfo() != null
                    || !("http".equalsIgnoreCase(target.getScheme()) || "https".equalsIgnoreCase(target.getScheme()))) {
                continue;
            }
            String link = OpenPixel.newCode();
            var registration = integrationRequest("/" + code + "/links/" + link)
                    .PUT(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(
                            Map.of("url", target.toASCIIString())))).build();
            requireSuccess(registration);
            anchor.attr("href", URI.create(publicOrigin).resolve("/r/" + link).toASCIIString());
            changed = true;
        }
        return changed ? document.outerHtml() : outgoingHtml;
    }

    public record Event(UUID id, String code, String link, Instant time, String ip) {}

    boolean configured() {
        return !integrationOrigin.isBlank() && !serviceToken.isBlank();
    }

    private HttpRequest.Builder integrationRequest(String path) {
        return HttpRequest.newBuilder(URI.create(integrationOrigin).resolve("/integration/v1/tracking" + path))
                .timeout(Duration.ofSeconds(5))
                .header("Authorization", "Bearer " + serviceToken)
                .header("Content-Type", "application/json");
    }

    private String requireSuccess(HttpRequest request) throws IOException, InterruptedException {
        var response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() / 100 != 2) throw new IOException("Tracking HTTP " + response.statusCode());
        return response.body();
    }

    Event[] pending() throws IOException, InterruptedException {
        return json.readValue(requireSuccess(integrationRequest("/events").GET().build()), Event[].class);
    }

    void acknowledge(List<UUID> ids) throws IOException, InterruptedException {
        requireSuccess(integrationRequest("/events/ack").POST(
                HttpRequest.BodyPublishers.ofString(json.writeValueAsString(ids))).build());
    }
}
