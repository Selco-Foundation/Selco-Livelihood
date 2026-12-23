package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;
import java.util.Map;

import static org.egov.activity.util.ActivityConstants.APPROVED_BY_QC_SPOC;
import static org.egov.activity.util.ActivityConstants.ASSIGNED_TO_FIELD_STAFF;
import static org.egov.activity.util.ActivityConstants.REJECTED_BY_QC_SPOC;
import static org.egov.activity.util.ActivityConstants.SUBMITTED_BY_FIELD_STAFF;

/** Installation counts for the app's home tabs: one number per tab, counted in assets. */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ActivitySummaryResponse {

    /** The statuses the tabs show, so the summary counts only these. */
    public static final List<String> STATUSES = List.of(ASSIGNED_TO_FIELD_STAFF, SUBMITTED_BY_FIELD_STAFF, REJECTED_BY_QC_SPOC, APPROVED_BY_QC_SPOC);

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    private int assigned;

    private int pendingApproval;

    private int rejected;

    private int approved;

    /** Status totals to tab counts; a status with no rows is 0. */
    public static ActivitySummaryResponse of(ResponseInfo responseInfo, Map<String, Integer> totals) {
        return ActivitySummaryResponse.builder()
                .responseInfo(responseInfo)
                .assigned(totals.getOrDefault(ASSIGNED_TO_FIELD_STAFF, 0))
                .pendingApproval(totals.getOrDefault(SUBMITTED_BY_FIELD_STAFF, 0))
                .rejected(totals.getOrDefault(REJECTED_BY_QC_SPOC, 0))
                .approved(totals.getOrDefault(APPROVED_BY_QC_SPOC, 0))
                .build();
    }
}
