package ru.otklik.backend;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import ru.otklik.backend.exception.ApiException;
import ru.otklik.backend.service.PersonalizationService;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
class BackendApplicationTests {

	private final PersonalizationService service =
			new PersonalizationService();

	@Test
	void replacesNameAndCity() {
		String result = service.renderHtml(
				"<p>Здравствуйте, {{имя}}! Ваш город — {{город}}.</p>",
				"Роман",
				"Москва"
		);

		assertEquals(
				"<p>Здравствуйте, Роман! Ваш город — Москва.</p>",
				result
		);
	}

	@Test
	void rejectsMissingCityWhenUsed() {
		ApiException error = assertThrows(
				ApiException.class,
				() -> service.renderHtml(
						"<p>Ваш город — {{город}}</p>",
						"Роман",
						null
				)
		);

		assertEquals("MISSING_VARIABLE_VALUE", error.getCode());
	}

	@Test
	void allowsMissingCityWhenNotUsed() {
		String result = service.renderHtml(
				"<p>Здравствуйте, {{имя}}!</p>",
				"Роман",
				null
		);

		assertEquals("<p>Здравствуйте, Роман!</p>", result);
	}

	@Test
	void rejectsUnknownVariable() {
		ApiException error = assertThrows(
				ApiException.class,
				() -> service.renderHtml(
						"<p>{{должность}}</p>",
						"Роман",
						"Москва"
				)
		);

		assertEquals("UNKNOWN_VARIABLE", error.getCode());
	}

	@Test
	void escapesEmployeeData() {
		String result = service.renderHtml(
				"<p>{{имя}}</p>",
				"Иван & Пётр",
				null
		);

		assertEquals("<p>Иван &amp; Пётр</p>", result);
	}

}
