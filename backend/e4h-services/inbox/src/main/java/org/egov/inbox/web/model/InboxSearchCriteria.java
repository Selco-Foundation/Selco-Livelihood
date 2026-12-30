package org.egov.inbox.web.model;

import java.util.HashMap;
import java.util.List;

import javax.validation.Valid;
import javax.validation.constraints.Max;
import javax.validation.constraints.NotNull;

import org.egov.inbox.web.model.workflow.ProcessInstanceSearchCriteria;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.Data;


@Data
public class InboxSearchCriteria {


    @NotNull
    @JsonProperty("tenantId")
    private String tenantId;

    @Valid
    @JsonProperty("processSearchCriteria")
    private ProcessInstanceSearchCriteria processSearchCriteria;
    
    @JsonProperty("moduleSearchCriteria")
    private HashMap<String,Object> moduleSearchCriteria;

    @JsonProperty("jurisdictionSearchCriteria")
    private HashMap<String,Object> jurisdictionSearchCriteria;

    /**
     * Asks for the tickets waiting on the caller rather than everything in their jurisdiction.
     * <p>
     * Program POC tickets carry no assignee - im-services pools that state so that any holder of the
     * role can pick the ticket up - so "mine" cannot mean "assigned to my uuid" for them. It means the
     * ticket is in a state my roles can act on. The backend resolves that from the workflow config;
     * the client only says which of the two views it wants.
     * <p>
     * Absent or false, the inbox returns everything the jurisdiction allows, in whatever states the
     * client asked for.
     */
    @JsonProperty("assignedToMe")
    private Boolean assignedToMe;

    /**
     * Asks only for the distinct facility and asset codes of the matching tickets, returned in
     * {@link InboxResponse#getFacilityCodes()} and {@link InboxResponse#getAssetCodes()}. Items and counts
     * are not computed, and offset and limit are ignored. Absent or false, the inbox answers as usual.
     */
    @JsonProperty("includeFilterCodes")
    private Boolean includeFilterCodes;

    /**
     * Keeps only the tickets raised on these assets, given by the ticket's boundary code. Absent, there is
     * no asset filter; an empty list matches no ticket.
     */
    @JsonProperty("assetCodes")
    private List<String> assetCodes;
    
    @JsonProperty("offset")
    private Integer offset;

    @JsonProperty("limit")
    @Max(value = 300)
    private Integer limit;
}
