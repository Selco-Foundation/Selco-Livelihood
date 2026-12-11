package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Elmeasure cachedData/centerDatas/get: devices with their status and last sync time. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class ElmeasureCenterDatasResponse {

    @JsonProperty("centerDatas")
    private List<CenterData> centerDatas;
}
