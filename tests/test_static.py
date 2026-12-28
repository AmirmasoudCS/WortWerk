import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from web.api.static import ASSET_CACHE, REVALIDATE, FrontendFiles


@pytest.fixture
def site(tmp_path):
    """A small built frontend served like the real one."""

    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "index-abc123.js").write_text("console.log(1);")
    (tmp_path / "index.html").write_text("<html></html>")
    (tmp_path / "sw.js").write_text("// service worker")
    (tmp_path / "manifest.webmanifest").write_text("{}")

    app = FastAPI()
    app.mount("/", FrontendFiles(directory=tmp_path, html=True))

    return TestClient(app)


def test_hashed_assets_are_cached_for_a_year(site):
    """Files with a content hash in their name never change."""

    response = site.get("/assets/index-abc123.js")

    assert response.status_code == 200
    assert response.headers["cache-control"] == ASSET_CACHE


@pytest.mark.parametrize("path", ["/", "/index.html", "/sw.js", "/manifest.webmanifest"])
def test_the_page_and_the_service_worker_are_always_checked(site, path):
    """A new version of these files is picked up at once."""

    response = site.get(path)

    assert response.status_code == 200
    assert response.headers["cache-control"] == REVALIDATE


def test_a_missing_file_gets_no_cache_header(site):
    """Errors are not stored for a year."""

    response = site.get("/assets/missing.js")

    assert response.status_code == 404
    assert "immutable" not in response.headers.get("cache-control", "")


def test_a_second_visit_can_use_the_stored_copy(site):
    """The file is validated with its ETag and answered with 304."""

    first = site.get("/index.html")
    second = site.get("/index.html", headers={"if-none-match": first.headers["etag"]})

    assert second.status_code == 304