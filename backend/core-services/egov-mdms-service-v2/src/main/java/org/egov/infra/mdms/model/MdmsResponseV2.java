package org.egov.infra.mdms.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.Valid;
import java.util.List;

/**
 * Response of the v2 master data APIs (_create, _search, _update).
 */
@Schema(description = "Response of the v2 master data APIs")
@Validated
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class MdmsResponseV2 {

    @JsonProperty("ResponseInfo")
    @Valid
    private ResponseInfo responseInfo;

    @JsonProperty("mdms")
    @Valid
    private List<Mdms> mdms;

}
