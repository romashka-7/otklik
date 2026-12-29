package ru.otklik.backend.service;

import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.dto.TestSendRequest;
import ru.otklik.backend.dto.TestSendResponse;
import ru.otklik.backend.exception.ApiException;

import java.util.UUID;


@Service
public class TestSendService {
    private final TestEmailService preparation;
    private final CurrentUserService currentUserService;
    private final TestEmailJobService jobs;

    public TestSendService(TestEmailService preparation, CurrentUserService currentUserService, TestEmailJobService jobs) {
        this.preparation = preparation;
        this.currentUserService = currentUserService;
        this.jobs = jobs;
    }

    @Transactional
    public TestSendResponse accept(Long campaignId, TestSendRequest request) {
        if (campaignId == null || campaignId <= 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PARAMETER",
                    "campaignId должен быть положительным"
            );
        }

        requireMailbox(request.to(), "VALIDATION_ERROR");

        var content = preparation.prepare(campaignId, request.previewEmployeeId());
        requireMailbox(content.fromEmail(), "INVALID_SENDER");

        if (content.fromName() != null && (content.fromName().contains("\r") || content.fromName().contains("\n"))) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_SENDER",
                    "Имя отправителя содержит переносы строк"
            );
        }

        Long userId = currentUserService.get().getId();

        UUID id;
        if (Boolean.TRUE.equals(request.trackingEnabled())) {
            id = jobs.enqueue(userId, campaignId, request.to(), content, true);
        } else {
            id = jobs.enqueue(userId, campaignId, request.to(), content);
        }

        return new TestSendResponse(id, "QUEUED");
    }

    static void requireMailbox(String value, String code) {
        try {
            if (value == null || value.isBlank() || value.length() > 255 || value.contains("\r") || value.contains("\n")) {
                throw new AddressException();
            }

            InternetAddress address = new InternetAddress(value, true);
            address.validate();

            if (address.isGroup() || address.getPersonal() != null || !value.equals(address.getAddress()) || !value.contains("@")) {
                throw new AddressException();
            }
        } catch (AddressException e) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    code,
                    "Требуется один корректный email без имени и переносов строк"
            );
        }
    }
}

