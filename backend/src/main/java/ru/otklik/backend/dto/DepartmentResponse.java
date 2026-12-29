package ru.otklik.backend.dto;



public record DepartmentResponse (
        Long id,
        String name,
        Long parentId
){}
