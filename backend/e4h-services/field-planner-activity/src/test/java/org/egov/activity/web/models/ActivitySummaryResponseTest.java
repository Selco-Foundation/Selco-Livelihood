package org.egov.activity.web.models;

import org.egov.common.contract.response.ResponseInfo;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;

class ActivitySummaryResponseTest {

    @Test
    void eachStatusGoesToItsTab() {
        ResponseInfo info = new ResponseInfo();
        ActivitySummaryResponse r = ActivitySummaryResponse.of(info, Map.of(
                "ASSIGNED_TO_FIELD_STAFF", 20, "SUBMITTED_BY_FIELD_STAFF", 5, "REJECTED_BY_QC_SPOC", 2, "APPROVED_BY_QC_SPOC", 51));

        assertSame(info, r.getResponseInfo());
        assertEquals(List.of(20, 5, 2, 51), List.of(r.getAssigned(), r.getPendingApproval(), r.getRejected(), r.getApproved()));
    }

    @Test
    void aStatusWithNoRowsIsZero() {
        ActivitySummaryResponse r = ActivitySummaryResponse.of(null, Map.of("APPROVED_BY_QC_SPOC", 3));

        assertEquals(List.of(0, 0, 0, 3), List.of(r.getAssigned(), r.getPendingApproval(), r.getRejected(), r.getApproved()));
    }

    @Test
    void countsOnlyTheFourTabStatuses() {
        assertEquals(List.of("ASSIGNED_TO_FIELD_STAFF", "SUBMITTED_BY_FIELD_STAFF", "REJECTED_BY_QC_SPOC", "APPROVED_BY_QC_SPOC"),
                ActivitySummaryResponse.STATUSES);
    }
}
