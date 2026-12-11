package org.egov.rms.repository;

import lombok.extern.slf4j.Slf4j;
import org.egov.rms.model.CenterIdToHfrIdMapping;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Repository
public class CenterIdMappingRepository {

    private final JdbcTemplate jdbcTemplate;

    public CenterIdMappingRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Saves or updates a center ID to HFR ID mapping
     */
    public void saveOrUpdateMapping(CenterIdToHfrIdMapping mapping) {
        String sql = "INSERT INTO center_id_to_hfr_id_mapping " +
                "(id, center_id, device_id, device_instance_id, hfr_id, nin_id, facility_name, " +
                "is_active, last_sync_time, last_validated_at, created_at, updated_at, " +
                "mis_id, facility_id, match_status, matched_at, end_user_id, end_user_phone) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
                "ON CONFLICT (center_id) DO UPDATE SET " +
                "mis_id = EXCLUDED.mis_id, " +
                "facility_id = EXCLUDED.facility_id, " +
                "match_status = EXCLUDED.match_status, " +
                "matched_at = EXCLUDED.matched_at, " +
                "device_id = EXCLUDED.device_id, " +
                "device_instance_id = EXCLUDED.device_instance_id, " +
                "hfr_id = EXCLUDED.hfr_id, " +
                "nin_id = EXCLUDED.nin_id, " +
                "end_user_id = EXCLUDED.end_user_id, " +
                "end_user_phone = EXCLUDED.end_user_phone, " +
                "facility_name = EXCLUDED.facility_name, " +
                "is_active = EXCLUDED.is_active, " +
                "last_sync_time = EXCLUDED.last_sync_time, " +
                "last_validated_at = EXCLUDED.last_validated_at, " +
                "updated_at = CURRENT_TIMESTAMP";

        String id = mapping.getId() != null ? mapping.getId() : UUID.randomUUID().toString();
        Instant now = Instant.now();

        jdbcTemplate.update(sql,
                id,
                mapping.getCenterId(),
                mapping.getDeviceId(),
                mapping.getDeviceInstanceId(),
                mapping.getHfrId(),
                mapping.getNinId(),
                mapping.getFacilityName(),
                mapping.getIsActive() != null ? mapping.getIsActive() : true,
                mapping.getLastSyncTime() != null ? Timestamp.from(mapping.getLastSyncTime()) : Timestamp.from(now),
                mapping.getLastValidatedAt() != null ? Timestamp.from(mapping.getLastValidatedAt()) : null,
                mapping.getCreatedAt() != null ? Timestamp.from(mapping.getCreatedAt()) : Timestamp.from(now),
                Timestamp.from(now),
                mapping.getMisId(),
                mapping.getFacilityId(),
                mapping.getMatchStatus(),
                mapping.getMatchedAt() != null ? Timestamp.from(mapping.getMatchedAt()) : null,
                mapping.getEndUserId(),
                mapping.getEndUserPhone()
        );
    }

    /** Livelihood: records a device's facility match (or why there is none) after re-checking it. */
    public void updateFacilityMatch(String centerId, String misId, String facilityId, String matchStatus) {
        String sql = "UPDATE center_id_to_hfr_id_mapping " +
                "SET mis_id = ?, facility_id = ?, match_status = ?, matched_at = CURRENT_TIMESTAMP, " +
                "last_validated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP " +
                "WHERE center_id = ?";
        jdbcTemplate.update(sql, misId, facilityId, matchStatus, centerId);
    }

    /** Livelihood: the facility an active device is matched to. */
    public Optional<String> findFacilityIdByCenterId(String centerId) {
        String sql = "SELECT facility_id FROM center_id_to_hfr_id_mapping " +
                "WHERE center_id = ? AND is_active = true AND facility_id IS NOT NULL";
        List<String> results = jdbcTemplate.query(sql, (rs, rowNum) -> rs.getString("facility_id"), centerId);
        return results.isEmpty() ? Optional.empty() : Optional.ofNullable(results.get(0));
    }

    /** Device mappings, optionally only those with the given match statuses, by device. */
    public List<CenterIdToHfrIdMapping> searchMappings(List<String> matchStatuses, int offset, int limit) {
        StringBuilder sql = new StringBuilder("SELECT * FROM center_id_to_hfr_id_mapping WHERE is_active = true");
        List<Object> args = new ArrayList<>();
        appendMatchStatusFilter(sql, args, matchStatuses);
        sql.append(" ORDER BY center_id OFFSET ? LIMIT ?");
        args.add(offset);
        args.add(limit);
        return jdbcTemplate.query(sql.toString(), new MappingRowMapper(), args.toArray());
    }

    public long countMappings(List<String> matchStatuses) {
        StringBuilder sql = new StringBuilder("SELECT COUNT(*) FROM center_id_to_hfr_id_mapping WHERE is_active = true");
        List<Object> args = new ArrayList<>();
        appendMatchStatusFilter(sql, args, matchStatuses);
        Long count = jdbcTemplate.queryForObject(sql.toString(), Long.class, args.toArray());
        return count == null ? 0L : count;
    }

    private static void appendMatchStatusFilter(StringBuilder sql, List<Object> args, List<String> matchStatuses) {
        if (matchStatuses == null || matchStatuses.isEmpty()) {
            return;
        }
        sql.append(" AND match_status IN (")
                .append(String.join(", ", Collections.nCopies(matchStatuses.size(), "?")))
                .append(")");
        args.addAll(matchStatuses);
    }

    /**
     * Finds HFR ID by Center ID
     */
    public Optional<String> findCenterIdByHfrId(String hfrId) {
        String sql = "SELECT center_id FROM center_id_to_hfr_id_mapping "
                + "WHERE hfr_id = ? AND is_active = true LIMIT 1";
        List<String> results = jdbcTemplate.query(sql,
                (rs, rowNum) -> rs.getString("center_id"),
                hfrId);
        return results.isEmpty() ? Optional.empty() : Optional.ofNullable(results.get(0));
    }

    public Optional<String> findHfrIdByCenterId(String centerId) {
        String sql = "SELECT hfr_id FROM center_id_to_hfr_id_mapping " +
                "WHERE center_id = ? AND is_active = true";

        List<String> results = jdbcTemplate.query(sql,
                (rs, rowNum) -> rs.getString("hfr_id"),
                centerId);

        return results.isEmpty() ? Optional.empty() : Optional.ofNullable(results.get(0));
    }

    /**
     * Finds mapping by Center ID
     */
    public Optional<CenterIdToHfrIdMapping> findByCenterId(String centerId) {
        String sql = "SELECT * FROM center_id_to_hfr_id_mapping WHERE center_id = ?";

        List<CenterIdToHfrIdMapping> mappings = jdbcTemplate.query(sql, new MappingRowMapper(), centerId);

        return mappings.isEmpty() ? Optional.empty() : Optional.of(mappings.get(0));
    }

    /**
     * Finds all active mappings that need validation (older than 7 days)
     */
    public List<CenterIdToHfrIdMapping> findMappingsNeedingValidation(int daysOld) {
        String sql = "SELECT * FROM center_id_to_hfr_id_mapping " +
                "WHERE is_active = true " +
                "AND (last_validated_at IS NULL OR last_validated_at < NOW() - INTERVAL '" + daysOld + " days') " +
                "ORDER BY last_validated_at NULLS FIRST";

        return jdbcTemplate.query(sql, new MappingRowMapper());
    }

    /**
     * Updates validation timestamp
     */
    public void updateValidationTimestamp(String centerId) {
        String sql = "UPDATE center_id_to_hfr_id_mapping " +
                "SET last_validated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP " +
                "WHERE center_id = ?";

        jdbcTemplate.update(sql, centerId);
    }

    /**
     * Marks mapping as inactive
     */
    public void markInactive(String centerId) {
        String sql = "UPDATE center_id_to_hfr_id_mapping " +
                "SET is_active = false, updated_at = CURRENT_TIMESTAMP " +
                "WHERE center_id = ?";

        jdbcTemplate.update(sql, centerId);
    }

    /**
     * Gets all active mappings
     */
    public List<CenterIdToHfrIdMapping> getAllActiveMappings() {
        String sql = "SELECT * FROM center_id_to_hfr_id_mapping WHERE is_active = true";
        return jdbcTemplate.query(sql, new MappingRowMapper());
    }

    /**
     * RowMapper for CenterIdToHfrIdMapping
     */
    private static class MappingRowMapper implements RowMapper<CenterIdToHfrIdMapping> {
        @Override
        public CenterIdToHfrIdMapping mapRow(ResultSet rs, int rowNum) throws SQLException {
            return CenterIdToHfrIdMapping.builder()
                    .id(rs.getString("id"))
                    .centerId(rs.getString("center_id"))
                    .deviceId(rs.getString("device_id"))
                    .deviceInstanceId(rs.getString("device_instance_id"))
                    .hfrId(rs.getString("hfr_id"))
                    .ninId(rs.getString("nin_id"))
                    .facilityName(rs.getString("facility_name"))
                    .endUserId(rs.getString("end_user_id"))
                    .endUserPhone(rs.getString("end_user_phone"))
                    .isActive(rs.getBoolean("is_active"))
                    .lastSyncTime(rs.getTimestamp("last_sync_time") != null ?
                            rs.getTimestamp("last_sync_time").toInstant() : null)
                    .lastValidatedAt(rs.getTimestamp("last_validated_at") != null ?
                            rs.getTimestamp("last_validated_at").toInstant() : null)
                    .createdAt(rs.getTimestamp("created_at") != null ?
                            rs.getTimestamp("created_at").toInstant() : null)
                    .updatedAt(rs.getTimestamp("updated_at") != null ?
                            rs.getTimestamp("updated_at").toInstant() : null)
                    .misId(rs.getString("mis_id"))
                    .facilityId(rs.getString("facility_id"))
                    .matchStatus(rs.getString("match_status"))
                    .matchedAt(rs.getTimestamp("matched_at") != null ?
                            rs.getTimestamp("matched_at").toInstant() : null)
                    .build();
        }
    }
}

