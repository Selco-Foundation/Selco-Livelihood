package org.egov.im.web.models.ivr;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Query parameters for /v2/ivr/unregistered/_search. */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UnregisteredRequestSearchCriteria {

    @NotBlank
    private String tenantId;

    private String callId;

    /** Part of the caller ID or the entered number; only the digits are compared, and a +91 prefix is dropped. */
    private String phoneNumber;

    /** Part of the state name, ignoring case. */
    private String state;

    /** Part of the district name, ignoring case. */
    private String district;

    private String status;

    /** Epoch ms, inclusive, on created time. */
    private Long fromDate;

    /** Epoch ms, inclusive, on created time. */
    private Long toDate;

    private Integer limit;

    private Integer offset;
}
