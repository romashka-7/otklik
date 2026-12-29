package ru.otklik.backend;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.cors.DefaultCorsProcessor;
import ru.otklik.backend.config.CorsConfig;

import static org.junit.jupiter.api.Assertions.*;

class CorsConfigTest {
    @Test
    void allowsConfiguredFrontendPreflightWithBearerHeader() throws Exception {
        var source = new CorsConfig().corsConfigurationSource("http://localhost:5173");
        var request = new MockHttpServletRequest("OPTIONS", "/api/v1/campaigns/3/test-send");
        request.addHeader("Origin", "http://localhost:5173");
        request.addHeader("Access-Control-Request-Method", "POST");
        request.addHeader("Access-Control-Request-Headers", "authorization,content-type");
        var response = new MockHttpServletResponse();
        assertTrue(new DefaultCorsProcessor().processRequest(source.getCorsConfiguration(request), request, response));
        assertEquals("http://localhost:5173", response.getHeader("Access-Control-Allow-Origin"));
    }

    @Test
    void rejectsOtherOrigin() throws Exception {
        var source = new CorsConfig().corsConfigurationSource("http://localhost:5173");
        var request = new MockHttpServletRequest("OPTIONS", "/api/v1/projects");
        request.addHeader("Origin", "https://untrusted.example");
        request.addHeader("Access-Control-Request-Method", "GET");
        var response = new MockHttpServletResponse();
        assertFalse(new DefaultCorsProcessor().processRequest(source.getCorsConfiguration(request), request, response));
        assertEquals(403, response.getStatus());
    }
}
