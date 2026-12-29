package ru.otklik.backend.service;

import org.apache.poi.xssf.streaming.SXSSFWorkbook;
import org.springframework.stereotype.Component;
import ru.otklik.backend.dto.CampaignReportItem;

import java.io.ByteArrayOutputStream;
import java.io.IOException;

@Component
public class CampaignReportWorkbook {
    private static final String[] HEADERS = {
            "ID кампании", "Кампания", "Статус", "Первый приём по SMTP (UTC)",
            "Отправлено", "Отменено", "Писем с открытием", "Писем с переходом",
            "Ошибок отправки", "Дата отчёта (UTC)"
    };

    public byte[] write(Iterable<CampaignReportItem> items) throws IOException {
        try (var workbook = new SXSSFWorkbook(); var output = new ByteArrayOutputStream()) {
            var sheet = workbook.createSheet("Рассылки");
            sheet.createFreezePane(0, 1);
            var header = sheet.createRow(0);
            for (int i = 0; i < HEADERS.length; i++) {
                header.createCell(i).setCellValue(HEADERS[i]);
                sheet.setColumnWidth(i, (i == 1 || i == 3 || i == 9 ? 36 : 24) * 256);
            }

            int rowNumber = 1;
            for (var item : items) {
                var row = sheet.createRow(rowNumber++);
                row.createCell(0).setCellValue(Long.toString(item.campaignId()));
                row.createCell(1).setCellValue(item.name());
                row.createCell(2).setCellValue(item.status());
                if (item.firstSentAt() != null) {
                    row.createCell(3).setCellValue(item.firstSentAt().toString());
                }
                row.createCell(4).setCellValue(item.sentMessages());
                row.createCell(5).setCellValue(item.cancelledMessages());
                row.createCell(6).setCellValue(item.uniqueOpenedMessages());
                row.createCell(7).setCellValue(item.uniqueClickedMessages());
                row.createCell(8).setCellValue(item.failedMessages());
                row.createCell(9).setCellValue(item.reportAt().toString());
            }

            workbook.write(output);
            return output.toByteArray();
        }
    }
}
