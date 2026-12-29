package ru.otklik.backend.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.util.List;

@Service
public class SmtpEmailService {

    private final JavaMailSender mailSender;

    public SmtpEmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public void send(
            String fromEmail,
            String fromName,
            String to,
            String subject,
            String htmlBody
    ) throws MessagingException, UnsupportedEncodingException {
        var helper = prepare(fromEmail, fromName, subject, htmlBody);
        helper.setTo(to);
        mailSender.send(helper.getMimeMessage());
    }

    public void sendCommon(String fromEmail, String fromName, List<String> recipients, String subject, String htmlBody)
            throws MessagingException, UnsupportedEncodingException {
        var helper = prepare(fromEmail, fromName, subject, htmlBody);
        helper.setBcc(recipients.toArray(String[]::new));
        mailSender.send(helper.getMimeMessage());
    }

    private MimeMessageHelper prepare(String fromEmail, String fromName, String subject, String htmlBody)
            throws MessagingException, UnsupportedEncodingException {
        MimeMessage message = mailSender.createMimeMessage();

        MimeMessageHelper helper = new MimeMessageHelper(
                message,
                false,
                StandardCharsets.UTF_8.name()
        );

        if (fromName == null || fromName.isBlank()) {
            helper.setFrom(fromEmail);
        } else {
            helper.setFrom(fromEmail, fromName);
        }

        helper.setSubject(subject);
        helper.setText(htmlBody, true);

        return helper;
    }
}