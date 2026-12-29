package ru.otklik.backend.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI otklikOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Отклик — API")
                        .version("0.1.0")
                        .description("""
                                API корпоративного сервиса рассылок и напоминаний.
                                """));
    }
}