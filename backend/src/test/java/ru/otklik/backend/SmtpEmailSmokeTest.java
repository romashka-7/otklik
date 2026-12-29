package ru.otklik.backend;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import ru.otklik.backend.service.SmtpEmailService;

@SpringBootTest
@Tag("manual")
@EnabledIfEnvironmentVariable(
        named = "RUN_SMTP_SMOKE_TEST",
        matches = "true"
)
class SmtpEmailSmokeTest {

    @Autowired
    private SmtpEmailService smtpEmailService;

    @Test
    void sendsHtmlEmailToMailpit() throws Exception {
        smtpEmailService.send(
                "hr@example.test",
                "HR-служба",
                "manager@example.test",
                "[ТЕСТ] Проверка SMTP",
                "<h1>Привет, Клиент!</h1>"
                        + "<p>Отклик подключён к Mailpit.</p>"
        );
    }
}