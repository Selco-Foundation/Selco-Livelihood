package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class CenterMappingResponse {

    @JsonProperty("list")
    private List<CenterMapping> list;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class CenterMapping {
        @JsonProperty("centerId")
        private String centerId;

        /** Livelihood: the end user's MIS id (facility additionalDetails.misId); "na" or blank when unknown. */
        @JsonProperty("HFRID")
        private String hfrid;

        @JsonProperty("NIN")
        private String nin;

        @JsonProperty("health_center_name")
        private String healthCenterName;

        /** Livelihood: the end user's MIS id; preferred over HFRID when sent. */
        @JsonProperty("end_user_id")
        private String endUserId;

        @JsonProperty("end_user_name")
        private String endUserName;

        /** Livelihood: the end user's mobile, matched to the facility PoC phone when the MIS id matches nothing. */
        @JsonProperty("end_user_phone")
        private String endUserPhone;
    }
}

