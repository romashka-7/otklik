package ru.otklik.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.AppUser;
import ru.otklik.backend.repository.AppUserRepository;

import java.util.UUID;

@Service
public class CredentialsService {

    private final AppUserRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final String dummyHash;

    public CredentialsService(AppUserRepository repository, PasswordEncoder passwordEncoder) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    public AppUser verify(String login, String password) {
        AppUser user = repository.findByLogin(login).orElse(null);

        boolean hasPassword = user != null && user.getPasswordHash() != null && !user.getPasswordHash().isBlank();

        String hash = hasPassword ? user.getPasswordHash() : dummyHash;

        boolean passwordMatches = passwordEncoder.matches(password, hash);

        if (user == null || !hasPassword || !passwordMatches || !user.isActive()) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "INVALID_CREDENTIALS",
                    "Неверный логин или пароль"
            );
        }

        return user;
    }
}