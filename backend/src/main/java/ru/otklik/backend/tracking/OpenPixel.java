package ru.otklik.backend.tracking;

import java.net.URI;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.regex.Pattern;

public final class OpenPixel {

    private static final SecureRandom RANDOM = new SecureRandom();

    private static final Pattern CODE = Pattern.compile("[A-Za-z0-9_-]{22,128}");
    private static final Pattern BODY_END = Pattern.compile("</body\\s*>", Pattern.CASE_INSENSITIVE);

    private OpenPixel() {}

    public static String newCode() {
        byte[] bytes = new byte[24];
        RANDOM.nextBytes(bytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(bytes);
    }

    public static String addToHtml(String html, URI origin, String code) {
        String scheme = origin.getScheme();
        boolean supportedScheme = "http".equalsIgnoreCase(scheme)
                || "https".equalsIgnoreCase(scheme);

        if (!supportedScheme
                || origin.getHost() == null
                || origin.getUserInfo() != null
                || origin.getRawQuery() != null
                || origin.getRawFragment() != null
                || !(origin.getPath().isEmpty() || "/".equals(origin.getPath()))) {
            throw new IllegalArgumentException(
                    "Ожидается HTTP- или HTTPS-адрес модуля без пути"
            );
        }

        if (code == null || !CODE.matcher(code).matches()) {
            throw new IllegalArgumentException("Некорректный код OPEN");
        }

        String src = origin.resolve("/p/" + code).toASCIIString();

        String pixel = "<img src=\"" + src
                + "\" width=\"1\" height=\"1\" alt=\"\">";

        var end = BODY_END.matcher(html);
        int at = html.length();

        while (end.find()) {
            at = end.start();
        }

        return html.substring(0, at) + pixel + html.substring(at);
    }
}