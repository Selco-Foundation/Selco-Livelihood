package org.egov.inbox.web.model;


import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egov.common.contract.response.ResponseInfo;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Builder
@Data
@AllArgsConstructor
@NoArgsConstructor
public class InboxResponse {

	
    @JsonProperty("responseInfo")
    private ResponseInfo responseInfo = null;

 
    @JsonProperty("totalCount")
    private Integer totalCount =null;
    
    @JsonProperty("nearingSlaCount")
    private Integer nearingSlaCount =null;
    
    @JsonProperty("statusMap")
    private List<HashMap<String,Object>> statusMap = null;
    
    @JsonProperty("items")
	private List<Inbox> items = null;

    /** Set only when the request asked for includeFilterCodes; otherwise left out of the response. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonProperty("facilityCodes")
    private List<String> facilityCodes = null;

    /** Boundary codes of the assets that have tickets. Set together with facilityCodes. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonProperty("assetCodes")
    private List<String> assetCodes = null;
}

