package org.selco.e4h.web.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.selco.e4h.service.UserAnalyticsExcelService;
import org.selco.e4h.service.UserAnalyticsMailService;
import org.selco.e4h.service.UserAnalyticsReportService;
import org.selco.e4h.web.models.RequestInfoWrapper;
import org.selco.e4h.web.models.analytics.UserAnalyticsReport;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import static org.selco.e4h.util.UserAnalyticsConstants.XLSX_CONTENT_TYPE;

/**
 * Weekly Livelihood platform-usage report (logins, active users, incident actions by role) over the
 * {@code user-analytics-report} index and HRMS. Returns the workbook and mails it to the report recipients.
 */
@Slf4j
@RestController
@RequestMapping("/v1/user-analytics")
@RequiredArgsConstructor
public class UserAnalyticsController {

    private final UserAnalyticsReportService reportService;
    private final UserAnalyticsExcelService excelService;
    private final UserAnalyticsMailService mailService;

    /**
     * @param weekStartDate the Monday of the reported week (ISO date); omit for the last completed week
     */
    @PostMapping("/_report")
    public ResponseEntity<byte[]> weeklyReport(
            @RequestParam(name = "weekStartDate", required = false) String weekStartDate,
            @RequestBody(required = false) RequestInfoWrapper requestInfoWrapper) {
        RequestInfo requestInfo = requestInfoWrapper != null ? requestInfoWrapper.getRequestInfo() : null;
        log.info("User analytics: weekly report requested for weekStartDate={}", weekStartDate);

        UserAnalyticsReport report = reportService.buildReport(weekStartDate, requestInfo);
        byte[] workbook = excelService.generate(report);
        String fileName = "livelihood-user-analytics-" + report.getWeekStartDate() + ".xlsx";
        mailService.sendReport(requestInfo, report, workbook, fileName);

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + fileName + "\"")
                .contentType(MediaType.parseMediaType(XLSX_CONTENT_TYPE))
                .contentLength(workbook.length)
                .body(workbook);
    }
}
