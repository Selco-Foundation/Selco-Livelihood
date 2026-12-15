package org.selco.e4h.service;

import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.selco.e4h.config.UserAnalyticsProperties;
import org.selco.e4h.web.models.analytics.PeriodActivity;
import org.selco.e4h.web.models.analytics.RegisteredUsers;
import org.selco.e4h.web.models.analytics.RoleActivity;
import org.selco.e4h.web.models.analytics.UserAnalyticsReport;
import org.selco.e4h.web.models.analytics.VendorActivity;

import java.io.ByteArrayInputStream;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class UserAnalyticsExcelServiceTest {

    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 7);

    private UserAnalyticsExcelService service;

    @BeforeEach
    void setUp() {
        UserAnalyticsProperties properties = mock(UserAnalyticsProperties.class);
        when(properties.getZone()).thenReturn("Asia/Kolkata");
        service = new UserAnalyticsExcelService(properties);
    }

    @Test
    @DisplayName("should write the four sheets in order")
    void shouldWriteSheets() throws Exception {
        try (Workbook workbook = open(service.generate(report()))) {
            assertEquals(4, workbook.getNumberOfSheets());
            assertEquals("Summary", workbook.getSheetName(0));
            assertEquals("By role", workbook.getSheetName(1));
            assertEquals("Tickets", workbook.getSheetName(2));
            assertEquals("Most active vendors", workbook.getSheetName(3));
        }
    }

    @Test
    @DisplayName("should write summary counts with growth against last week")
    void shouldWriteSummary() throws Exception {
        try (Workbook workbook = open(service.generate(report()))) {
            Sheet sheet = workbook.getSheet("Summary");
            Row logins = findRow(sheet, "Total logins");
            assertEquals(15, logins.getCell(1).getNumericCellValue());
            assertEquals(10, logins.getCell(2).getNumericCellValue());
            assertEquals(50.0, logins.getCell(3).getNumericCellValue(), 0.001);
            assertEquals(5, findRow(sheet, "Unique users logged in").getCell(1).getNumericCellValue());
            assertEquals(2, findRow(sheet, "Failed logins").getCell(1).getNumericCellValue());
            Row tickets = findRow(sheet, "Total tickets raised");
            assertEquals(9, tickets.getCell(1).getNumericCellValue());
            assertEquals(6, tickets.getCell(2).getNumericCellValue());
            assertEquals(7, findRow(sheet, "Ticket update actions").getCell(1).getNumericCellValue());
        }
    }

    @Test
    @DisplayName("should write registered, logged-in and activity columns per role with a total row")
    void shouldWriteByRole() throws Exception {
        try (Workbook workbook = open(service.generate(report()))) {
            Sheet sheet = workbook.getSheet("By role");
            Row vendor = findRow(sheet, "Vendor");
            assertEquals(5, vendor.getCell(1).getNumericCellValue());   // registered
            assertEquals(3, vendor.getCell(2).getNumericCellValue());   // logged in
            assertEquals(2, vendor.getCell(3).getNumericCellValue());   // didn't log in
            assertEquals(10, vendor.getCell(4).getNumericCellValue());  // total logins
            assertEquals(3, vendor.getCell(5).getNumericCellValue());   // unique users
            assertEquals(2, vendor.getCell(6).getNumericCellValue());   // failed logins
            assertEquals(0, vendor.getCell(7).getNumericCellValue());   // tickets created
            assertEquals(7, vendor.getCell(8).getNumericCellValue());   // update actions

            assertEquals(0, findRow(sheet, "Program POC").getCell(1).getNumericCellValue());
            Row total = findRow(sheet, "Total");
            assertEquals(15, total.getCell(1).getNumericCellValue());
            assertEquals(5, total.getCell(2).getNumericCellValue());
            assertEquals(10, total.getCell(3).getNumericCellValue());
            assertEquals(2, total.getCell(7).getNumericCellValue());
        }
    }

    @Test
    @DisplayName("should list every known source, then unknown ones, and the total raised")
    void shouldWriteTicketsBySource() throws Exception {
        try (Workbook workbook = open(service.generate(report()))) {
            Sheet sheet = workbook.getSheet("Tickets");
            assertEquals(4, findRow(sheet, "End user (app/web)").getCell(1).getNumericCellValue());
            assertEquals(0, findRow(sheet, "Program POC").getCell(1).getNumericCellValue());
            assertEquals(3, findRow(sheet, "RMS (automatic)").getCell(1).getNumericCellValue());
            assertEquals(0, findRow(sheet, "IVR / WhatsApp").getCell(1).getNumericCellValue());
            assertEquals(2, findRow(sheet, "Not recorded").getCell(1).getNumericCellValue());
            assertEquals(9, findRow(sheet, "Total raised").getCell(1).getNumericCellValue());
        }
    }

    @Test
    @DisplayName("should rank vendors in the given order and count the inactive ones")
    void shouldWriteVendors() throws Exception {
        try (Workbook workbook = open(service.generate(report()))) {
            Sheet sheet = workbook.getSheet("Most active vendors");
            Row first = findRow(sheet, 1, "Ravi Kumar");
            assertEquals(1, first.getCell(0).getNumericCellValue());
            assertEquals("VEN_RAVI", first.getCell(2).getStringCellValue());
            assertEquals(5, first.getCell(3).getNumericCellValue());
            assertEquals(3, first.getCell(4).getNumericCellValue());
            assertEquals("14 Dec 2026 00:12", first.getCell(5).getStringCellValue());

            Row unknown = findRow(sheet, 1, "Not a registered vendor");
            assertEquals(2, unknown.getCell(0).getNumericCellValue());
            assertEquals("uuid-gone", unknown.getCell(2).getStringCellValue());

            assertEquals(5, findRow(sheet, "Registered vendors").getCell(1).getNumericCellValue());
            assertEquals(3, findRow(sheet, "Vendors with ticket actions").getCell(1).getNumericCellValue());
            assertEquals(2, findRow(sheet, "Vendors with no ticket actions").getCell(1).getNumericCellValue());
            assertEquals("Last action (Asia/Kolkata)", findRow(sheet, "Rank").getCell(5).getStringCellValue());
        }
    }

    @Test
    @DisplayName("should say so when there are no vendors")
    void shouldWriteEmptyVendorList() throws Exception {
        UserAnalyticsReport report = report();
        report.setVendorActivity(List.of());
        try (Workbook workbook = open(service.generate(report))) {
            assertEquals("No registered vendors",
                    findRow(workbook.getSheet("Most active vendors"), 1, "No registered vendors").getCell(1).getStringCellValue());
        }
    }

    @Test
    @DisplayName("should not write notes below the tables")
    void shouldNotWriteNotes() throws Exception {
        try (Workbook workbook = open(service.generate(report()))) {
            Sheet byRole = workbook.getSheet("By role");
            assertEquals(findRow(byRole, "Total").getRowNum(), byRole.getLastRowNum());
        }
    }

    private static UserAnalyticsReport report() {
        RoleActivity vendor = new RoleActivity();
        vendor.setLogins(10);
        vendor.setFailedLogins(2);
        vendor.setUniqueLoggedIn(3);
        vendor.setTicketUpdates(7);

        RoleActivity endUser = new RoleActivity();
        endUser.setLogins(5);
        endUser.setUniqueLoggedIn(2);
        endUser.setTicketsCreated(2);

        RoleActivity platform = new RoleActivity();
        platform.setLogins(15);
        platform.setFailedLogins(2);
        platform.setUniqueLoggedIn(5);
        platform.setTicketsCreated(2);
        platform.setTicketUpdates(7);

        PeriodActivity current = new PeriodActivity();
        current.setPlatform(platform);
        current.getByRole().put("VENDOR", vendor);
        current.getByRole().put("END_USER", endUser);

        RoleActivity previousPlatform = new RoleActivity();
        previousPlatform.setLogins(10);
        PeriodActivity previous = new PeriodActivity();
        previous.setPlatform(previousPlatform);

        Map<String, RegisteredUsers> registered = new HashMap<>();
        registered.put("VENDOR", registered(5, 3));
        registered.put("END_USER", registered(10, 2));

        Map<String, Long> bySource = new LinkedHashMap<>();
        bySource.put("RMS", 3L);
        bySource.put("DIRECT", 4L);
        bySource.put("NOT_RECORDED", 2L);

        return UserAnalyticsReport.builder()
                .weekStartDate(MONDAY)
                .weekEndDate(MONDAY.plusDays(6))
                .current(current)
                .previous(previous)
                .registeredByRole(registered)
                .ticketsBySource(bySource)
                .previousTicketsRaised(6)
                .vendorActivity(List.of(
                        VendorActivity.builder().uuid("v1").name("Ravi Kumar").userName("VEN_RAVI").actions(5).tickets(3)
                                .lastAction(Instant.parse("2026-12-13T18:42:00Z")).build(),
                        VendorActivity.builder().uuid("uuid-gone").actions(2).tickets(1).build()))
                .inactiveVendors(2)
                .build();
    }

    private static RegisteredUsers registered(long registered, long loggedIn) {
        RegisteredUsers users = new RegisteredUsers();
        users.setRegistered(registered);
        users.setLoggedIn(loggedIn);
        return users;
    }

    private static Workbook open(byte[] bytes) throws Exception {
        assertTrue(bytes.length > 0);
        return new XSSFWorkbook(new ByteArrayInputStream(bytes));
    }

    private static Row findRow(Sheet sheet, String label) {
        return findRow(sheet, 0, label);
    }

    private static Row findRow(Sheet sheet, int column, String label) {
        for (Row row : sheet) {
            if (row.getCell(column) != null && row.getCell(column).getCellType() == org.apache.poi.ss.usermodel.CellType.STRING
                    && label.equals(row.getCell(column).getStringCellValue())) {
                return row;
            }
        }
        throw new AssertionError("Row '" + label + "' not found in sheet " + sheet.getSheetName());
    }
}
