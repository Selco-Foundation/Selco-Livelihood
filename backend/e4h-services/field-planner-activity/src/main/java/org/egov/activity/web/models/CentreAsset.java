package org.egov.activity.web.models;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** One asset (activity facility row) on a centre card. The full record is still read with _search ids=[...]. */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class CentreAsset {

    private String activityFacilityId;

    private String componentType;

    private Integer componentSequence;

    private String assetName;

    private String systemType;

    private Double systemCapacityKwp;

    private String status;

    /** The field plan start date (scheduledAt). */
    private Long startDate;

    private Long lastModifiedTime;

    /** Set only for a rejected asset: the latest review and its section comments. */
    private Rejection rejection;

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    @Builder
    public static class Rejection {

        private Long date;

        /** As in _search transactions: one per rejected section (assetType + message). */
        private List<Comment> comments;
    }
}
