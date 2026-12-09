package org.egov.rms.repository;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

/** Every RMS rule met in a livelihood run, with its outcome (rms_livelihood_alert). */
@Repository
public class RmsAlertRepository {

    private static final int DETAIL_MAX_LENGTH = 1000;

    private final JdbcTemplate jdbcTemplate;

    public RmsAlertRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RmsAlertRecord {
        private String tenantId;
        private String centerId;
        private String facilityId;
        private String assetId;
        private String subAssetType;
        private String issueSubType;
        /** JSON of the readings that met the rule. */
        private String triggerValues;
        private String lastSyncTime;
        private Instant evaluatedAt;
        private String outcome;
        private String ticketId;
        /** Why no ticket was raised, when one wasn't. */
        private String detail;
    }

    public void insert(RmsAlertRecord record) {
        String detail = record.getDetail();
        if (detail != null && detail.length() > DETAIL_MAX_LENGTH) {
            detail = detail.substring(0, DETAIL_MAX_LENGTH);
        }
        jdbcTemplate.update("INSERT INTO rms_livelihood_alert (id, tenant_id, center_id, facility_id, asset_id, "
                        + "sub_asset_type, issue_sub_type, trigger_values, last_sync_time, evaluated_at, outcome, "
                        + "ticket_id, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                UUID.randomUUID().toString(), record.getTenantId(), record.getCenterId(), record.getFacilityId(),
                record.getAssetId(), record.getSubAssetType(), record.getIssueSubType(), record.getTriggerValues(),
                record.getLastSyncTime(), Timestamp.from(record.getEvaluatedAt()), record.getOutcome(),
                record.getTicketId(), detail);
    }
}
