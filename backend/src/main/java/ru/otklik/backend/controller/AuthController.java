package ru.otklik.backend.controller;

import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ru.otklik.backend.dto.LoginRequest;
import ru.otklik.backend.dto.LoginResponse;
import ru.otklik.backend.dto.UserResponse;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.service.AuthService;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService service;

    public AuthController(AuthService service) {
        this.service = service;
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        LoginResponse response = service.login(request);

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(response);
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> me(){
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(service.me());
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        if(authorization == null || !authorization.regionMatches(true, 0, "Bearer ", 0, 7)){
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "UNAUTHORIZED",
                    "Требуется вход в систему"
            );
        }

        String rawToken = authorization.substring(7).trim();
        service.logout(rawToken);

        return ResponseEntity.noContent()  //204 no content
                .cacheControl(CacheControl.noStore())
                .build();
    }
}