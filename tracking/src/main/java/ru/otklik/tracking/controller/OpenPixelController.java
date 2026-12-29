package ru.otklik.tracking.controller;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.tracking.repository.TrackingOpenCodeRepository;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Base64;
import java.util.regex.Pattern;

@RestController
public class OpenPixelController {

    private static final String OCTET = "(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])";
    private static final Pattern IPV4 = Pattern.compile(OCTET + "(?:\\." + OCTET + "){3}");
    private static final Pattern IPV6_CANDIDATE = Pattern.compile("[0-9a-fA-F:.]{2,45}");

    private final TrackingOpenCodeRepository codes;

    public OpenPixelController(TrackingOpenCodeRepository codes) {
        this.codes = codes;
    }

    // Доверенные прокси настраиваются в Tomcat. Заголовки клиента здесь не читаем.
    private static String clientIp(HttpServletRequest request) {
        String address = request.getRemoteAddr();
        if (address == null) return null;
        if (IPV4.matcher(address).matches()) return address;
        // Не передаём имена хостов в getByName, чтобы избежать DNS-запросов.
        if (!address.contains(":") || !IPV6_CANDIDATE.matcher(address).matches()) return null;
        try {
            return InetAddress.getByName(address).getHostAddress();
        } catch (UnknownHostException invalidAddress) {
            return null;
        }
    }

    // прозрачный gif размером 1x1 пиксель
    private static final byte[] PIXEL = Base64.getDecoder().decode(
            "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
    );

    @GetMapping(value = "/p/{code}", produces = MediaType.IMAGE_GIF_VALUE)
    public ResponseEntity<byte[]> getPixel(@PathVariable("code") String code, HttpServletRequest request) {

        codes.recordOpenIfKnown(code, clientIp(request));

        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_GIF)
                .cacheControl(CacheControl.noStore())
                .body(PIXEL);
    }

    @GetMapping({"/c/{code}", "/r/{code}"})
    public ResponseEntity<Void> click(@PathVariable String code, HttpServletRequest request) {
        String target = codes.target(code);
        if (target == null) return ResponseEntity.notFound().build();
        codes.recordClick(code, clientIp(request));
        return ResponseEntity.status(302).cacheControl(CacheControl.noStore())
                .location(URI.create(target)).build();
    }
}
