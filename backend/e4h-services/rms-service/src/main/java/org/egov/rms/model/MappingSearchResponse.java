package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

/** RMS devices and the livelihood facility each was matched to, or why it was not. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MappingSearchResponse {

    @JsonProperty("totalCount")
    private long totalCount;

    @JsonProperty("mappings")
    private List<Item> mappings;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Item {
        @JsonProperty("centerId")
        private String centerId;

        /** The name the RMS vendor has for the device's site. */
        @JsonProperty("vendorSiteName")
        private String vendorSiteName;

        /** The HFRID value the RMS vendor sent, as received (the MIS id, or e.g. "na"). */
        @JsonProperty("vendorMisId")
        private String vendorMisId;

        /** The MIS id of the matched facility; null when there is no match. */
        @JsonProperty("misId")
        private String misId;

        @JsonProperty("facilityId")
        private String facilityId;

        @JsonProperty("matchStatus")
        private String matchStatus;

        @JsonProperty("matchedAt")
        private Instant matchedAt;

        @JsonProperty("lastSyncTime")
        private Instant lastSyncTime;
    }
}
