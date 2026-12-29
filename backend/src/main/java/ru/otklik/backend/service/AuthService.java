package ru.otklik.backend.service;

import org.springframework.stereotype.Service;
import ru.otklik.backend.dto.LoginRequest;
import ru.otklik.backend.dto.LoginResponse;
import ru.otklik.backend.dto.UserResponse;
import ru.otklik.backend.model.AppUser;

@Service
public class AuthService {

    private final CredentialsService credentialsService;
    private final TokenService tokenService;
    private final CurrentUserService currentUserService;

    public AuthService(
            CredentialsService credentialsService,
            TokenService tokenService,
            CurrentUserService currentUserService
    ) {
        this.credentialsService = credentialsService;
        this.tokenService = tokenService;
        this.currentUserService = currentUserService;
    }

    public LoginResponse login(LoginRequest request) {
        AppUser user = credentialsService.verify(
                request.login(),
                request.password()
        );

        TokenService.IssuedToken token = tokenService.issue(user);

        UserResponse userResponse = new UserResponse(
                user.getId(),
                user.getLogin(),
                user.getRole()
        );

        return new LoginResponse(
                token.accessToken(),
                "Bearer",
                token.expiresIn(),
                userResponse
        );
    }

    public UserResponse me(){
        AppUser user = currentUserService.get();

        return new UserResponse(
                user.getId(),
                user.getLogin(),
                user.getRole()
        );

    }

    public void logout(String rawToken) {
        tokenService.revoke(rawToken);
    }
}