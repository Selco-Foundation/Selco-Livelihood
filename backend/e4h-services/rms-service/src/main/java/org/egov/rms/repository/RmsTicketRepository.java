package org.egov.rms.repository;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** RMS tickets raised for livelihood end users (rms_livelihood_ticket): audit and the one-open-ticket check. */
@Repository
public class RmsTicketRepository {

    private final JdbcTemplate jdbcTemplate;

    public RmsTicketRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RmsTicketRecord {
        private String tenantId;
        private String facilityId;
        private String centerId;
        private String assetId;
        private String subAssetType;
        private String issueSubType;
        /** JSON of the readings that met the rule. */
        private String triggerValues;
        private String lastSyncTime;
        private Instant evaluatedAt;
        private String ticketId;
    }

    public void insert(RmsTicketRecord record) {
        jdbcTemplate.update("INSERT INTO rms_livelihood_ticket (id, tenant_id, facility_id, center_id, asset_id, "
                        + "sub_asset_type, issue_sub_type, trigger_values, last_sync_time, evaluated_at, ticket_id, "
                        + "ticket_open) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)",
                UUID.randomUUID().toString(), record.getTenantId(), record.getFacilityId(), record.getCenterId(),
                record.getAssetId(), record.getSubAssetType(), record.getIssueSubType(), record.getTriggerValues(),
                record.getLastSyncTime(), Timestamp.from(record.getEvaluatedAt()), record.getTicketId());
    }

    /** RMS tickets of the end user that were open when last checked. */
    public List<String> findOpenTicketIds(String facilityId) {
        return jdbcTemplate.queryForList("SELECT ticket_id FROM rms_livelihood_ticket "
                + "WHERE facility_id = ? AND ticket_open = TRUE ORDER BY evaluated_at DESC", String.class, facilityId);
    }

    public void markClosed(String ticketId) {
        jdbcTemplate.update("UPDATE rms_livelihood_ticket SET ticket_open = FALSE, updated_at = CURRENT_TIMESTAMP "
                + "WHERE ticket_id = ?", ticketId);
    }
}
