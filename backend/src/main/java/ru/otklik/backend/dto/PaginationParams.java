package ru.otklik.backend.dto;

import org.springframework.http.HttpStatus;
import ru.otklik.backend.exception.ApiException;

public record PaginationParams(int page, int size) {

    public static PaginationParams parse(String page, String size) {
        try {
            int pageNumber = page == null ? 0 : Integer.parseInt(page);
            int pageSize = size == null ? 20 : Integer.parseInt(size);

            if (pageNumber < 0 || pageSize < 1 || pageSize > 100) {
                throw invalidPagination();
            }

            return new PaginationParams(pageNumber, pageSize);
        } catch (NumberFormatException exception) {
            throw invalidPagination();
        }
    }

    private static ApiException invalidPagination() {
        return new ApiException(
                HttpStatus.BAD_REQUEST,
                "INVALID_PAGINATION",
                "page должен быть целым числом от 0, size — от 1 до 100"
        );
    }
}