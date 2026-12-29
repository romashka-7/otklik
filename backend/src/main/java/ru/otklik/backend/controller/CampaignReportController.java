package ru.otklik.backend.controller;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ru.otklik.backend.dto.CampaignReportItem;
import ru.otklik.backend.dto.PageResponse;
import ru.otklik.backend.dto.PaginationParams;
import ru.otklik.backend.service.CampaignReportService;
import ru.otklik.backend.service.CampaignReportWorkbook;

import java.io.IOException;
import java.time.Instant;
import java.time.OffsetDateTime;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/reports/campaigns")
public class CampaignReportController {
    private static final MediaType XLSX =
            MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    private final CampaignReportService service;
    private final CampaignReportWorkbook workbook;

    public CampaignReportController(CampaignReportService service, CampaignReportWorkbook workbook) {
        this.service = service;
        this.workbook = workbook;
    }

    @GetMapping
    public PageResponse<CampaignReportItem> report(
            @PathVariable("projectId") Long projectId,
            @RequestParam(name = "campaignId", required = false) Long campaignId,
            @RequestParam(name = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(name = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(name = "page", required = false) String page,
            @RequestParam(name = "size", required = false) String size) {
        var pagination = PaginationParams.parse(page, size);
        var result = service.report(projectId, campaignId, toInstant(from), toInstant(to),
                PageRequest.of(pagination.page(), pagination.size()));
        return new PageResponse<>(result.getContent(), result.getNumber(), result.getSize(),
                result.getTotalElements());
    }

    @GetMapping(value = "/export", produces = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    public ResponseEntity<byte[]> export(
            @PathVariable("projectId") Long projectId,
            @RequestParam(name = "campaignId", required = false) Long campaignId,
            @RequestParam(name = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(name = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to)
            throws IOException {
        var rows = service.report(projectId, campaignId, toInstant(from), toInstant(to), Pageable.unpaged());
        return ResponseEntity.ok()
                .contentType(XLSX)
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("campaigns-report.xlsx").build().toString())
                .body(workbook.write(rows));
    }

    private static Instant toInstant(OffsetDateTime date) {
        return date == null ? null : date.toInstant();
    }
}
