package org.selco.e4h.service;

import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.egov.tracer.model.CustomException;
import org.selco.e4h.web.models.analytics.DailyActivity;
import org.selco.e4h.web.models.analytics.PeriodActivity;
import org.selco.e4h.web.models.analytics.RegisteredUsers;
import org.selco.e4h.web.models.analytics.RoleActivity;
import org.selco.e4h.web.models.analytics.UserAnalyticsReport;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import static org.selco.e4h.util.UserAnalyticsConstants.DEVICE_DESKTOP;
import static org.selco.e4h.util.UserAnalyticsConstants.DEVICE_MOBILE;
import static org.selco.e4h.util.UserAnalyticsConstants.DEVICE_TABLET;
import static org.selco.e4h.util.UserAnalyticsConstants.FAILURE_REASONS;
import static org.selco.e4h.util.UserAnalyticsConstants.FAILURE_REASON_LABELS;
import static org.selco.e4h.util.UserAnalyticsConstants.NOT_APPLICABLE;
import static org.selco.e4h.util.UserAnalyticsConstants.NOT_CAPTURED;
import static org.selco.e4h.util.UserAnalyticsConstants.PERSONAS;
import static org.selco.e4h.util.UserAnalyticsConstants.PERSONA_LABELS;
import static org.selco.e4h.util.UserAnalyticsConstants.SHEET_BY_ROLE;
import static org.selco.e4h.util.UserAnalyticsConstants.SHEET_DAILY_ACTIVITY;
import static org.selco.e4h.util.UserAnalyticsConstants.SHEET_INCIDENT_ACTIONS;
import static org.selco.e4h.util.UserAnalyticsConstants.SHEET_LOGIN_FAILURES;
import static org.selco.e4h.util.UserAnalyticsConstants.SHEET_SUMMARY;

/**
 * Renders a {@link UserAnalyticsReport} as an xlsx workbook: Summary, By role, Login failures, Daily activity
 * and Incident actions. Counts only, no per-user rows.
 */
@Slf4j
@Service
public class UserAnalyticsExcelService {

    private static final String TOTAL = "Total";
    private static final String PERCENT_FORMAT = "0.0\"%\"";
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter DAY_FORMAT = DateTimeFormatter.ofPattern("EEE dd MMM", Locale.ENGLISH);

    public byte[] generate(UserAnalyticsReport report) {
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Styles styles = new Styles(workbook);
            writeSummary(new SheetWriter(workbook.createSheet(SHEET_SUMMARY), styles), report);
            writeByRole(new SheetWriter(workbook.createSheet(SHEET_BY_ROLE), styles), report);
            writeLoginFailures(new SheetWriter(workbook.createSheet(SHEET_LOGIN_FAILURES), styles), report);
            writeDailyActivity(new SheetWriter(workbook.createSheet(SHEET_DAILY_ACTIVITY), styles), report);
            writeIncidentActions(new SheetWriter(workbook.createSheet(SHEET_INCIDENT_ACTIONS), styles), report);
            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            log.error("User analytics: failed to write workbook for week {}", report.getWeekStartDate(), e);
            throw new CustomException("USER_ANALYTICS_EXCEL_ERROR", "Failed to generate the user analytics workbook");
        }
    }

    private void writeSummary(SheetWriter writer, UserAnalyticsReport report) {
        writeHeading(writer, report, "Platform usage summary");
        writer.headerRow(List.of("Metric", "This week", "Last week", "Change"));

        RoleActivity current = report.getCurrent().getPlatform();
        RoleActivity previous = report.getPrevious().getPlatform();
        countRow(writer, "Login attempts", current.loginAttempts(), previous.loginAttempts());
        countRow(writer, "Successful logins", current.getLogins(), previous.getLogins());
        countRow(writer, "Failed logins", current.getFailedLogins(), previous.getFailedLogins());

        Row rate = writer.row();
        writer.label(rate, 0, "Login success rate");
        Double currentRate = successRate(current);
        Double previousRate = successRate(previous);
        writer.percent(rate, 1, currentRate);
        writer.percent(rate, 2, previousRate);
        writer.text(rate, 3, currentRate == null || previousRate == null ? NOT_APPLICABLE
                : String.format(Locale.ENGLISH, "%+.1f pp", currentRate - previousRate));

        countRow(writer, "Unique users logged in", current.getUniqueLoggedIn(), previous.getUniqueLoggedIn());
        countRow(writer, "Weekly active users (login or ticket action)", current.getActiveUsers(), previous.getActiveUsers());
        countRow(writer, "Incident actions", current.getIncidentActions(), previous.getIncidentActions());
        countRow(writer, "Tickets raised", current.getTicketsRaised(), previous.getTicketsRaised());

        RegisteredUsers registered = report.registeredTotal();
        currentOnlyRow(writer, "Registered users", registered.getRegistered());
        currentOnlyRow(writer, "Never logged in", registered.getNeverLoggedIn());

        for (String metric : List.of("Total visits", "Unique visitors", "Login page views", "Mobile vs desktop visits")) {
            Row row = writer.row();
            writer.label(row, 0, metric);
            writer.text(row, 1, NOT_CAPTURED);
        }
        writer.finish();
    }

    private void writeByRole(SheetWriter writer, UserAnalyticsReport report) {
        writeHeading(writer, report, "Usage by role");
        writer.headerRow(List.of("Role", "Registered", "Unique logged in", "Never logged in", "Logins", "Failed logins",
                "DAU avg", "DAU peak", "WAU", "MAU", "Mobile users", "Tablet users", "Desktop users", "Incident actions",
                "Last login ≤7 days", "Last login 8–30 days", "Last login >30 days"));

        PeriodActivity current = report.getCurrent();
        for (String persona : PERSONAS) {
            Map<LocalDate, Long> daily = current.role(persona).getDailyActiveUsers();
            roleRow(writer, PERSONA_LABELS.get(persona), false, report.registered(persona), current.role(persona), daily,
                    report.getMonthlyActiveByRole().getOrDefault(persona, 0L), report.getDaysCovered());
        }
        Map<LocalDate, Long> totalDaily = new HashMap<>();
        current.getDaily().forEach((date, day) -> totalDaily.put(date, day.getActiveUsers()));
        RoleActivity platform = current.getPlatform();
        roleRow(writer, TOTAL, true, report.registeredTotal(), platform, totalDaily, report.getMonthlyActiveTotal(),
                report.getDaysCovered());

        writer.blankRow();
        writer.note("Mobile / tablet / desktop users: distinct users by the device of their logins this week.");
        writer.note("MAU: distinct users with a login or ticket action in the 30 days ending with the week.");
        writer.note("Last login buckets cover registered users who logged in at least once.");
        writer.finish();
    }

    private void roleRow(SheetWriter writer, String label, boolean total, RegisteredUsers registered, RoleActivity activity,
                         Map<LocalDate, Long> dailyActive, long monthlyActive, int daysCovered) {
        Row row = writer.row();
        writer.label(row, 0, label);
        int column = 1;
        writer.number(row, column++, registered.getRegistered());
        writer.number(row, column++, activity.getUniqueLoggedIn());
        writer.number(row, column++, registered.getNeverLoggedIn());
        writer.number(row, column++, activity.getLogins());
        writer.number(row, column++, activity.getFailedLogins());
        long dauSum = dailyActive.values().stream().mapToLong(Long::longValue).sum();
        writer.decimal(row, column++, daysCovered == 0 ? 0 : (double) dauSum / daysCovered);
        writer.number(row, column++, dailyActive.values().stream().mapToLong(Long::longValue).max().orElse(0));
        writer.number(row, column++, activity.getActiveUsers());
        writer.number(row, column++, monthlyActive);
        writer.number(row, column++, activity.getUsersByDevice().getOrDefault(DEVICE_MOBILE, 0L));
        writer.number(row, column++, activity.getUsersByDevice().getOrDefault(DEVICE_TABLET, 0L));
        writer.number(row, column++, activity.getUsersByDevice().getOrDefault(DEVICE_DESKTOP, 0L));
        writer.number(row, column++, activity.getIncidentActions());
        writer.number(row, column++, registered.getLoggedInLast7Days());
        writer.number(row, column++, registered.getLoggedIn8To30Days());
        writer.number(row, column, registered.getLoggedInOver30Days());
        if (total) {
            writer.bold(row);
        }
    }

    private void writeLoginFailures(SheetWriter writer, UserAnalyticsReport report) {
        writeHeading(writer, report, "Login failures by reason");
        writer.headerRow(headersWithRoles("Reason", "Total", "Share"));

        PeriodActivity current = report.getCurrent();
        Set<String> reasons = new LinkedHashSet<>(FAILURE_REASONS);
        PERSONAS.forEach(p -> reasons.addAll(current.role(p).getFailuresByReason().keySet()));
        long allFailures = current.getPlatform().getFailedLogins();

        for (String reason : reasons) {
            Row row = writer.row();
            writer.label(row, 0, FAILURE_REASON_LABELS.getOrDefault(reason, reason));
            long total = 0;
            int column = 1;
            for (String persona : PERSONAS) {
                long count = current.role(persona).getFailuresByReason().getOrDefault(reason, 0L);
                writer.number(row, column++, count);
                total += count;
            }
            writer.number(row, column++, total);
            writer.percent(row, column, allFailures == 0 ? null : total * 100.0 / allFailures);
        }
        writer.blankRow();
        writer.note("Failed attempts with an unknown username are not recorded.");
        writer.finish();
    }

    private void writeDailyActivity(SheetWriter writer, UserAnalyticsReport report) {
        writeHeading(writer, report, "Daily activity");
        List<String> headers = new ArrayList<>(List.of("Date", "Successful logins", "Failed logins", "DAU total"));
        PERSONAS.forEach(p -> headers.add("DAU " + PERSONA_LABELS.get(p).toLowerCase(Locale.ENGLISH)));
        headers.addAll(List.of("Tickets raised", "Other incident actions"));
        writer.headerRow(headers);

        PeriodActivity current = report.getCurrent();
        for (int offset = 0; offset < report.getDaysCovered(); offset++) {
            LocalDate date = report.getWeekStartDate().plusDays(offset);
            DailyActivity day = current.getDaily().getOrDefault(date, new DailyActivity());
            Row row = writer.row();
            writer.label(row, 0, date.format(DAY_FORMAT));
            int column = 1;
            writer.number(row, column++, day.getLogins());
            writer.number(row, column++, day.getFailedLogins());
            writer.number(row, column++, day.getActiveUsers());
            for (String persona : PERSONAS) {
                writer.number(row, column++, current.role(persona).getDailyActiveUsers().getOrDefault(date, 0L));
            }
            writer.number(row, column++, day.getTicketsRaised());
            writer.number(row, column, day.getIncidentActions() - day.getTicketsRaised());
        }
        writer.finish();
    }

    private void writeIncidentActions(SheetWriter writer, UserAnalyticsReport report) {
        writeHeading(writer, report, "Incident actions by role");
        writer.headerRow(headersWithRoles("Action", "Total"));

        PeriodActivity current = report.getCurrent();
        Map<String, Long> totals = new HashMap<>();
        PERSONAS.forEach(p -> current.role(p).getActionsByAction().forEach((action, count) -> totals.merge(action, count, Long::sum)));
        List<String> actions = new ArrayList<>(totals.keySet());
        actions.sort(Comparator.comparing((String a) -> totals.get(a)).reversed().thenComparing(Comparator.naturalOrder()));

        long[] columnTotals = new long[PERSONAS.size() + 1];
        for (String action : actions) {
            Row row = writer.row();
            writer.label(row, 0, action);
            for (int i = 0; i < PERSONAS.size(); i++) {
                long count = current.role(PERSONAS.get(i)).getActionsByAction().getOrDefault(action, 0L);
                writer.number(row, i + 1, count);
                columnTotals[i] += count;
            }
            writer.number(row, PERSONAS.size() + 1, totals.get(action));
            columnTotals[PERSONAS.size()] += totals.get(action);
        }
        Row total = writer.row();
        writer.label(total, 0, TOTAL);
        for (int i = 0; i < columnTotals.length; i++) {
            writer.number(total, i + 1, columnTotals[i]);
        }
        writer.bold(total);
        writer.blankRow();
        writer.note("CREATE is a ticket being raised. Tickets raised by the IVR or RMS system accounts are not included.");
        writer.finish();
    }

    private void writeHeading(SheetWriter writer, UserAnalyticsReport report, String title) {
        writer.title("SETU4Livelihoods — " + title);
        writer.labelled("Week", report.getWeekStartDate().format(DATE_FORMAT) + " to " + report.getWeekEndDate().format(DATE_FORMAT)
                + (report.isPartialWeek() ? " (week in progress)" : ""));
        writer.blankRow();
    }

    private void countRow(SheetWriter writer, String label, long current, long previous) {
        Row row = writer.row();
        writer.label(row, 0, label);
        writer.number(row, 1, current);
        writer.number(row, 2, previous);
        writer.percent(row, 3, UserAnalyticsReport.growthPercent(current, previous));
    }

    private void currentOnlyRow(SheetWriter writer, String label, long current) {
        Row row = writer.row();
        writer.label(row, 0, label);
        writer.number(row, 1, current);
        writer.text(row, 2, NOT_APPLICABLE);
        writer.text(row, 3, NOT_APPLICABLE);
    }

    private static Double successRate(RoleActivity activity) {
        long attempts = activity.loginAttempts();
        return attempts == 0 ? null : activity.getLogins() * 100.0 / attempts;
    }

    private static List<String> headersWithRoles(String first, String... trailing) {
        List<String> headers = new ArrayList<>();
        headers.add(first);
        PERSONAS.forEach(p -> headers.add(PERSONA_LABELS.get(p)));
        headers.addAll(List.of(trailing));
        return headers;
    }

    /**
     * Writes one sheet top to bottom, tracking the widest text per column so {@link #finish()} can size columns
     * without {@code autoSizeColumn} (which needs AWT fonts the container may not have).
     */
    private static class SheetWriter {

        private static final int WIDTH_PADDING = 3;
        private static final int MIN_WIDTH = 10;
        private static final int MAX_WIDTH = 45;
        private static final int WIDTH_UNIT = 256;

        private final Sheet sheet;
        private final Styles styles;
        private final Map<Integer, Integer> widestByColumn = new HashMap<>();
        private int rowIndex;

        SheetWriter(Sheet sheet, Styles styles) {
            this.sheet = sheet;
            this.styles = styles;
        }

        Row row() {
            return sheet.createRow(rowIndex++);
        }

        void blankRow() {
            rowIndex++;
        }

        void title(String text) {
            Cell cell = row().createCell(0);
            cell.setCellValue(text);
            cell.setCellStyle(styles.title);
        }

        void note(String text) {
            Cell cell = row().createCell(0);
            cell.setCellValue(text);
            cell.setCellStyle(styles.note);
        }

        void labelled(String label, String value) {
            Row row = row();
            label(row, 0, label);
            row.createCell(1).setCellValue(value);
        }

        void headerRow(List<String> headers) {
            Row row = row();
            for (int column = 0; column < headers.size(); column++) {
                Cell cell = row.createCell(column);
                cell.setCellValue(headers.get(column));
                cell.setCellStyle(styles.header);
                measure(column, headers.get(column));
            }
            sheet.createFreezePane(1, row.getRowNum() + 1);
        }

        void label(Row row, int column, String value) {
            Cell cell = row.createCell(column);
            cell.setCellValue(value);
            cell.setCellStyle(styles.label);
            measure(column, value);
        }

        void text(Row row, int column, String value) {
            Cell cell = row.createCell(column);
            cell.setCellValue(value);
            cell.setCellStyle(styles.number);
            measure(column, value);
        }

        void number(Row row, int column, long value) {
            Cell cell = row.createCell(column);
            cell.setCellValue(value);
            cell.setCellStyle(styles.number);
            measure(column, Long.toString(value));
        }

        void decimal(Row row, int column, double value) {
            Cell cell = row.createCell(column);
            cell.setCellValue(Math.round(value * 10) / 10.0);
            cell.setCellStyle(styles.decimal);
            measure(column, String.format(Locale.ENGLISH, "%.1f", value));
        }

        /** Null (undefined) renders as N/A rather than zero. */
        void percent(Row row, int column, Double value) {
            if (value == null) {
                text(row, column, NOT_APPLICABLE);
                return;
            }
            Cell cell = row.createCell(column);
            cell.setCellValue(value);
            cell.setCellStyle(styles.percent);
            measure(column, String.format(Locale.ENGLISH, "%.1f%%", value));
        }

        void bold(Row row) {
            row.forEach(cell -> {
                CellStyle base = cell.getCellStyle();
                cell.setCellStyle(base == styles.percent ? styles.boldPercent
                        : base == styles.decimal ? styles.boldDecimal : styles.boldNumber);
            });
            row.getCell(0).setCellStyle(styles.label);
        }

        private void measure(int column, String text) {
            if (text != null) {
                widestByColumn.merge(column, text.length(), Math::max);
            }
        }

        void finish() {
            widestByColumn.forEach((column, widest) ->
                    sheet.setColumnWidth(column, Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, widest + WIDTH_PADDING)) * WIDTH_UNIT));
        }
    }

    /** Cell styles are workbook-scoped and capped, so they are created once and shared. */
    private static class Styles {

        private final CellStyle title;
        private final CellStyle note;
        private final CellStyle header;
        private final CellStyle label;
        private final CellStyle number;
        private final CellStyle decimal;
        private final CellStyle percent;
        private final CellStyle boldNumber;
        private final CellStyle boldDecimal;
        private final CellStyle boldPercent;

        Styles(Workbook workbook) {
            Font bold = workbook.createFont();
            bold.setBold(true);
            Font titleFont = workbook.createFont();
            titleFont.setBold(true);
            titleFont.setFontHeightInPoints((short) 14);
            Font italic = workbook.createFont();
            italic.setItalic(true);

            title = workbook.createCellStyle();
            title.setFont(titleFont);

            note = workbook.createCellStyle();
            note.setFont(italic);

            header = workbook.createCellStyle();
            header.setFont(bold);
            header.setFillForegroundColor(IndexedColors.LIGHT_GREEN.getIndex());
            header.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            header.setAlignment(HorizontalAlignment.CENTER);
            header.setWrapText(true);
            header.setBorderBottom(BorderStyle.THIN);

            label = workbook.createCellStyle();
            label.setFont(bold);

            short decimalFormat = workbook.createDataFormat().getFormat("0.0");
            short percentFormat = workbook.createDataFormat().getFormat(PERCENT_FORMAT);

            number = rightAligned(workbook, null, null);
            decimal = rightAligned(workbook, null, decimalFormat);
            percent = rightAligned(workbook, null, percentFormat);
            boldNumber = rightAligned(workbook, bold, null);
            boldDecimal = rightAligned(workbook, bold, decimalFormat);
            boldPercent = rightAligned(workbook, bold, percentFormat);
        }

        private static CellStyle rightAligned(Workbook workbook, Font font, Short format) {
            CellStyle style = workbook.createCellStyle();
            style.setAlignment(HorizontalAlignment.RIGHT);
            if (font != null) {
                style.setFont(font);
            }
            if (format != null) {
                style.setDataFormat(format);
            }
            return style;
        }
    }
}
