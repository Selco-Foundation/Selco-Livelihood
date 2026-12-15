package org.selco.e4h.service;

import lombok.RequiredArgsConstructor;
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
import org.selco.e4h.config.UserAnalyticsProperties;
import org.selco.e4h.web.models.analytics.PeriodActivity;
import org.selco.e4h.web.models.analytics.RegisteredUsers;
import org.selco.e4h.web.models.analytics.RoleActivity;
import org.selco.e4h.web.models.analytics.UserAnalyticsReport;
import org.selco.e4h.web.models.analytics.VendorActivity;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import static org.selco.e4h.util.UserAnalyticsConstants.ENTRY_CHANNELS;
import static org.selco.e4h.util.UserAnalyticsConstants.ENTRY_CHANNEL_LABELS;
import static org.selco.e4h.util.UserAnalyticsConstants.NOT_APPLICABLE;
import static org.selco.e4h.util.UserAnalyticsConstants.PERSONAS;
import static org.selco.e4h.util.UserAnalyticsConstants.PERSONA_LABELS;
import static org.selco.e4h.util.UserAnalyticsConstants.SHEET_BY_ROLE;
import static org.selco.e4h.util.UserAnalyticsConstants.SHEET_SUMMARY;
import static org.selco.e4h.util.UserAnalyticsConstants.SHEET_TICKETS;
import static org.selco.e4h.util.UserAnalyticsConstants.SHEET_VENDORS;

/**
 * Renders a {@link UserAnalyticsReport} as an xlsx workbook: Summary, By role, Tickets (raised by source) and
 * Most active vendors.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserAnalyticsExcelService {

    private static final String TOTAL = "Total";
    private static final String PERCENT_FORMAT = "0.0\"%\"";
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter DATE_TIME_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy HH:mm", Locale.ENGLISH);

    private final UserAnalyticsProperties properties;

    public byte[] generate(UserAnalyticsReport report) {
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Styles styles = new Styles(workbook);
            writeSummary(new SheetWriter(workbook.createSheet(SHEET_SUMMARY), styles), report);
            writeByRole(new SheetWriter(workbook.createSheet(SHEET_BY_ROLE), styles), report);
            writeTickets(new SheetWriter(workbook.createSheet(SHEET_TICKETS), styles), report);
            writeVendors(new SheetWriter(workbook.createSheet(SHEET_VENDORS), styles), report);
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
        countRow(writer, "Total logins", current.getLogins(), previous.getLogins());
        countRow(writer, "Unique users logged in", current.getUniqueLoggedIn(), previous.getUniqueLoggedIn());
        countRow(writer, "Failed logins", current.getFailedLogins(), previous.getFailedLogins());
        countRow(writer, "Total tickets raised", report.ticketsRaised(), report.getPreviousTicketsRaised());
        countRow(writer, "Ticket update actions", current.getTicketUpdates(), previous.getTicketUpdates());
        writer.finish();
    }

    private void writeByRole(SheetWriter writer, UserAnalyticsReport report) {
        writeHeading(writer, report, "Usage by role");
        writer.headerRow(List.of("Role", "Registered", "Logged in", "Didn't log in", "Total logins", "Unique users",
                "Failed logins", "Tickets created", "Update actions"));

        PeriodActivity current = report.getCurrent();
        for (String persona : PERSONAS) {
            roleRow(writer, PERSONA_LABELS.get(persona), report.registered(persona), current.role(persona));
        }
        Row total = roleRow(writer, TOTAL, report.registeredTotal(), current.getPlatform());
        writer.bold(total);

        writer.blankRow();
        writer.note("Registered: active HRMS users with the role, each counted once under their highest role.");
        writer.note("Logged in / didn't log in: registered users with / without a successful login this week.");
        writer.finish();
    }

    private Row roleRow(SheetWriter writer, String label, RegisteredUsers registered, RoleActivity activity) {
        Row row = writer.row();
        writer.label(row, 0, label);
        int column = 1;
        writer.number(row, column++, registered.getRegistered());
        writer.number(row, column++, registered.getLoggedIn());
        writer.number(row, column++, registered.notLoggedIn());
        writer.number(row, column++, activity.getLogins());
        writer.number(row, column++, activity.getUniqueLoggedIn());
        writer.number(row, column++, activity.getFailedLogins());
        writer.number(row, column++, activity.getTicketsCreated());
        writer.number(row, column, activity.getTicketUpdates());
        return row;
    }

    private void writeTickets(SheetWriter writer, UserAnalyticsReport report) {
        writeHeading(writer, report, "Tickets raised by source");
        writer.headerRow(List.of("Source", "Tickets"));

        Map<String, Long> bySource = report.getTicketsBySource();
        Set<String> sources = new LinkedHashSet<>(ENTRY_CHANNELS);
        sources.addAll(bySource.keySet());
        for (String source : sources) {
            long count = bySource.getOrDefault(source, 0L);
            if (count == 0 && !ENTRY_CHANNELS.contains(source)) {
                continue;
            }
            Row row = writer.row();
            writer.label(row, 0, ENTRY_CHANNEL_LABELS.getOrDefault(source, source));
            writer.number(row, 1, count);
        }
        Row total = writer.row();
        writer.label(total, 0, "Total raised");
        writer.number(total, 1, report.ticketsRaised());
        writer.bold(total);
        writer.finish();
    }

    private void writeVendors(SheetWriter writer, UserAnalyticsReport report) {
        writeHeading(writer, report, "Most active vendors");
        writer.headerRow(List.of("Rank", "Vendor user", "Username", "Actions taken", "Tickets acted on", "Last action"));

        ZoneId zone = ZoneId.of(properties.getZone());
        int rank = 1;
        for (VendorActivity vendor : report.getVendorActivity()) {
            Row row = writer.row();
            writer.number(row, 0, rank++);
            writer.label(row, 1, vendor.getName() != null ? vendor.getName() : "Not a registered vendor");
            writer.text(row, 2, vendor.getUserName() != null ? vendor.getUserName() : vendor.getUuid());
            writer.number(row, 3, vendor.getActions());
            writer.number(row, 4, vendor.getTickets());
            writer.text(row, 5, vendor.getLastAction() != null
                    ? vendor.getLastAction().atZone(zone).format(DATE_TIME_FORMAT) : NOT_APPLICABLE);
        }
        writer.blankRow();
        Row inactive = writer.row();
        writer.label(inactive, 1, "Registered vendors with no actions this week");
        writer.number(inactive, 3, report.getInactiveVendors());
        writer.blankRow();
        writer.note("Actions: workflow actions on existing tickets. Last action time is in " + zone.getId() + ".");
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
                cell.setCellStyle(base == styles.percent ? styles.boldPercent : styles.boldNumber);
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
        private final CellStyle percent;
        private final CellStyle boldNumber;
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

            short percentFormat = workbook.createDataFormat().getFormat(PERCENT_FORMAT);

            number = rightAligned(workbook, null, null);
            percent = rightAligned(workbook, null, percentFormat);
            boldNumber = rightAligned(workbook, bold, null);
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
