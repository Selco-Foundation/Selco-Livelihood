package org.egov.im.repository.rowmapper;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.im.web.models.AuditDetails;
import org.egov.im.web.models.ivr.UnregisteredRequest;
import org.egov.tracer.model.CustomException;
import org.postgresql.util.PGobject;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.io.IOException;
import java.sql.ResultSet;
import java.sql.SQLException;

@Repository
public class UnregisteredRequestRowMapper implements RowMapper<UnregisteredRequest> {

    private final ObjectMapper mapper;

    public UnregisteredRequestRowMapper(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public UnregisteredRequest mapRow(ResultSet rs, int rowNum) throws SQLException {
        AuditDetails auditDetails = AuditDetails.builder()
                .createdBy(rs.getString("createdby"))
                .createdTime(getLong(rs, "createdtime"))
                .lastModifiedBy(rs.getString("lastmodifiedby"))
                .lastModifiedTime(getLong(rs, "lastmodifiedtime"))
                .build();

        return UnregisteredRequest.builder()
                .id(rs.getString("id"))
                .tenantId(rs.getString("tenant_id"))
                .callId(rs.getString("call_id"))
                .phoneNumber(rs.getString("phone_number"))
                .enteredPhoneNumber(rs.getString("entered_phone_number"))
                .knowsSelco((Boolean) rs.getObject("knows_selco"))
                .language(rs.getString("language"))
                .pincode(rs.getString("pincode"))
                .state(rs.getString("state"))
                .district(rs.getString("district"))
                .postalResponse(getJson(rs, "postal_response"))
                .recordingFileStoreId(rs.getString("recording_filestore_id"))
                .transcriptOriginal(rs.getString("transcript_original"))
                .transcriptEnglish(rs.getString("transcript_english"))
                .status(rs.getString("status"))
                .failureReason(rs.getString("failure_reason"))
                .auditDetails(auditDetails)
                .build();
    }

    private Long getLong(ResultSet rs, String column) throws SQLException {
        long value = rs.getLong(column);
        return rs.wasNull() ? null : value;
    }

    private JsonNode getJson(ResultSet rs, String column) throws SQLException {
        PGobject pgObj = (PGobject) rs.getObject(column);
        if (pgObj == null || pgObj.getValue() == null) {
            return null;
        }
        try {
            return mapper.readTree(pgObj.getValue());
        } catch (IOException e) {
            throw new CustomException("PARSING_ERROR", "Failed to parse " + column);
        }
    }
}
