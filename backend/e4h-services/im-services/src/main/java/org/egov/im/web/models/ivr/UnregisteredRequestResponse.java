package org.egov.im.web.models.ivr;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UnregisteredRequestResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    @JsonProperty("UnregisteredRequests")
    private List<UnregisteredRequest> unregisteredRequests;

    /** Rows matching the filters, ignoring limit/offset; null for _create and _update. */
    @JsonProperty("totalCount")
    private Integer totalCount;
}
