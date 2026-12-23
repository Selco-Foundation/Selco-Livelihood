package org.egov.activity.web.models;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** A centre (one facility / end user) with its assets that match the search. */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class Centre {

    private String facilityId;

    private String facilityName;

    private String endUserName;

    private String endUserMobile;

    /** Village, block, district, state as entered for the end user. */
    private String address;

    private String boundaryCode;

    private String state;

    private String district;

    private String block;

    private String districtCode;

    private String blockCode;

    private List<String> fieldPlanIds;

    /** All live assets of the centre, whatever their status. */
    private int assetCount;

    /** Only the assets that match the search, e.g. the tab's status. */
    private List<CentreAsset> assets;
}
