package ru.otklik.tracking.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.web.MockHttpServletRequest;
import ru.otklik.tracking.repository.TrackingOpenCodeRepository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class OpenPixelControllerTest {
    private final TrackingOpenCodeRepository codes = mock(TrackingOpenCodeRepository.class);
    private final OpenPixelController controller = new OpenPixelController(codes);
    private final MockHttpServletRequest request = new MockHttpServletRequest();

    @Test
    void openUsesPeerAddressInsteadOfUntrustedHeaders() {
        request.setRemoteAddr("192.0.2.1");
        request.addHeader("X-Forwarded-For", "192.0.2.2");
        request.addHeader("X-Real-IP", "192.0.2.3");

        assertEquals(200, controller.getPixel("message", request).getStatusCode().value());
        verify(codes).recordOpenIfKnown("message", "192.0.2.1");
    }

    @Test
    void clickRecordsIpv6AndKeepsRedirect() {
        request.setRemoteAddr("2001:db8::1");
        when(codes.target("link")).thenReturn("https://example.org/");

        var response = controller.click("link", request);
        assertEquals(302, response.getStatusCode().value());
        assertEquals("https://example.org/", response.getHeaders().getLocation().toString());
        verify(codes).recordClick("link", "2001:db8:0:0:0:0:0:1");
    }

    @Test
    void unknownLinkDoesNotRecordAnEvent() {
        assertEquals(404, controller.click("missing", request).getStatusCode().value());
        verify(codes, never()).recordClick(any(), any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"unknown", "999.1.1.1", "192.0.2.1/24", "2001:::1", "example.org"})
    void malformedAddressDoesNotBreakPixel(String address) {
        request.setRemoteAddr(address);
        assertEquals(200, controller.getPixel("message", request).getStatusCode().value());
        verify(codes).recordOpenIfKnown("message", null);
    }
}
