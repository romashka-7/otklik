package ru.otklik.backend.service;


import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.model.Employee;

import java.util.regex.Matcher;
import java.util.regex.Pattern;



@Service
public class PersonalizationService {
    public static final Pattern VARIABLE = Pattern.compile("\\{\\{([^{}]*)\\}\\}");

    public String commonHtml(String html) {
        requireBody(html);
        if (VARIABLE.matcher(html).find()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "COMMON_PERSONALIZATION_UNSUPPORTED",
                    "Уберите персональные переменные из общего письма"
            );
        }
        return html;
    }

    private void requireBody(String html) {
        if (html == null || html.isBlank()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "EMPTY_EMAIL_BODY",
                    "Заполните текст письма"
            );
        }
    }

    public boolean usesDepartment(String html) {
        return html != null && VARIABLE.matcher(html).results()
                .anyMatch(match -> "подразделение".equals(match.group(1).trim()));
    }

    public String renderForEmployee(String html, Employee employee, String departmentName) {
        return renderHtml(html, employee.getFirstName(), employee.getCity(), employee.getFullName(), departmentName);
    }

    public String renderHtml(String html, String firstName, String city) {
        return renderHtml(html, firstName, city, null, null);
    }

    private String renderHtml(String html, String firstName, String city, String fullName, String departmentName) {
        requireBody(html);
        Matcher matcher = VARIABLE.matcher(html);
        StringBuilder result = new StringBuilder();


        while (matcher.find()) {
            String variable = matcher.group(1).trim();

            String value = switch (variable) {
                case "имя" -> firstName;
                case "город" -> city;
                case "фио" -> fullName;
                case "подразделение" -> departmentName;
                default -> throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "UNKNOWN_VARIABLE",
                        "Неизвестная переменная: " + variable
                );
            };

            if (value == null || value.isBlank()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "MISSING_VARIABLE_VALUE",
                        "Не заполнено значение переменной: " + variable
                );
            }

            matcher.appendReplacement(
                    result,
                    Matcher.quoteReplacement(escapeHtml(value))
            );
        }

        matcher.appendTail(result);
        return result.toString();

    }
    private String escapeHtml(String value) {
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
