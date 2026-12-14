package org.selco.e4h.service;

import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.selco.e4h.web.models.analytics.DailyActivity;
import org.selco.e4h.web.models.analytics.PeriodActivity;
import org.selco.e4h.web.models.analytics.RegisteredUsers;
import org.selco.e4h.web.models.analytics.RoleActivity;
import org.selco.e4h.web.models.analytics.UserAnalyticsReport;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UserAnalyticsExcelServiceTest {

    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 7);

    private final UserAnalyticsExcelService service = new UserAnalyticsExcelService();

    @Test
    @DisplayName("should write the five sheets in order")
    void shouldWriteSheets() throws Exception {
        try (Workbook workbook = open(service.generate(report()))) {
            assertEquals(5, workbook.getNumberOfSheets());
            assertEquals("Summary", workbook.getSheetName(0));
            assertEquals("By role", workbook.getSheetName(1));
            assertEquals("Login failures", workbook.getSheetName(2));
            assertEquals("Daily activity", workbook.getSheetName(3));
            assertEquals("Incident actions", workbook.getSheetName(4));
        }
    }

    @Test
    @DisplayName("should write summary counts with growth against last week")
    void shouldWriteSummary() throws Exception {
        try (Workbook workbook = open(service.generate(report()))) {
            Row successful = findRow(workbook.getSheet("Summary"), "Successful logins");
            assertEquals(15, successful.getCell(1).getNumericCellValue());
            assertEquals(10, successful.getCell(2).getNumericCellValue());
            assertEquals(50.0, successful.getCell(3).getNumericCellValue(), 0.001);
            assertEquals("Not captured yet", findRow(workbook.getSheet("Summary"), "Total visits").getCell(1).getStringCellValue());
            assertEquals(4, findRow(workbook.getSheet("Summary"), "Never logged in").getCell(1).getNumericCellValue());
        }
    }

    @Test
    @DisplayName("should write role rows and a total row by role")
    void shouldWriteByRole() throws Exception {
        try (Workbook workbook = open(service.generate(report()))) {
            Sheet sheet = workbook.getSheet("By role");
            Row vendor = findRow(sheet, "Vendor");
            Row endUser = findRow(sheet, "End user");
            Row total = findRow(sheet, "Total");
            assertEquals(5, vendor.getCell(1).getNumericCellValue());   // registered
            assertEquals(3, vendor.getCell(2).getNumericCellValue());   // unique logged in
            assertEquals(2, vendor.getCell(3).getNumericCellValue());   // never logged in
            assertEquals(1.0, vendor.getCell(6).getNumericCellValue(), 0.001); // DAU avg: (4+3)/7
            assertEquals(4, vendor.getCell(7).getNumericCellValue());   // DAU peak
            assertEquals(6, vendor.getCell(9).getNumericCellValue());   // MAU
            assertEquals(2, vendor.getCell(12).getNumericCellValue());  // desktop users
            assertEquals(vendor.getCell(1).getNumericCellValue() + endUser.getCell(1).getNumericCellValue(),
                    total.getCell(1).getNumericCellValue());
        }
    }

    @Test
    @DisplayName("should write failures with share and actions with a total row")
    void shouldWriteFailuresAndActions() throws Exception {
        try (Workbook workbook = open(service.generate(report()))) {
            Row invalid = findRow(workbook.getSheet("Login failures"), "Invalid credentials");
            assertEquals(2, invalid.getCell(2).getNumericCellValue());
            assertEquals(2, invalid.getCell(4).getNumericCellValue());
            assertEquals(100.0, invalid.getCell(5).getNumericCellValue(), 0.001);

            Sheet actions = workbook.getSheet("Incident actions");
            assertNotNull(findRow(actions, "RESOLVE"));
            Row total = findRow(actions, "Total");
            assertEquals(9, total.getCell(4).getNumericCellValue());

            Sheet daily = workbook.getSheet("Daily activity");
            assertNotNull(findRow(daily, "Mon 07 Dec"));
            assertNotNull(findRow(daily, "Sun 13 Dec"));
        }
    }

    private static UserAnalyticsReport report() {
        RoleActivity vendor = new RoleActivity();
        vendor.setLogins(10);
        vendor.setFailedLogins(2);
        vendor.setUniqueLoggedIn(3);
        vendor.setActiveUsers(4);
        vendor.setIncidentActions(7);
        vendor.getUsersByDevice().put("DESKTOP", 2L);
        vendor.getFailuresByReason().put("INVALID_CREDENTIALS", 2L);
        vendor.getActionsByAction().put("RESOLVE", 7L);
        vendor.getDailyActiveUsers().put(MONDAY, 4L);
        vendor.getDailyActiveUsers().put(MONDAY.plusDays(1), 3L);

        RoleActivity endUser = new RoleActivity();
        endUser.setLogins(5);
        endUser.setUniqueLoggedIn(2);
        endUser.setActiveUsers(2);
        endUser.setIncidentActions(2);
        endUser.setTicketsRaised(2);
        endUser.getActionsByAction().put("CREATE", 2L);

        RoleActivity platform = new RoleActivity();
        platform.setLogins(15);
        platform.setFailedLogins(2);
        platform.setUniqueLoggedIn(5);
        platform.setActiveUsers(6);
        platform.setIncidentActions(9);
        platform.setTicketsRaised(2);

        PeriodActivity current = new PeriodActivity();
        current.setPlatform(platform);
        current.getByRole().put("VENDOR", vendor);
        current.getByRole().put("END_USER", endUser);
        DailyActivity monday = new DailyActivity();
        monday.setDate(MONDAY);
        monday.setLogins(8);
        monday.setActiveUsers(5);
        current.getDaily().put(MONDAY, monday);

        RoleActivity previousPlatform = new RoleActivity();
        previousPlatform.setLogins(10);
        PeriodActivity previous = new PeriodActivity();
        previous.setPlatform(previousPlatform);

        Map<String, RegisteredUsers> registered = new HashMap<>();
        registered.put("VENDOR", registered(5, 2));
        registered.put("END_USER", registered(10, 2));

        return UserAnalyticsReport.builder()
                .weekStartDate(MONDAY)
                .weekEndDate(MONDAY.plusDays(6))
                .daysCovered(7)
                .current(current)
                .previous(previous)
                .monthlyActiveByRole(new HashMap<>(Map.of("VENDOR", 6L)))
                .monthlyActiveTotal(9)
                .registeredByRole(registered)
                .build();
    }

    private static RegisteredUsers registered(long registered, long never) {
        RegisteredUsers users = new RegisteredUsers();
        users.setRegistered(registered);
        users.setNeverLoggedIn(never);
        return users;
    }

    private static Workbook open(byte[] bytes) throws Exception {
        assertTrue(bytes.length > 0);
        return new XSSFWorkbook(new ByteArrayInputStream(bytes));
    }

    private static Row findRow(Sheet sheet, String label) {
        for (Row row : sheet) {
            if (row.getCell(0) != null && label.equals(row.getCell(0).getStringCellValue())) {
                return row;
            }
        }
        throw new AssertionError("Row '" + label + "' not found in sheet " + sheet.getSheetName());
    }
}
