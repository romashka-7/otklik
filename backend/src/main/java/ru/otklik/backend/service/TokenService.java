package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.AppUser;
import ru.otklik.backend.model.AuthToken;
import ru.otklik.backend.repository.AuthTokenRepository;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

@Service
public class TokenService {

    private static final long TOKEN_TTL_SECONDS = 3600;

    private final AuthTokenRepository repository;
    private final SecureRandom random = new SecureRandom();

    public TokenService(AuthTokenRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public AppUser authenticate(String rawToken) {
        if(rawToken == null || rawToken.isBlank()){
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "UNAUTHORIZED",
                    "Требуется вход в систему"
            );
        }

        String tokenHash = hash(rawToken);

        AuthToken token = repository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED,
                        "UNAUTHORIZED",
                        "Требуется вход в систему"
                ));

        AppUser user = token.getUser();

        if (!token.isValidAt(Instant.now()) || !user.isActive()) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "UNAUTHORIZED",
                    "Требуется вход в систему"
            );
        }

        return user;
    }

    @Transactional
    public IssuedToken issue(AppUser user) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);

        String rawToken = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(bytes);

        Instant now = Instant.now();
        Instant expiresAt = now.plusSeconds(TOKEN_TTL_SECONDS);

        AuthToken token = new AuthToken(
                user,
                hash(rawToken),
                now,
                expiresAt
        );

        repository.save(token);

        return new IssuedToken(rawToken, TOKEN_TTL_SECONDS);
    }

    @Transactional
    public void revoke(String rawToken){
        if(rawToken == null || rawToken.isBlank()){
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "UNAUTHORIZED",
                    "Требуется вход в систему"
            );
        }
        AuthToken token = repository.findByTokenHash(hash(rawToken))
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED,
                        "UNAUTHORIZED",
                        "Требуется вход в систему"
                ));

        Instant now = Instant.now();

        if(!token.isValidAt(now) || !token.getUser().isActive()){
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "UNAUTHORIZED",
                    "Требуется вход в систему"
            );
        }
        token.revoke(now);
    }

    private String hash(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");

            byte[] hashBytes = digest.digest(
                    rawToken.getBytes(StandardCharsets.UTF_8)
            );

            return HexFormat.of().formatHex(hashBytes);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(
                    "Алгоритм SHA-256 недоступен",
                    exception
            );
        }
    }

    public record IssuedToken(
            String accessToken,
            long expiresIn
    ) {
    }
}