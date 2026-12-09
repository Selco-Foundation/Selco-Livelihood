"""MDMSClient must read every MDMS v2 page: a search without a limit only returns the newest `mdms.default.limit` records."""
from unittest import mock

import pytest

from app.schemas.request_info import RequestInfo
from app.utils import mdms_client
from app.utils.mdms_client import MDMSClient


class FakeResponse:
    def __init__(self, body, status_code=200):
        self._body, self.status_code = body, status_code

    def json(self):
        return self._body

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError(f"HTTP {self.status_code}")


class FakeMdms:
    """Serves `total` records newest first, honouring limit/offset; `cap` mimics a server that shortens pages."""

    def __init__(self, total, cap=None, status_code=200):
        self.records = [{"id": f"id-{i}", "isActive": True, "data": {"code": f"C{i}", "active": True}} for i in range(total)]
        self.cap, self.status_code, self.calls = cap, status_code, []

    def post(self, url, headers=None, json=None, timeout=None):
        criteria = json["MdmsCriteria"]
        self.calls.append({"criteria": dict(criteria), "timeout": timeout})
        limit = min(criteria["limit"], self.cap or criteria["limit"])
        page = self.records[criteria["offset"]:criteria["offset"] + limit]
        return FakeResponse({"ResponseInfo": {"status": "200"}, "mdms": page}, self.status_code)


@pytest.fixture
def request_info():
    return RequestInfo(authToken="t")


def run(fake, page_size, call):
    with mock.patch.object(mdms_client.requests, "post", side_effect=fake.post), \
            mock.patch.object(mdms_client, "MDMS_PAGE_SIZE", page_size):
        return call(MDMSClient("http://mdms"))


def test_every_record_of_every_page_is_returned_once_newest_first(request_info):
    fake = FakeMdms(250)
    records = run(fake, 100, lambda c: c.fetch_mdms_records(request_info, "livelihood.ItemCode"))
    assert [r["id"] for r in records] == [f"id-{i}" for i in range(250)]
    assert [c["criteria"]["offset"] for c in fake.calls] == [0, 100, 200, 250]  # last call comes back empty
    assert all(c["criteria"]["limit"] == 100 for c in fake.calls)


def test_server_that_caps_the_page_size_still_yields_everything(request_info):
    fake = FakeMdms(250, cap=40)
    records = run(fake, 100, lambda c: c.fetch_mdms_records(request_info, "livelihood.ItemCode"))
    assert len(records) == 250


def test_empty_master_returns_nothing_and_asks_once(request_info):
    fake = FakeMdms(0)
    assert run(fake, 100, lambda c: c.fetch_mdms_records(request_info, "x.Empty")) == []
    assert len(fake.calls) == 1


def test_a_record_repeated_across_a_page_boundary_is_kept_once(request_info):
    fake = FakeMdms(150)
    fake.records[100] = dict(fake.records[99])  # same id as the last record of page one
    records = run(fake, 100, lambda c: c.fetch_mdms_records(request_info, "x.Dup"))
    assert len(records) == 149
    assert len({r["id"] for r in records}) == 149


def test_inactive_records_are_still_filtered_out(request_info):
    fake = FakeMdms(120)
    fake.records[110]["isActive"] = False
    fake.records[111]["data"]["active"] = False
    assert len(run(fake, 100, lambda c: c.fetch_mdms_records(request_info, "x.Act"))) == 118


def test_fetch_mdms_records_keeps_timeout_and_unique_identifiers(request_info):
    fake = FakeMdms(3)
    run(fake, 100, lambda c: c.fetch_mdms_records(request_info, "x.Bom", ["a", "b"]))
    assert fake.calls[0]["timeout"] == mdms_client.MDMS_REQUEST_TIMEOUT_SECONDS
    assert fake.calls[0]["criteria"]["uniqueIdentifiers"] == ["a", "b"]


def test_fetch_mdms_records_raises_on_http_error(request_info):
    with pytest.raises(RuntimeError):
        run(FakeMdms(5, status_code=500), 100, lambda c: c.fetch_mdms_records(request_info, "x.Err"))


def test_schema_column_definitions_see_all_records(request_info):
    fake = FakeMdms(250)
    parsed = run(fake, 100, lambda c: c.fetch_schema_column_definitions(request_info, "livelihood.ItemCode"))
    assert len(parsed.mdms) == 250
    assert parsed.mdms[0].id == "id-0"  # newest first, the record callers take as "the schema"


def test_fetch_schema_returns_all_records(request_info):
    fake = FakeMdms(130)
    parsed = run(fake, 100, lambda c: c.fetch_schema(request_info, "x.Schema"))
    assert len(parsed.mdms) == 130
