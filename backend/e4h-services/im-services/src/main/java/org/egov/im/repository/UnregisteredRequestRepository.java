package org.egov.im.repository;

import org.egov.im.repository.rowmapper.UnregisteredRequestQueryBuilder;
import org.egov.im.repository.rowmapper.UnregisteredRequestRowMapper;
import org.egov.im.web.models.ivr.UnregisteredRequest;
import org.egov.im.web.models.ivr.UnregisteredRequestSearchCriteria;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;

@Repository
public class UnregisteredRequestRepository {

    private final JdbcTemplate jdbcTemplate;
    private final UnregisteredRequestQueryBuilder queryBuilder;
    private final UnregisteredRequestRowMapper rowMapper;

    public UnregisteredRequestRepository(JdbcTemplate jdbcTemplate,
                                         UnregisteredRequestQueryBuilder queryBuilder,
                                         UnregisteredRequestRowMapper rowMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.queryBuilder = queryBuilder;
        this.rowMapper = rowMapper;
    }

    public List<UnregisteredRequest> search(UnregisteredRequestSearchCriteria criteria, String phoneNumber,
                                            int limit, int offset) {
        List<Object> preparedStmtList = new ArrayList<>();
        String query = queryBuilder.getSearchQuery(criteria, phoneNumber, limit, offset, preparedStmtList);
        return jdbcTemplate.query(query, rowMapper, preparedStmtList.toArray());
    }

    public int count(UnregisteredRequestSearchCriteria criteria, String phoneNumber) {
        List<Object> preparedStmtList = new ArrayList<>();
        String query = queryBuilder.getCountQuery(criteria, phoneNumber, preparedStmtList);
        Integer count = jdbcTemplate.queryForObject(query, Integer.class, preparedStmtList.toArray());
        return count == null ? 0 : count;
    }
}
