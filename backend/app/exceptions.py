from fastapi import Request
from fastapi.responses import JSONResponse

from app.crud.exceptions import AuthorizationError, DatabaseCommitError, NotFoundError


async def authorization_exception_handler(request: Request, exc: AuthorizationError):
    return JSONResponse(status_code=403, content={"message": exc.message})


async def database_commit_exception_handler(request: Request, exc: DatabaseCommitError):
    return JSONResponse(status_code=500, content={"message": exc.message})


async def not_found_exception_handler(request: Request, exc: NotFoundError):
    # `detail`, like FastAPI's own errors, so clients read every error alike.
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})
