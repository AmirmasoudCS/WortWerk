from fastapi.staticfiles import StaticFiles
from starlette.responses import Response
from starlette.types import Scope


ASSET_CACHE = "public, max-age=31536000, immutable"
REVALIDATE = "no-cache"


class FrontendFiles(StaticFiles):
    """Serves the built frontend with cache headers that fit each file.

    Files in assets/ have the hash of their content in their name, so a
    changed file always gets a new name and the old one can be kept for a
    year. Everything else (the page, the service worker, the manifest) is
    checked again on every visit, so a new version is picked up at once.
    """

    async def get_response(self, path: str, scope: Scope) -> Response:
        """Return the file with its Cache-Control header."""

        response = await super().get_response(path, scope)

        if response.status_code == 200:
            is_asset = path.replace("\\", "/").startswith("assets/")
            response.headers["Cache-Control"] = ASSET_CACHE if is_asset else REVALIDATE

        return response