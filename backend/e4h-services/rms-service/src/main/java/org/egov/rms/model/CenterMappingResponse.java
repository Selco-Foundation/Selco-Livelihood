package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonAlias;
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

        @JsonProperty("HFRID")
        private String hfrid;

        @JsonProperty("NIN")
        private String nin;

        @JsonProperty("health_center_name")
        private String healthCenterName;

        /**
         * Livelihood: the end user's mobile number, used to match the device to their site (facility).
         * The vendor has not fixed the field name yet, so the likely spellings are all accepted.
         */
        @JsonProperty("mobile_number")
        @JsonAlias({"mobileNumber", "mobile", "mobile_no", "phone", "phone_number", "contact_number"})
        private String mobileNumber;
    }
}

